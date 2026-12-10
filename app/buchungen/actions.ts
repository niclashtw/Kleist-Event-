"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { read, type FormState } from "@/lib/forms";
import { parseEuroToCents } from "@/lib/money";
import { hasErrors, validateBuchung } from "@/lib/validation";
import { istBestaetigungsgrundlageErlaubt, istStatusWechselErlaubt } from "@/lib/options";
import { ladeAnzahlungsuebersicht } from "@/lib/anzahlung";
import { istGueltigesBudget, ladeBudgetuebersicht } from "@/lib/budget";

// Traegt einen Feldfehler aus der Transaktion nach aussen (z. B. fehlende Budgetfreigabe).
class BuchungFehler extends Error {
  constructor(
    public readonly feld: string,
    message: string,
  ) {
    super(message);
    this.name = "BuchungFehler";
  }
}

function readBuchung(formData: FormData): Record<string, string> {
  return {
    leistung: read(formData, "leistung"),
    dienstleisterId: read(formData, "dienstleisterId"),
    veranstaltungId: read(formData, "veranstaltungId"),
    geplant: read(formData, "geplant"),
    status: read(formData, "status") || "ANGEFRAGT",
    bestaetigt: read(formData, "bestaetigt"),
    bestaetigungsgrundlage: read(formData, "bestaetigungsgrundlage"),
    freigabe: read(formData, "freigabe"),
    freigabeBegruendung: read(formData, "freigabeBegruendung"),
  };
}

function geplantCent(geplant: string): number | null {
  const cents = parseEuroToCents(geplant);
  return cents === null || Number.isNaN(cents) ? null : cents;
}

export async function createBuchung(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = readBuchung(formData);
  // BR01: Neue Anfragen beginnen immer unverbindlich als "Angefragt".
  const errors = validateBuchung({
    leistung: values.leistung,
    dienstleisterId: values.dienstleisterId,
    veranstaltungId: values.veranstaltungId,
    geplant: values.geplant,
    status: "ANGEFRAGT",
  });

  if (!hasErrors(errors)) {
    const [dienstleister, veranstaltung] = await Promise.all([
      prisma.dienstleister.findUnique({ where: { id: values.dienstleisterId } }),
      prisma.veranstaltung.findUnique({ where: { id: values.veranstaltungId } }),
    ]);
    if (!dienstleister) errors.dienstleisterId = "Der gewählte Dienstleister existiert nicht mehr.";
    if (!veranstaltung) errors.veranstaltungId = "Die Veranstaltung existiert nicht mehr.";
  }

  if (hasErrors(errors)) return { errors, values };

  const buchung = await prisma.buchung.create({
    data: {
      leistung: values.leistung,
      geplantCent: geplantCent(values.geplant),
      status: "ANGEFRAGT",
      veranstaltungId: values.veranstaltungId,
      dienstleisterId: values.dienstleisterId,
      statusHistorie: { create: { status: "ANGEFRAGT" } },
    },
  });

  revalidatePath(`/veranstaltungen/${values.veranstaltungId}`);
  revalidatePath(`/dienstleister/${values.dienstleisterId}`);
  revalidatePath("/dienstleister");
  revalidatePath("/");
  redirect(`/veranstaltungen/${buchung.veranstaltungId}`);
}

export async function updateBuchung(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const values = readBuchung(formData);
  const errors = validateBuchung({
    leistung: values.leistung,
    dienstleisterId: values.dienstleisterId,
    veranstaltungId: values.veranstaltungId,
    geplant: values.geplant,
    status: values.status,
  });
  if (hasErrors(errors)) return { errors, values };

  const bestehend = await prisma.buchung.findUnique({ where: { id } });
  if (!bestehend) {
    errors.leistung = "Die Buchung existiert nicht mehr.";
    return { errors, values };
  }

  // Ungültige Statuswechsel serverseitig verhindern.
  if (values.status !== bestehend.status && !istStatusWechselErlaubt(bestehend.status, values.status)) {
    errors.status = "Dieser Statuswechsel ist nicht zulässig.";
    return { errors, values };
  }

  const wirdBestaetigt = values.status === "BESTAETIGT" && bestehend.status !== "BESTAETIGT";

  let bestaetigtCent = bestehend.bestaetigtCent;
  let bestaetigungsgrundlage = bestehend.bestaetigungsgrundlage;
  let bestaetigtAm = bestehend.bestaetigtAm;

  if (wirdBestaetigt) {
    // BR01: Verbindliche Buchungen erst nach Eingang der erforderlichen Anzahlung.
    const uebersicht = await ladeAnzahlungsuebersicht(bestehend.veranstaltungId);
    if (!uebersicht.freigegeben) {
      errors.status =
        uebersicht.sperrgrund ?? "Die erforderliche Anzahlung ist noch nicht vollständig eingegangen.";
      return { errors, values };
    }

    // BR02: Eine mündliche Zusage reicht nicht; der beidseitig unterschriebene Vertrag
    // muss ausdrücklich erfasst werden.
    if (!istBestaetigungsgrundlageErlaubt(values.bestaetigungsgrundlage)) {
      errors.bestaetigungsgrundlage =
        "Für die verbindliche Bestätigung wird der beidseitig unterschriebene Vertrag benötigt.";
      return { errors, values };
    }

    // Bei der Bestätigung werden die tatsächlich vereinbarten Kosten erfasst.
    const cents = parseEuroToCents(values.bestaetigt);
    if (cents === null || Number.isNaN(cents)) {
      errors.bestaetigt = "Bitte die tatsächlich vereinbarten Kosten angeben.";
      return { errors, values };
    }
    if (cents < 0) {
      errors.bestaetigt = "Die bestätigten Kosten dürfen nicht negativ sein.";
      return { errors, values };
    }

    bestaetigtCent = cents;
    bestaetigungsgrundlage = values.bestaetigungsgrundlage;
    bestaetigtAm = new Date();
  }

  // Nur bei Bedarf verlangt das Formular eine Freigabe; massgeblich ist der Server.
  const freigabeErteilt = values.freigabe === "on";
  const freigabeBegruendung = values.freigabeBegruendung.trim() || null;

  try {
    await prisma.$transaction(async (tx) => {
      // Frische Werte in derselben Transaktion, damit veraltete Formularwerte oder parallele
      // Aenderungen keine inkonsistente Budgetfreigabe erzeugen.
      const aktuell = await tx.buchung.findUnique({ where: { id } });
      if (!aktuell) throw new BuchungFehler("leistung", "Die Buchung existiert nicht mehr.");
      if (values.status !== aktuell.status && !istStatusWechselErlaubt(aktuell.status, values.status)) {
        throw new BuchungFehler("status", "Dieser Statuswechsel ist nicht zulässig.");
      }

      const jetztBestaetigen = values.status === "BESTAETIGT" && aktuell.status !== "BESTAETIGT";

      if (jetztBestaetigen) {
        // BR03: die massgebliche Kostensumme innerhalb derselben Transaktion berechnen.
        const budget = await ladeBudgetuebersicht(aktuell.veranstaltungId, { client: tx, ausserBuchungId: id });
        const verbindlichNachherCent = budget.verbindlichCent + (bestaetigtCent ?? 0);
        const benoetigtFreigabe =
          istGueltigesBudget(budget.budgetCent) && verbindlichNachherCent > budget.budgetCent;

        if (benoetigtFreigabe && !freigabeErteilt) {
          throw new BuchungFehler(
            "freigabe",
            "Diese Buchung würde das Budget überschreiten. Bitte die Überschreitung ausdrücklich freigeben.",
          );
        }

        await tx.buchung.update({
          where: { id },
          data: {
            leistung: values.leistung,
            geplantCent: geplantCent(values.geplant),
            status: values.status,
            dienstleisterId: values.dienstleisterId,
            bestaetigtCent,
            bestaetigungsgrundlage,
            bestaetigtAm,
          },
        });

        if (benoetigtFreigabe && istGueltigesBudget(budget.budgetCent)) {
          await tx.budgetFreigabe.create({
            data: {
              veranstaltungId: aktuell.veranstaltungId,
              buchungId: id,
              verbindlichVorherCent: budget.verbindlichCent,
              freigegebenCent: bestaetigtCent ?? 0,
              verbindlichNachherCent,
              budgetCent: budget.budgetCent,
              ueberschreitungCent: verbindlichNachherCent - budget.budgetCent,
              begruendung: freigabeBegruendung,
            },
          });
        }
      } else {
        await tx.buchung.update({
          where: { id },
          data: {
            leistung: values.leistung,
            geplantCent: geplantCent(values.geplant),
            status: values.status,
            dienstleisterId: values.dienstleisterId,
          },
        });
      }

      // Jeder Statuswechsel wird mit Zeitpunkt in der Historie dokumentiert.
      if (values.status !== aktuell.status) {
        await tx.buchungStatusEreignis.create({ data: { buchungId: id, status: values.status } });
      }
    });
  } catch (error) {
    if (error instanceof BuchungFehler) {
      errors[error.feld] = error.message;
      return { errors, values };
    }
    throw error;
  }

  revalidatePath(`/veranstaltungen/${bestehend.veranstaltungId}`);
  revalidatePath(`/dienstleister/${values.dienstleisterId}`);
  revalidatePath(`/dienstleister/${bestehend.dienstleisterId}`);
  revalidatePath("/dienstleister");
  redirect(`/veranstaltungen/${bestehend.veranstaltungId}`);
}

export async function deleteBuchung(formData: FormData): Promise<void> {
  const id = read(formData, "id");
  const buchung = await prisma.buchung.findUnique({ where: { id } });
  if (!buchung) redirect("/veranstaltungen");

  await prisma.buchung.delete({ where: { id } });

  revalidatePath(`/veranstaltungen/${buchung.veranstaltungId}`);
  revalidatePath(`/dienstleister/${buchung.dienstleisterId}`);
  revalidatePath("/dienstleister");
  revalidatePath("/");
  redirect(`/veranstaltungen/${buchung.veranstaltungId}`);
}

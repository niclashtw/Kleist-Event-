"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import type { Prisma } from "@/lib/generated/prisma/client";
import { read, type FormState } from "@/lib/forms";
import { parseEuroToCents } from "@/lib/money";
import { hasErrors, validateBuchung, validateRisikoakzeptanz } from "@/lib/validation";
import { istBestaetigungsgrundlageErlaubt, istStatusWechselErlaubt } from "@/lib/options";
import { ladeAnzahlungsuebersicht } from "@/lib/anzahlung";
import { istGueltigesBudget, ladeBudgetuebersicht } from "@/lib/budget";
import { berechneVendorCutoff, istUnverbindlich } from "@/lib/cutoff";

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
    bestaetigenderVertragId: read(formData, "bestaetigenderVertragId"),
    freigabe: read(formData, "freigabe"),
    freigabeBegruendung: read(formData, "freigabeBegruendung"),
  };
}

/**
 * Prueft den als Bestaetigungsgrundlage gewaehlten Vertrag (F-008): Er muss zur Buchung gehoeren,
 * beidseitig unterzeichnet sein, ein gueltiges Unterzeichnungsdatum haben und eine Vertragsunterlage
 * besitzen. Ein PDF-Upload allein erzeugt keine verbindliche Buchung.
 */
async function pruefeBestaetigendenVertrag(
  tx: Prisma.TransactionClient,
  buchungId: string,
  vertragId: string,
): Promise<{ ok: true; vertragId: string } | { ok: false; fehler: string }> {
  const vertrag = await tx.vertrag.findUnique({
    where: { id: vertragId },
    select: {
      id: true,
      buchungId: true,
      status: true,
      unterzeichnungsdatum: true,
      dokumente: { select: { id: true } },
    },
  });
  if (!vertrag || vertrag.buchungId !== buchungId) {
    return { ok: false, fehler: "Der gewählte Vertrag gehört nicht zu dieser Buchung." };
  }
  // F-010: Ein in einem Stornierungsvorgang als storniert geklärter Vertrag darf nicht ohne
  // erneute Prüfung als Bestätigungsgrundlage dienen.
  const storniert = await tx.stornoBuchung.findFirst({
    where: { buchungId, bearbeitungsstatus: "STORNIERUNG_GEPRUEFT" },
    select: { id: true },
  });
  if (storniert) {
    return {
      ok: false,
      fehler:
        "Diese Buchung wurde in einem Stornierungsvorgang tatsächlich als storniert geklärt. Eine stornierte Vertragsgrundlage wird nicht wiederverwendet. Bitte für eine erneute verbindliche Vereinbarung eine neue Buchung mit eigener Vertragsgrundlage anlegen.",
    };
  }
  if (vertrag.status !== "UNTERSCHRIEBEN") {
    return { ok: false, fehler: "Der Vertrag muss beidseitig unterzeichnet sein." };
  }
  if (!vertrag.unterzeichnungsdatum) {
    return { ok: false, fehler: "Für den Vertrag fehlt das Unterzeichnungsdatum." };
  }
  if (vertrag.dokumente.length === 0) {
    return { ok: false, fehler: "Bitte zuerst die Vertragsunterlage hinterlegen oder referenzieren." };
  }
  return { ok: true, vertragId: vertrag.id };
}

function geplantCent(geplant: string): number | null {
  const cents = parseEuroToCents(geplant);
  return cents === null || Number.isNaN(cents) ? null : cents;
}

function revalidateVeranstaltung(veranstaltungId: string) {
  revalidatePath(`/veranstaltungen/${veranstaltungId}`);
  revalidatePath("/veranstaltungen");
  revalidatePath("/");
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
  redirect(`/veranstaltungen/${buchung.veranstaltungId}?tab=buchungen`);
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

  const dienstleisterWechsel = values.dienstleisterId !== bestehend.dienstleisterId;

  // Verbindliche Buchungen duerfen nicht eigenmaechtig auf einen anderen Dienstleister
  // umgebucht werden (Vertrags-/Stornoverwaltung folgt in spaeteren Features).
  if (dienstleisterWechsel && !istUnverbindlich(bestehend.status)) {
    errors.dienstleisterId =
      "Bei einer verbindlich bestätigten Buchung kann der Dienstleister nicht ersetzt werden.";
    return { errors, values };
  }

  // Beim Ersetzen eines unverbindlichen Dienstleisters wird die bisherige Zusage zurueckgesetzt:
  // der neue Dienstleister startet wieder als "Angefragt". Eine nur geplante (GEPLANT) Position
  // bleibt "Geplant – noch nicht angefragt", weil keine Kontaktaufnahme erfolgt ist.
  const zielStatus =
    dienstleisterWechsel && istUnverbindlich(values.status)
      ? bestehend.status === "GEPLANT"
        ? "GEPLANT"
        : "ANGEFRAGT"
      : values.status;

  // Ungültige Statuswechsel serverseitig verhindern.
  if (zielStatus !== bestehend.status && !istStatusWechselErlaubt(bestehend.status, zielStatus)) {
    errors.status = "Dieser Statuswechsel ist nicht zulässig.";
    return { errors, values };
  }

  const wirdBestaetigt = zielStatus === "BESTAETIGT" && bestehend.status !== "BESTAETIGT";

  // F-010: Für eine abgesagte Veranstaltung dürfen keine neuen verbindlichen Buchungen
  // für die ursprüngliche Durchführung entstehen.
  if (wirdBestaetigt) {
    const veranstaltung = await prisma.veranstaltung.findUnique({
      where: { id: bestehend.veranstaltungId },
      select: { veranstaltungsstatus: true },
    });
    if (veranstaltung?.veranstaltungsstatus === "ABGESAGT") {
      errors.status =
        "Für eine abgesagte Veranstaltung können keine neuen verbindlichen Buchungen bestätigt werden.";
      return { errors, values };
    }
  }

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

      const jetztWechsel = values.dienstleisterId !== aktuell.dienstleisterId;
      if (jetztWechsel && !istUnverbindlich(aktuell.status)) {
        throw new BuchungFehler(
          "dienstleisterId",
          "Bei einer verbindlich bestätigten Buchung kann der Dienstleister nicht ersetzt werden.",
        );
      }

      const jetztZielStatus =
        jetztWechsel && istUnverbindlich(values.status)
          ? aktuell.status === "GEPLANT"
            ? "GEPLANT"
            : "ANGEFRAGT"
          : values.status;

      if (jetztZielStatus !== aktuell.status && !istStatusWechselErlaubt(aktuell.status, jetztZielStatus)) {
        throw new BuchungFehler("status", "Dieser Statuswechsel ist nicht zulässig.");
      }

      const jetztBestaetigen = jetztZielStatus === "BESTAETIGT" && aktuell.status !== "BESTAETIGT";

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

        // B-6 (FINAL-QA-01): Nach Einfuehrung der Vertragsverwaltung (F-008) genuegt ein
        // Dropdown-Wert nicht mehr. Fuer jede neue verbindliche Bestaetigung ist ein passender,
        // beidseitig unterzeichneter Vertrag mit Unterlage erforderlich. Bereits historisch
        // bestaetigte Buchungen (kein Statuswechsel) bleiben unveraendert und werden nicht
        // rueckwirkend mit erfundenen Vertragsdaten ergaenzt.
        if (!values.bestaetigenderVertragId) {
          throw new BuchungFehler(
            "bestaetigenderVertragId",
            "Für eine verbindliche Bestätigung ist ein unterzeichneter Vertrag mit hinterlegter Unterlage erforderlich. Bitte zuerst einen Vertrag anlegen und auswählen.",
          );
        }
        const pruefung = await pruefeBestaetigendenVertrag(tx, aktuell.id, values.bestaetigenderVertragId);
        if (!pruefung.ok) throw new BuchungFehler("bestaetigenderVertragId", pruefung.fehler);
        const bestaetigenderVertragId = pruefung.vertragId;

        await tx.buchung.update({
          where: { id },
          data: {
            leistung: values.leistung,
            geplantCent: geplantCent(values.geplant),
            status: jetztZielStatus,
            dienstleisterId: values.dienstleisterId,
            bestaetigtCent,
            bestaetigungsgrundlage,
            bestaetigtAm,
            bestaetigenderVertragId,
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
            status: jetztZielStatus,
            dienstleisterId: values.dienstleisterId,
          },
        });
      }

      // Statushistorie: jeder Statuswechsel und jeder Dienstleisterwechsel wird dokumentiert.
      if (jetztZielStatus !== aktuell.status || jetztWechsel) {
        let notiz: string | null = null;
        if (jetztWechsel) {
          const [alt, neu] = await Promise.all([
            tx.dienstleister.findUnique({ where: { id: aktuell.dienstleisterId }, select: { firma: true } }),
            tx.dienstleister.findUnique({ where: { id: values.dienstleisterId }, select: { firma: true } }),
          ]);
          notiz = `Dienstleister ersetzt: ${alt?.firma ?? "unbekannt"} → ${neu?.firma ?? "unbekannt"}`;
          if (jetztZielStatus !== aktuell.status) notiz += " (Zusage zurückgesetzt auf Angefragt)";
        }
        await tx.buchungStatusEreignis.create({ data: { buchungId: id, status: jetztZielStatus, notiz } });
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
  redirect(`/veranstaltungen/${bestehend.veranstaltungId}?tab=buchungen`);
}

export async function deleteBuchung(formData: FormData): Promise<void> {
  const id = read(formData, "id");
  const buchung = await prisma.buchung.findUnique({
    where: { id },
    select: {
      id: true,
      veranstaltungId: true,
      dienstleisterId: true,
      _count: {
        select: {
          vertraege: true,
          stornoBuchungen: true,
          aenderungen: true,
          rechnungen: true,
          budgetFreigaben: true,
          risikoakzeptanzen: true,
        },
      },
    },
  });
  if (!buchung) redirect("/veranstaltungen");

  // F-008: Eine Buchung mit zugehoerigen Vertraegen darf nicht versehentlich geloescht werden
  // (onDelete: Restrict). Die Vertraege muessen zuerst entfernt werden.
  if (buchung._count.vertraege > 0) {
    redirect(`/veranstaltungen/${buchung.veranstaltungId}?tab=buchungen&fehler=vertraege`);
  }

  // F-010: Historische Aenderungs- und Stornierungsvorgaenge duerfen nicht durch das Loeschen
  // einer Buchung verloren gehen. Solche Buchungen sind vor der Loeschung geschuetzt.
  if (buchung._count.stornoBuchungen > 0 || buchung._count.aenderungen > 0) {
    redirect(`/veranstaltungen/${buchung.veranstaltungId}?tab=buchungen&fehler=historie`);
  }

  // B-4 (FINAL-QA-01): Eine Buchung mit zugeordneten Rechnungen, Budgetfreigaben oder
  // Risikoakzeptanzen darf nicht geloescht werden. Rechnungen und Zahlungen bleiben erhalten;
  // es entsteht keine ungefangene Ausnahme.
  if (
    buchung._count.rechnungen > 0 ||
    buchung._count.budgetFreigaben > 0 ||
    buchung._count.risikoakzeptanzen > 0
  ) {
    redirect(`/veranstaltungen/${buchung.veranstaltungId}?tab=buchungen&fehler=finanzen`);
  }

  await prisma.buchung.delete({ where: { id } });

  revalidatePath(`/veranstaltungen/${buchung.veranstaltungId}`);
  revalidatePath(`/dienstleister/${buchung.dienstleisterId}`);
  revalidatePath("/dienstleister");
  revalidatePath("/");
  redirect(`/veranstaltungen/${buchung.veranstaltungId}?tab=buchungen`);
}

/**
 * Bewusste Risikoakzeptanz: Sabine akzeptiert ausdruecklich, eine offene Buchung trotz
 * nahender oder ueberschrittener Buchungsfrist unverbindlich zu lassen. Die Buchung bleibt
 * offen; die Entscheidung wird mit Zeitpunkt, Cutoff-Schnappschuss und Begruendung dokumentiert.
 */
export async function createRisikoakzeptanz(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = {
    buchungId: read(formData, "buchungId"),
    begruendung: read(formData, "begruendung"),
    bestaetigung: read(formData, "bestaetigung"),
  };

  const errors = validateRisikoakzeptanz({
    bestaetigung: values.bestaetigung,
    begruendung: values.begruendung,
  });

  const buchung = values.buchungId
    ? await prisma.buchung.findUnique({
        where: { id: values.buchungId },
        select: {
          id: true,
          status: true,
          veranstaltungId: true,
          veranstaltung: { select: { datum: true } },
        },
      })
    : null;

  if (!buchung) {
    errors.buchungId = "Die Buchung existiert nicht mehr.";
  } else if (!istUnverbindlich(buchung.status)) {
    errors.buchungId = "Nur offene (unverbindliche) Buchungen können risikoakzeptiert werden.";
  }

  if (hasErrors(errors)) return { errors, values };

  const cutoff = berechneVendorCutoff(buchung!.veranstaltung.datum);
  await prisma.risikoakzeptanz.create({
    data: {
      veranstaltungId: buchung!.veranstaltungId,
      buchungId: buchung!.id,
      begruendung: values.begruendung.trim(),
      cutoffAm: cutoff,
    },
  });

  revalidateVeranstaltung(buchung!.veranstaltungId);
  redirect(`/veranstaltungen/${buchung!.veranstaltungId}?tab=buchungen`);
}

/** Nimmt eine Risikoakzeptanz zurueck; die Buchung erscheint wieder als offener Handlungsbedarf. */
export async function zuruecknehmenRisikoakzeptanz(formData: FormData): Promise<void> {
  const id = read(formData, "id");
  const akzeptanz = await prisma.risikoakzeptanz.findUnique({
    where: { id },
    select: { id: true, veranstaltungId: true, zurueckgenommenAm: true },
  });
  if (!akzeptanz) redirect("/veranstaltungen");

  if (!akzeptanz.zurueckgenommenAm) {
    await prisma.risikoakzeptanz.update({ where: { id }, data: { zurueckgenommenAm: new Date() } });
  }

  revalidateVeranstaltung(akzeptanz.veranstaltungId);
  redirect(`/veranstaltungen/${akzeptanz.veranstaltungId}?tab=buchungen`);
}

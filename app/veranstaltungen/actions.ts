"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { read, type FormState } from "@/lib/forms";
import { formatCents, parseEuroToCents } from "@/lib/money";
import { parseDateInput, subtractDays } from "@/lib/format";
import { hasErrors, validateErfahrungsnotiz, validateVeranstaltung } from "@/lib/validation";
import { berechneAnzahlung, summeAnzahlungenCent, syncAnzahlungsstatus } from "@/lib/anzahlung";
import { ladeBudgetuebersicht } from "@/lib/budget";
import { VENDOR_CUTOFF_TAGE } from "@/lib/cutoff";
import { erfordertPruefung, vergleicheVeranstaltung } from "@/lib/aenderungen";

function readVeranstaltung(formData: FormData): Record<string, string> {
  return {
    bezeichnung: read(formData, "bezeichnung"),
    kundeId: read(formData, "kundeId"),
    art: read(formData, "art"),
    datum: read(formData, "datum"),
    ort: read(formData, "ort"),
    teilnehmerzahl: read(formData, "teilnehmerzahl"),
    budget: read(formData, "budget"),
    angebotsstatus: read(formData, "angebotsstatus") || "OFFEN",
    veranstaltungsstatus: read(formData, "veranstaltungsstatus") || "GEPLANT",
  };
}

function budgetCentAus(budget: string): number | null {
  const cents = parseEuroToCents(budget);
  return cents === null || Number.isNaN(cents) ? null : cents;
}

function toData(values: Record<string, string>) {
  const datum = parseDateInput(values.datum);
  // BR04/NA01: Der Vendor-Cutoff liegt exakt 21 Kalendertage vor dem Veranstaltungsdatum
  // und wird immer daraus berechnet (keine manuelle Ueberschreibung mehr).
  const vendorCutoff = datum ? subtractDays(datum, VENDOR_CUTOFF_TAGE) : null;

  const teilnehmerzahl = values.teilnehmerzahl ? Number(values.teilnehmerzahl) : null;

  return {
    bezeichnung: values.bezeichnung,
    art: values.art || null,
    datum,
    ort: values.ort || null,
    teilnehmerzahl,
    budgetCent: budgetCentAus(values.budget),
    angebotsstatus: values.angebotsstatus,
    veranstaltungsstatus: values.veranstaltungsstatus,
    vendorCutoff,
    kundeId: values.kundeId,
  };
}

const BESTAETIGUNG_GESPERRT =
  "Eine Veranstaltung kann erst nach Eingang der erforderlichen Anzahlung verbindlich bestätigt werden.";

export async function createVeranstaltung(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = readVeranstaltung(formData);
  const errors = validateVeranstaltung({
    bezeichnung: values.bezeichnung,
    kundeId: values.kundeId,
    datum: values.datum,
    teilnehmerzahl: values.teilnehmerzahl,
    budget: values.budget,
    angebotsstatus: values.angebotsstatus,
    veranstaltungsstatus: values.veranstaltungsstatus,
    anzahlungsstatus: "",
  });

  if (!hasErrors(errors)) {
    const kunde = await prisma.kunde.findUnique({ where: { id: values.kundeId } });
    if (!kunde) errors.kundeId = "Der gewählte Kunde existiert nicht mehr.";
  }

  // BR01: Eine neue Veranstaltung hat noch keine Anzahlung, eine sofortige verbindliche
  // Bestätigung ist daher nicht möglich.
  if (!hasErrors(errors) && values.veranstaltungsstatus === "BESTAETIGT") {
    errors.veranstaltungsstatus = BESTAETIGUNG_GESPERRT;
  }
  // F-010: Eine Absage benötigt einen dokumentierten Stornierungsvorgang und ist beim
  // Anlegen nicht sinnvoll möglich.
  if (!hasErrors(errors) && values.veranstaltungsstatus === "ABGESAGT") {
    errors.veranstaltungsstatus = "Eine Veranstaltung kann nicht direkt als abgesagt angelegt werden.";
  }

  if (hasErrors(errors)) return { errors, values };

  const veranstaltung = await prisma.veranstaltung.create({ data: toData(values) });
  // Der Anzahlungsstatus ist abgeleitet und wird nie aus dem Formular übernommen.
  await syncAnzahlungsstatus(veranstaltung.id);

  revalidatePath("/veranstaltungen");
  revalidatePath("/");
  redirect(`/veranstaltungen/${veranstaltung.id}`);
}

export async function updateVeranstaltung(
  id: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const grund = read(formData, "aenderungsgrund");
  const values: Record<string, string> = { ...readVeranstaltung(formData), aenderungsgrund: grund };
  const errors = validateVeranstaltung({
    bezeichnung: values.bezeichnung,
    kundeId: values.kundeId,
    datum: values.datum,
    teilnehmerzahl: values.teilnehmerzahl,
    budget: values.budget,
    angebotsstatus: values.angebotsstatus,
    veranstaltungsstatus: values.veranstaltungsstatus,
    anzahlungsstatus: "",
  });

  if (!hasErrors(errors)) {
    const kunde = await prisma.kunde.findUnique({ where: { id: values.kundeId } });
    if (!kunde) errors.kundeId = "Der gewählte Kunde existiert nicht mehr.";
  }

  const bestehend = await prisma.veranstaltung.findUnique({
    where: { id },
    select: {
      veranstaltungsstatus: true,
      teilnehmerzahl: true,
      datum: true,
      ort: true,
      budgetCent: true,
      kundeId: true,
    },
  });
  if (!bestehend) {
    errors.bezeichnung = "Die Veranstaltung existiert nicht mehr.";
  }

  // F-010: Der zugeordnete Kunde darf nicht geändert werden, solange bereits Zahlungen oder
  // Rechnungen zum Kunden bestehen. Sonst würden historische Geschäftsvorgänge einem anderen
  // Kunden zugeordnet.
  if (!hasErrors(errors) && bestehend && values.kundeId !== bestehend.kundeId) {
    const [anzahlRechnungen, anzahlAnzahlungen] = await Promise.all([
      prisma.rechnung.count({ where: { veranstaltungId: id } }),
      prisma.anzahlung.count({ where: { veranstaltungId: id } }),
    ]);
    if (anzahlRechnungen > 0 || anzahlAnzahlungen > 0) {
      errors.kundeId =
        "Der Kunde kann nicht geändert werden, solange bereits Zahlungen oder Rechnungen zu dieser Veranstaltung erfasst sind.";
    }
  }

  // BR01: Beim Wechsel *in* den Status "Bestätigt" muss die Anzahlung eingegangen sein.
  // Eine bereits bestätigte Veranstaltung bleibt bestätigt (keine automatische Aufhebung).
  if (
    !hasErrors(errors) &&
    bestehend &&
    values.veranstaltungsstatus === "BESTAETIGT" &&
    bestehend.veranstaltungsstatus !== "BESTAETIGT"
  ) {
    const anzahlungen = await prisma.anzahlung.findMany({
      where: { veranstaltungId: id },
      select: { betragCent: true },
    });
    const uebersicht = berechneAnzahlung(budgetCentAus(values.budget), summeAnzahlungenCent(anzahlungen));
    if (!uebersicht.freigegeben) {
      errors.veranstaltungsstatus = BESTAETIGUNG_GESPERRT;
    }
  }

  // F-010: Eine Absage darf den dokumentierten Stornierungsprozess nicht umgehen. Neue Absagen
  // laufen ausschließlich über die Aktion "Absagen" (Absagezeitpunkt, Grund und Checkliste).
  if (
    !hasErrors(errors) &&
    bestehend &&
    values.veranstaltungsstatus === "ABGESAGT" &&
    bestehend.veranstaltungsstatus !== "ABGESAGT"
  ) {
    errors.veranstaltungsstatus =
      "Bitte die Absage über die Aktion „Absagen“ dokumentieren (Absagezeitpunkt, Absagegrund und Stornierungscheckliste).";
  }

  // F-010: Eine Wiederaufnahme benötigt eine ausdrückliche Bestätigung und läuft über die
  // Aktion "Wiederaufnehmen". Das bloße Ändern des Status hebt die Absage nicht auf.
  if (
    !hasErrors(errors) &&
    bestehend &&
    bestehend.veranstaltungsstatus === "ABGESAGT" &&
    values.veranstaltungsstatus !== "ABGESAGT"
  ) {
    errors.veranstaltungsstatus =
      "Bitte die Wiederaufnahme über die Aktion „Wiederaufnehmen“ ausdrücklich bestätigen.";
  }

  // B-8 (FINAL-QA-01): Wird das Budget so gesenkt, dass bestehende verbindliche Kosten das neue
  // Budget überschreiten, muss die Überschreitung ausdrücklich bestätigt und im Änderungsverlauf
  // dokumentiert werden. Bestehende Buchungen, Verträge, Zahlungen und Freigaben bleiben unverändert.
  const neuesBudgetCent = budgetCentAus(values.budget);
  let budgetSenkungUeberschreitung = false;
  let verbindlicheKostenCent = 0;
  if (!hasErrors(errors) && bestehend) {
    const budget = await ladeBudgetuebersicht(id);
    verbindlicheKostenCent = budget.verbindlichCent;
    const altesBudgetCent = bestehend.budgetCent;
    if (
      neuesBudgetCent !== null &&
      verbindlicheKostenCent > 0 &&
      neuesBudgetCent < verbindlicheKostenCent &&
      (altesBudgetCent === null || neuesBudgetCent < altesBudgetCent)
    ) {
      budgetSenkungUeberschreitung = true;
      if (read(formData, "budgetSenkungBestaetigt") !== "on") {
        errors.budgetSenkungBestaetigt =
          `Das neue Budget (${formatCents(neuesBudgetCent)}) liegt unter den bereits verbindlichen Kosten ` +
          `(${formatCents(verbindlicheKostenCent)}). Bitte die resultierende Überschreitung ausdrücklich bestätigen.`;
      }
    }
  }

  if (hasErrors(errors)) return { errors, values };

  const datum = parseDateInput(values.datum);
  const aenderungen = vergleicheVeranstaltung(
    {
      teilnehmerzahl: bestehend!.teilnehmerzahl,
      datum: bestehend!.datum,
      ort: bestehend!.ort,
      budgetCent: bestehend!.budgetCent,
      veranstaltungsstatus: bestehend!.veranstaltungsstatus,
    },
    {
      teilnehmerzahl: values.teilnehmerzahl ? Number(values.teilnehmerzahl) : null,
      datum,
      ort: values.ort || null,
      budgetCent: budgetCentAus(values.budget),
      veranstaltungsstatus: values.veranstaltungsstatus,
    },
  );

  await prisma.$transaction(async (tx) => {
    await tx.veranstaltung.update({ where: { id }, data: toData(values) });

    // F-010: wesentliche Änderungen dokumentieren (gruppiert, nur tatsächlich veränderte Werte).
    if (aenderungen.length > 0) {
      const gruppe = randomUUID();
      const pruefung = erfordertPruefung(aenderungen);
      // B-8: Die ausdrückliche Freigabe einer Budgetsenkung unter die verbindlichen Kosten wird
      // im vorhandenen Änderungsverlauf nachvollziehbar dokumentiert (kein paralleles System).
      const dokumentationsGrund = budgetSenkungUeberschreitung
        ? [
            grund,
            `Budgetüberschreitung ausdrücklich freigegeben (neues Budget ${formatCents(neuesBudgetCent!)}, verbindliche Kosten ${formatCents(verbindlicheKostenCent)}).`,
          ]
            .filter(Boolean)
            .join(" · ")
        : grund || null;
      await tx.veranstaltungAenderung.createMany({
        data: aenderungen.map((aenderung) => ({
          veranstaltungId: id,
          gruppe,
          art: aenderung.art,
          feld: aenderung.feld,
          vorherWert: aenderung.vorherWert,
          nachherWert: aenderung.nachherWert,
          grund: dokumentationsGrund,
          pruefungStatus: pruefung ? "OFFEN" : "KEINE_ERFORDERLICH",
          pruefungAm: pruefung ? null : new Date(),
        })),
      });
    }

  });

  // Anzahlungsstatus aus Budget und erfassten Zahlungen neu ableiten.
  await syncAnzahlungsstatus(id);

  revalidatePath("/veranstaltungen");
  revalidatePath(`/veranstaltungen/${id}`);
  revalidatePath("/");
  revalidatePath("/aufgaben");
  revalidatePath("/");
  redirect(aenderungen.length > 0 ? `/veranstaltungen/${id}?tab=aenderungen` : `/veranstaltungen/${id}`);
}

export async function deleteVeranstaltung(formData: FormData): Promise<void> {
  const id = read(formData, "id");

  const anzahlBuchungen = await prisma.buchung.count({ where: { veranstaltungId: id } });
  if (anzahlBuchungen > 0) {
    redirect(`/veranstaltungen/${id}?fehler=buchungen`);
  }

  // B-1 (FINAL-QA-01): Finanzielle Nachweise schützen die Veranstaltung vor versehentlichem
  // Löschen. Erfasste Anzahlungen und Rechnungen dürfen nicht über einen Cascade-Pfad verloren
  // gehen; es erfolgt keine automatische Löschung, Umbuchung oder Rückzahlung.
  const [anzahlAnzahlungen, anzahlRechnungen] = await Promise.all([
    prisma.anzahlung.count({ where: { veranstaltungId: id } }),
    prisma.rechnung.count({ where: { veranstaltungId: id } }),
  ]);
  if (anzahlAnzahlungen > 0 || anzahlRechnungen > 0) {
    redirect(`/veranstaltungen/${id}?fehler=finanzen`);
  }

  // F-006: Eine Veranstaltung mit erfassten Aufgaben darf nicht versehentlich geloescht werden
  // (onDelete: Restrict). Die Aufgaben muessen zuerst entfernt werden.
  const anzahlAufgaben = await prisma.aufgabe.count({ where: { veranstaltungId: id } });
  if (anzahlAufgaben > 0) {
    redirect(`/veranstaltungen/${id}?fehler=aufgaben`);
  }

  // F-007: Eine Veranstaltung mit erfassten Terminen darf nicht versehentlich geloescht werden
  // (onDelete: Restrict). Die Termine muessen zuerst entfernt werden.
  const anzahlTermine = await prisma.termin.count({ where: { veranstaltungId: id } });
  if (anzahlTermine > 0) {
    redirect(`/veranstaltungen/${id}?fehler=termine`);
  }

  // F-010: Der Änderungsverlauf und Stornierungsvorgänge schützen die Veranstaltung ebenfalls.
  const anzahlAenderungen = await prisma.veranstaltungAenderung.count({ where: { veranstaltungId: id } });
  const anzahlVorgaenge = await prisma.stornoVorgang.count({ where: { veranstaltungId: id } });
  if (anzahlAenderungen > 0 || anzahlVorgaenge > 0) {
    redirect(`/veranstaltungen/${id}?fehler=historie`);
  }

  try {
    await prisma.veranstaltung.delete({ where: { id } });
  } catch {
    redirect(`/veranstaltungen/${id}?fehler=loeschen`);
  }

  revalidatePath("/veranstaltungen");
  revalidatePath("/");
  redirect("/veranstaltungen");
}

/**
 * Speichert die veranstaltungsbezogene Erfahrungsnotiz (F-011). Kompakter Freitext; die Notiz
 * veraendert weder Kundenpraeferenzen noch Dienstleisterbewertungen und wird nicht automatisch
 * in Vorlagen uebernommen.
 */
export async function speichereErfahrungsnotiz(
  id: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const values = { erfahrungsnotiz: read(formData, "erfahrungsnotiz") };
  const errors = validateErfahrungsnotiz(values);
  if (hasErrors(errors)) return { errors, values };

  await prisma.veranstaltung.update({
    where: { id },
    data: { erfahrungsnotiz: values.erfahrungsnotiz.trim() || null },
  });

  revalidatePath(`/veranstaltungen/${id}`);
  revalidatePath("/kunden");
  revalidatePath("/");
  return { errors: {}, values: { erfahrungsnotiz: values.erfahrungsnotiz, gespeichert: "1" } };
}

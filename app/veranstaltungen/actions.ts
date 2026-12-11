"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { read, type FormState } from "@/lib/forms";
import { parseEuroToCents } from "@/lib/money";
import { parseDateInput, subtractDays } from "@/lib/format";
import { hasErrors, validateVeranstaltung } from "@/lib/validation";
import { berechneAnzahlung, summeAnzahlungenCent, syncAnzahlungsstatus } from "@/lib/anzahlung";
import { VENDOR_CUTOFF_TAGE } from "@/lib/cutoff";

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

  const bestehend = await prisma.veranstaltung.findUnique({
    where: { id },
    select: { veranstaltungsstatus: true },
  });
  if (!bestehend) {
    errors.bezeichnung = "Die Veranstaltung existiert nicht mehr.";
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

  if (hasErrors(errors)) return { errors, values };

  await prisma.veranstaltung.update({ where: { id }, data: toData(values) });
  // Anzahlungsstatus aus Budget und erfassten Zahlungen neu ableiten.
  await syncAnzahlungsstatus(id);

  revalidatePath("/veranstaltungen");
  revalidatePath(`/veranstaltungen/${id}`);
  revalidatePath("/");
  redirect(`/veranstaltungen/${id}`);
}

export async function deleteVeranstaltung(formData: FormData): Promise<void> {
  const id = read(formData, "id");

  const anzahlBuchungen = await prisma.buchung.count({ where: { veranstaltungId: id } });
  if (anzahlBuchungen > 0) {
    redirect(`/veranstaltungen/${id}?fehler=buchungen`);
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

  try {
    await prisma.veranstaltung.delete({ where: { id } });
  } catch {
    redirect(`/veranstaltungen/${id}?fehler=loeschen`);
  }

  revalidatePath("/veranstaltungen");
  revalidatePath("/");
  redirect("/veranstaltungen");
}

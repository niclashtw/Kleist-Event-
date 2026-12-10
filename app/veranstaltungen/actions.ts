"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { read, type FormState } from "@/lib/forms";
import { parseEuroToCents } from "@/lib/money";
import { parseDateInput, subtractDays } from "@/lib/format";
import { hasErrors, validateVeranstaltung } from "@/lib/validation";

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
    anzahlungsstatus: read(formData, "anzahlungsstatus") || "OFFEN",
    vendorCutoff: read(formData, "vendorCutoff"),
  };
}

function toData(values: Record<string, string>) {
  const datum = parseDateInput(values.datum);
  let vendorCutoff = parseDateInput(values.vendorCutoff);
  if (!vendorCutoff && datum) {
    // Annahme aus BR04: Vendor-Cutoff ist 21 Tage vor der Veranstaltung.
    vendorCutoff = subtractDays(datum, 21);
  }

  const teilnehmerzahl = values.teilnehmerzahl ? Number(values.teilnehmerzahl) : null;
  const budget = parseEuroToCents(values.budget);

  return {
    bezeichnung: values.bezeichnung,
    art: values.art || null,
    datum,
    ort: values.ort || null,
    teilnehmerzahl,
    budgetCent: budget === null || Number.isNaN(budget) ? null : budget,
    angebotsstatus: values.angebotsstatus,
    veranstaltungsstatus: values.veranstaltungsstatus,
    anzahlungsstatus: values.anzahlungsstatus,
    vendorCutoff,
    kundeId: values.kundeId,
  };
}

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
    anzahlungsstatus: values.anzahlungsstatus,
    vendorCutoff: values.vendorCutoff,
  });

  if (!hasErrors(errors)) {
    const kunde = await prisma.kunde.findUnique({ where: { id: values.kundeId } });
    if (!kunde) errors.kundeId = "Der gewählte Kunde existiert nicht mehr.";
  }

  if (hasErrors(errors)) return { errors, values };

  const veranstaltung = await prisma.veranstaltung.create({ data: toData(values) });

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
    anzahlungsstatus: values.anzahlungsstatus,
    vendorCutoff: values.vendorCutoff,
  });

  if (!hasErrors(errors)) {
    const kunde = await prisma.kunde.findUnique({ where: { id: values.kundeId } });
    if (!kunde) errors.kundeId = "Der gewählte Kunde existiert nicht mehr.";
  }

  if (hasErrors(errors)) return { errors, values };

  await prisma.veranstaltung.update({ where: { id }, data: toData(values) });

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

  try {
    await prisma.veranstaltung.delete({ where: { id } });
  } catch {
    redirect(`/veranstaltungen/${id}?fehler=loeschen`);
  }

  revalidatePath("/veranstaltungen");
  revalidatePath("/");
  redirect("/veranstaltungen");
}

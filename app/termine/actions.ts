"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { read, type FormState } from "@/lib/forms";
import { parseDateInput, parseTimeInput } from "@/lib/format";
import { hasErrors, validateTermin } from "@/lib/validation";

const STANDARD_ZURUECK = "/termine";

/**
 * Erlaubt nur interne Ruecksprungpfade ("/..." ohne "//"), damit ein manipuliertes
 * Formularfeld keinen externen Redirect ausloesen kann.
 */
function sichereZurueck(value: string): string {
  const ziel = value.trim();
  if (ziel.startsWith("/") && !ziel.startsWith("//")) return ziel;
  return STANDARD_ZURUECK;
}

function readTermin(formData: FormData) {
  return {
    bezeichnung: read(formData, "bezeichnung"),
    beschreibung: read(formData, "beschreibung"),
    datum: read(formData, "datum"),
    beginn: read(formData, "beginn"),
    ende: read(formData, "ende"),
    ueberMitternacht: read(formData, "ueberMitternacht"),
    ort: read(formData, "ort"),
    veranstaltungId: read(formData, "veranstaltungId"),
  };
}

function toData(values: ReturnType<typeof readTermin>) {
  const datum = parseDateInput(values.datum);
  const beginnMinuten = parseTimeInput(values.beginn);
  const endeMinuten = values.ende ? parseTimeInput(values.ende) : null;
  const ueberMitternacht = values.ueberMitternacht === "on" || values.ueberMitternacht === "1";

  return {
    bezeichnung: values.bezeichnung,
    beschreibung: values.beschreibung || null,
    datum: datum!,
    beginnMinuten: beginnMinuten!,
    endeMinuten,
    endeTagesversatz: endeMinuten !== null && ueberMitternacht ? 1 : 0,
    ort: values.ort || null,
    veranstaltungId: values.veranstaltungId,
  };
}

function revalidate(veranstaltungId: string) {
  revalidatePath("/termine");
  revalidatePath(`/veranstaltungen/${veranstaltungId}`);
  revalidatePath("/veranstaltungen");
  revalidatePath("/");
}

export async function createTermin(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = readTermin(formData);
  const zurueck = sichereZurueck(read(formData, "zurueck"));
  const errors = validateTermin(values);

  if (!hasErrors(errors)) {
    const veranstaltung = await prisma.veranstaltung.findUnique({
      where: { id: values.veranstaltungId },
      select: { id: true },
    });
    if (!veranstaltung) errors.veranstaltungId = "Die gewählte Veranstaltung existiert nicht mehr.";
  }

  if (hasErrors(errors)) return { errors, values };

  await prisma.termin.create({ data: toData(values) });

  revalidate(values.veranstaltungId);
  redirect(zurueck);
}

export async function updateTermin(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const values = readTermin(formData);
  const zurueck = sichereZurueck(read(formData, "zurueck"));
  const errors = validateTermin(values);

  const bestehend = await prisma.termin.findUnique({ where: { id }, select: { veranstaltungId: true } });
  if (!bestehend) {
    errors.bezeichnung = "Dieser Termin existiert nicht mehr.";
    return { errors, values };
  }

  if (!hasErrors(errors)) {
    const veranstaltung = await prisma.veranstaltung.findUnique({
      where: { id: values.veranstaltungId },
      select: { id: true },
    });
    if (!veranstaltung) errors.veranstaltungId = "Die gewählte Veranstaltung existiert nicht mehr.";
  }

  if (hasErrors(errors)) return { errors, values };

  await prisma.termin.update({ where: { id }, data: toData(values) });

  revalidate(values.veranstaltungId);
  redirect(zurueck);
}

export async function deleteTermin(formData: FormData): Promise<void> {
  const id = read(formData, "id");
  const zurueck = sichereZurueck(read(formData, "zurueck"));

  const termin = await prisma.termin.findUnique({ where: { id }, select: { veranstaltungId: true } });
  if (!termin) redirect(zurueck);

  await prisma.termin.delete({ where: { id } });

  revalidate(termin.veranstaltungId);
  redirect(zurueck);
}

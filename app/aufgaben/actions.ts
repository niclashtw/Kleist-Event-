"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { read, type FormState } from "@/lib/forms";
import { parseDateInput } from "@/lib/format";
import { hasErrors, validateAufgabe } from "@/lib/validation";

const STANDARD_ZURUECK = "/aufgaben";

/**
 * Erlaubt nur interne Ruecksprungpfade ("/..." ohne "//"), damit ein manipuliertes
 * Formularfeld keinen externen Redirect ausloesen kann.
 */
function sichereZurueck(value: string): string {
  const ziel = value.trim();
  if (ziel.startsWith("/") && !ziel.startsWith("//")) return ziel;
  return STANDARD_ZURUECK;
}

function readAufgabe(formData: FormData) {
  return {
    bezeichnung: read(formData, "bezeichnung"),
    beschreibung: read(formData, "beschreibung"),
    faelligkeit: read(formData, "faelligkeit"),
    veranstaltungId: read(formData, "veranstaltungId"),
  };
}

function revalidate(veranstaltungId: string) {
  revalidatePath(`/veranstaltungen/${veranstaltungId}`);
  revalidatePath("/aufgaben");
  revalidatePath("/veranstaltungen");
}

export async function createAufgabe(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = readAufgabe(formData);
  const zurueck = sichereZurueck(read(formData, "zurueck"));
  const errors = validateAufgabe(values);

  if (!hasErrors(errors)) {
    const veranstaltung = await prisma.veranstaltung.findUnique({
      where: { id: values.veranstaltungId },
      select: { id: true },
    });
    if (!veranstaltung) errors.veranstaltungId = "Die gewählte Veranstaltung existiert nicht mehr.";
  }

  if (hasErrors(errors)) return { errors, values };

  await prisma.aufgabe.create({
    data: {
      bezeichnung: values.bezeichnung,
      beschreibung: values.beschreibung || null,
      faelligkeit: parseDateInput(values.faelligkeit),
      veranstaltungId: values.veranstaltungId,
    },
  });

  revalidate(values.veranstaltungId);
  redirect(zurueck);
}

export async function updateAufgabe(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const values = readAufgabe(formData);
  const zurueck = sichereZurueck(read(formData, "zurueck"));
  const errors = validateAufgabe(values);

  const bestehend = await prisma.aufgabe.findUnique({
    where: { id },
    select: { veranstaltungId: true },
  });
  if (!bestehend) {
    errors.bezeichnung = "Diese Aufgabe existiert nicht mehr.";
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

  await prisma.aufgabe.update({
    where: { id },
    data: {
      bezeichnung: values.bezeichnung,
      beschreibung: values.beschreibung || null,
      faelligkeit: parseDateInput(values.faelligkeit),
      veranstaltungId: values.veranstaltungId,
    },
  });

  revalidate(values.veranstaltungId);
  redirect(zurueck);
}

/**
 * Markiert eine Aufgabe als erledigt. Ist sie bereits erledigt, bleibt der vorhandene
 * Erledigungszeitpunkt unveraendert (idempotent, keine widerspruechlichen Zustaende).
 */
export async function erledigeAufgabe(formData: FormData): Promise<void> {
  const id = read(formData, "id");
  const zurueck = sichereZurueck(read(formData, "zurueck"));

  const aufgabe = await prisma.aufgabe.findUnique({ where: { id }, select: { erledigt: true, veranstaltungId: true } });
  if (!aufgabe) redirect(zurueck);

  if (!aufgabe.erledigt) {
    await prisma.aufgabe.update({
      where: { id },
      data: { erledigt: true, erledigtAm: new Date() },
    });
  }

  revalidate(aufgabe.veranstaltungId);
  redirect(zurueck);
}

/**
 * Oeffnet eine erledigte Aufgabe wieder. Ist sie bereits offen, aendert sich nichts.
 * Der Erledigungszeitpunkt wird dabei auf null gesetzt (kein veralteter Zeitstempel).
 */
export async function oeffneAufgabe(formData: FormData): Promise<void> {
  const id = read(formData, "id");
  const zurueck = sichereZurueck(read(formData, "zurueck"));

  const aufgabe = await prisma.aufgabe.findUnique({ where: { id }, select: { erledigt: true, veranstaltungId: true } });
  if (!aufgabe) redirect(zurueck);

  if (aufgabe.erledigt) {
    await prisma.aufgabe.update({
      where: { id },
      data: { erledigt: false, erledigtAm: null },
    });
  }

  revalidate(aufgabe.veranstaltungId);
  redirect(zurueck);
}

export async function deleteAufgabe(formData: FormData): Promise<void> {
  const id = read(formData, "id");
  const zurueck = sichereZurueck(read(formData, "zurueck"));

  const aufgabe = await prisma.aufgabe.findUnique({ where: { id }, select: { veranstaltungId: true } });
  if (!aufgabe) redirect(zurueck);

  await prisma.aufgabe.delete({ where: { id } });

  revalidate(aufgabe.veranstaltungId);
  redirect(zurueck);
}

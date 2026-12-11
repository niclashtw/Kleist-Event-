"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { read, type Errors, type FormState } from "@/lib/forms";
import { hasErrors, validateAenderungBuchungStatus } from "@/lib/validation";

const STANDARD_ZURUECK = "/veranstaltungen";

function sichereZurueck(value: string): string {
  const ziel = value.trim();
  if (ziel.startsWith("/") && !ziel.startsWith("//")) return ziel;
  return STANDARD_ZURUECK;
}

/**
 * Markiert ausgewählte Dienstleisterbuchungen als potenziell von einer Änderung betroffen.
 * Die Zuordnung wird serverseitig gegen dieselbe Veranstaltung geprüft (keine
 * veranstaltungsübergreifenden Zuordnungen). Wiederholte Übermittlung erzeugt keine Duplikate.
 */
export async function speichereBetroffeneBuchungen(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const gruppe = read(formData, "gruppe");
  const veranstaltungId = read(formData, "veranstaltungId");
  const zurueck = sichereZurueck(read(formData, "zurueck"));
  const buchungIds = [...new Set(formData.getAll("buchungIds").map((wert) => String(wert)).filter(Boolean))];
  const values = { gruppe, veranstaltungId, zurueck };

  const errors: Errors = {};

  const zeilen = gruppe
    ? await prisma.veranstaltungAenderung.findMany({ where: { gruppe }, select: { veranstaltungId: true } })
    : [];
  if (zeilen.length === 0) {
    errors.gruppe = "Die Änderung existiert nicht mehr.";
  } else if (zeilen.some((zeile) => zeile.veranstaltungId !== veranstaltungId)) {
    errors.gruppe = "Die Änderung gehört nicht zu dieser Veranstaltung.";
  }

  if (buchungIds.length === 0) {
    errors.buchungIds = "Bitte mindestens eine Buchung auswählen oder „Keine Buchung betroffen“ bestätigen.";
  }

  if (!hasErrors(errors)) {
    const buchungen = await prisma.buchung.findMany({
      where: { id: { in: buchungIds } },
      select: { id: true, veranstaltungId: true },
    });
    if (buchungen.length !== buchungIds.length || buchungen.some((buchung) => buchung.veranstaltungId !== veranstaltungId)) {
      errors.buchungIds = "Mindestens eine gewählte Buchung gehört nicht zu dieser Veranstaltung.";
    }
  }

  if (hasErrors(errors)) return { errors, values };

  await prisma.$transaction(async (tx) => {
    for (const buchungId of buchungIds) {
      await tx.aenderungBuchung.upsert({
        where: { gruppe_buchungId: { gruppe, buchungId } },
        create: { gruppe, buchungId },
        update: {},
      });
    }
    await tx.veranstaltungAenderung.updateMany({
      where: { gruppe },
      data: { pruefungStatus: "BETROFFENE_DOKUMENTIERT", pruefungAm: new Date() },
    });
  });

  revalidatePath(`/veranstaltungen/${veranstaltungId}`);
  redirect(zurueck);
}

/** Bestätigt ausdrücklich, dass keine Buchung geprüft werden muss. */
export async function bestaetigeKeineBetroffenenBuchungen(formData: FormData): Promise<void> {
  const gruppe = read(formData, "gruppe");
  const veranstaltungId = read(formData, "veranstaltungId");
  const zurueck = sichereZurueck(read(formData, "zurueck"));

  const zeilen = await prisma.veranstaltungAenderung.findMany({
    where: { gruppe },
    select: { veranstaltungId: true },
  });
  if (zeilen.length === 0 || zeilen.some((zeile) => zeile.veranstaltungId !== veranstaltungId)) {
    redirect(zurueck);
  }

  await prisma.veranstaltungAenderung.updateMany({
    where: { gruppe },
    data: { pruefungStatus: "KEINE_ERFORDERLICH", pruefungAm: new Date() },
  });

  revalidatePath(`/veranstaltungen/${veranstaltungId}`);
  redirect(zurueck);
}

/** Aktualisiert den Bearbeitungsstand einer betroffenen Buchung. */
export async function aktualisiereAenderungBuchung(
  id: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const status = read(formData, "status");
  const notiz = read(formData, "notiz");
  const zurueck = sichereZurueck(read(formData, "zurueck"));
  const values = { status, notiz, zurueck };

  const errors = validateAenderungBuchungStatus({ status });

  const bestehend = await prisma.aenderungBuchung.findUnique({
    where: { id },
    select: { id: true, buchung: { select: { veranstaltungId: true } } },
  });
  if (!bestehend) {
    errors.status = "Diese Buchungszuordnung existiert nicht mehr.";
  }

  if (hasErrors(errors)) return { errors, values };

  await prisma.aenderungBuchung.update({
    where: { id },
    data: { bearbeitungsstatus: status, notiz: notiz || null },
  });

  revalidatePath(`/veranstaltungen/${bestehend!.buchung.veranstaltungId}`);
  redirect(zurueck);
}

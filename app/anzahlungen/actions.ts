"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { read, type FormState } from "@/lib/forms";
import { parseEuroToCents } from "@/lib/money";
import { parseDateInput } from "@/lib/format";
import { hasErrors, validateAnzahlung } from "@/lib/validation";
import { syncAnzahlungsstatus } from "@/lib/anzahlung";
import { verbraucheToken } from "@/lib/idempotenz";

// Aktionen der Anzahlungshistorie (nachvollziehbare Dokumentation).
const ANZAHLUNG_ERFASST = "ERFASST";
const ANZAHLUNG_KORRIGIERT = "KORRIGIERT";
const ANZAHLUNG_GELOESCHT = "GELOESCHT";

function readAnzahlung(formData: FormData) {
  return {
    veranstaltungId: read(formData, "veranstaltungId"),
    betrag: read(formData, "betrag"),
    eingangAm: read(formData, "eingangAm"),
    notiz: read(formData, "notiz"),
  };
}

function revalidate(veranstaltungId: string) {
  revalidatePath(`/veranstaltungen/${veranstaltungId}`);
  revalidatePath("/veranstaltungen");
  revalidatePath("/");
}

export async function createAnzahlung(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = readAnzahlung(formData);
  const errors = validateAnzahlung(values);

  if (!hasErrors(errors)) {
    const veranstaltung = await prisma.veranstaltung.findUnique({ where: { id: values.veranstaltungId } });
    if (!veranstaltung) errors.veranstaltungId = "Die Veranstaltung existiert nicht mehr.";
  }

  if (hasErrors(errors)) return { errors, values };

  // B-7 (FINAL-QA-01): Schutz vor versehentlicher Doppeluebermittlung desselben Formulars.
  // Zwei bewusst erfasste identische Zahlungen bleiben moeglich, weil jedes Absenden ein neues
  // Token erzeugt. Ohne Token (z. B. in Tests) wird nicht blockiert.
  if (!verbraucheToken(read(formData, "formToken"))) {
    return { errors: { betrag: "Dieser Zahlungseingang wurde bereits erfasst." }, values };
  }

  const betragCent = parseEuroToCents(values.betrag) as number;
  const eingangAm = parseDateInput(values.eingangAm) as Date;

  // B-9: Finanzieller Datensatz und Historieneintrag werden gemeinsam in einer Transaktion
  // gespeichert. Bei einem Fehler entsteht kein unvollstaendiger Vorgang.
  await prisma.$transaction(async (tx) => {
    const anzahlung = await tx.anzahlung.create({
      data: {
        veranstaltungId: values.veranstaltungId,
        betragCent,
        eingangAm,
        notiz: values.notiz || null,
      },
    });

    await tx.anzahlungEreignis.create({
      data: {
        veranstaltungId: values.veranstaltungId,
        anzahlungId: anzahlung.id,
        aktion: ANZAHLUNG_ERFASST,
        betragNachherCent: betragCent,
        notiz: values.notiz || null,
      },
    });
  });

  await syncAnzahlungsstatus(values.veranstaltungId);
  revalidate(values.veranstaltungId);
  redirect(`/veranstaltungen/${values.veranstaltungId}`);
}

export async function updateAnzahlung(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const values = readAnzahlung(formData);
  const errors = validateAnzahlung(values);
  if (hasErrors(errors)) return { errors, values };

  const bestehend = await prisma.anzahlung.findUnique({ where: { id } });
  if (!bestehend) {
    errors.betrag = "Diese Anzahlung existiert nicht mehr.";
    return { errors, values };
  }

  const betragCent = parseEuroToCents(values.betrag) as number;
  const eingangAm = parseDateInput(values.eingangAm) as Date;
  const veranstaltungId = bestehend.veranstaltungId;

  // B-9: Korrektur und Historieneintrag gemeinsam in einer Transaktion.
  await prisma.$transaction(async (tx) => {
    await tx.anzahlung.update({
      where: { id },
      data: { betragCent, eingangAm, notiz: values.notiz || null },
    });

    await tx.anzahlungEreignis.create({
      data: {
        veranstaltungId,
        anzahlungId: id,
        aktion: ANZAHLUNG_KORRIGIERT,
        betragVorherCent: bestehend.betragCent,
        betragNachherCent: betragCent,
        notiz: values.notiz || null,
      },
    });
  });

  await syncAnzahlungsstatus(veranstaltungId);
  revalidate(veranstaltungId);
  redirect(`/veranstaltungen/${veranstaltungId}`);
}

export async function deleteAnzahlung(formData: FormData): Promise<void> {
  const id = read(formData, "id");
  const bestehend = await prisma.anzahlung.findUnique({ where: { id } });
  if (!bestehend) redirect("/veranstaltungen");

  const veranstaltungId = bestehend.veranstaltungId;

  // B-9: Loeschung und Historieneintrag gemeinsam in einer Transaktion.
  await prisma.$transaction(async (tx) => {
    await tx.anzahlung.delete({ where: { id } });

    await tx.anzahlungEreignis.create({
      data: {
        veranstaltungId,
        anzahlungId: id,
        aktion: ANZAHLUNG_GELOESCHT,
        betragVorherCent: bestehend.betragCent,
        betragNachherCent: null,
      },
    });
  });

  await syncAnzahlungsstatus(veranstaltungId);
  revalidate(veranstaltungId);
  redirect(`/veranstaltungen/${veranstaltungId}`);
}

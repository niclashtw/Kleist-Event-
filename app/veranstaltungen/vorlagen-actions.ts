"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { read, type FormState } from "@/lib/forms";
import { parseEuroToCents } from "@/lib/money";
import { parseDateInput, parseTimeInput } from "@/lib/format";
import { hasErrors, validateVorlage, validateVeranstaltungAusVorlage } from "@/lib/validation";
import { verbraucheToken } from "@/lib/idempotenz";
import { erstelleVeranstaltungAusVorlage, VorlageFehler } from "@/lib/vorlagen";

type VorlagePositionen = {
  dienstleister: Array<{ leistung: string; dienstleisterId: string; richtwert: string; gewerk: string }>;
  aufgaben: Array<{ bezeichnung: string; beschreibung: string; faelligkeitVersatzTage: string }>;
  termine: Array<{
    bezeichnung: string;
    beschreibung: string;
    datumVersatzTage: string;
    beginn: string;
    ende: string;
    ort: string;
  }>;
};

const LEERE_POSITIONEN: VorlagePositionen = { dienstleister: [], aufgaben: [], termine: [] };

function lesePositionen(formData: FormData): VorlagePositionen {
  const raw = read(formData, "positionen");
  if (!raw) return LEERE_POSITIONEN;
  try {
    const parsed = JSON.parse(raw) as Partial<VorlagePositionen>;
    return {
      dienstleister: Array.isArray(parsed.dienstleister) ? parsed.dienstleister : [],
      aufgaben: Array.isArray(parsed.aufgaben) ? parsed.aufgaben : [],
      termine: Array.isArray(parsed.termine) ? parsed.termine : [],
    };
  } catch {
    return LEERE_POSITIONEN;
  }
}

function centsOderNull(value: string): number | null {
  const cents = parseEuroToCents(value);
  return cents === null || Number.isNaN(cents) ? null : cents;
}

function intOderNull(value: string): number | null {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return null;
  const zahl = Number(trimmed);
  return Number.isInteger(zahl) ? zahl : null;
}

/** Uebersetzt die JSON-Positionen in Prisma-verschachtelte Create-Daten. */
async function positionenZuCreate(positionen: VorlagePositionen) {
  const dienstleisterIds = [...new Set(positionen.dienstleister.map((p) => p.dienstleisterId).filter(Boolean))];
  const dienstleister = await prisma.dienstleister.findMany({
    where: { id: { in: dienstleisterIds } },
    select: { id: true, firma: true },
  });
  const firmaById = new Map(dienstleister.map((eintrag) => [eintrag.id, eintrag.firma]));

  const dienstleisterRows = positionen.dienstleister
    .filter((p) => p.leistung.trim())
    .map((p, index) => ({
      leistung: p.leistung.trim(),
      richtwertCent: centsOderNull(p.richtwert),
      gewerk: p.gewerk.trim() || null,
      reihenfolge: index,
      dienstleisterId: p.dienstleisterId && firmaById.has(p.dienstleisterId) ? p.dienstleisterId : null,
      dienstleisterFirma: p.dienstleisterId ? firmaById.get(p.dienstleisterId) ?? null : null,
    }));

  const aufgabenRows = positionen.aufgaben
    .filter((a) => a.bezeichnung.trim())
    .map((a, index) => ({
      bezeichnung: a.bezeichnung.trim(),
      beschreibung: a.beschreibung.trim() || null,
      faelligkeitVersatzTage: intOderNull(a.faelligkeitVersatzTage),
      reihenfolge: index,
    }));

  const termineRows = positionen.termine
    .filter((t) => t.bezeichnung.trim())
    .map((t, index) => ({
      bezeichnung: t.bezeichnung.trim(),
      beschreibung: t.beschreibung.trim() || null,
      datumVersatzTage: intOderNull(t.datumVersatzTage) ?? 0,
      beginnMinuten: parseTimeInput(t.beginn) ?? 0,
      endeMinuten: parseTimeInput(t.ende),
      ort: t.ort.trim() || null,
      reihenfolge: index,
    }));

  return { dienstleisterRows, aufgabenRows, termineRows };
}

function revalidateVorlagen() {
  revalidatePath("/veranstaltungen");
  revalidatePath("/veranstaltungen/vorlagen");
  revalidatePath("/");
}

function readKopf(formData: FormData): Record<string, string> {
  return {
    name: read(formData, "name"),
    beschreibung: read(formData, "beschreibung"),
    art: read(formData, "art"),
    typischeTeilnehmerzahl: read(formData, "typischeTeilnehmerzahl"),
    typischerOrt: read(formData, "typischerOrt"),
    budgetRichtwert: read(formData, "budgetRichtwert"),
    kundeId: read(formData, "kundeId"),
  };
}

export async function createVorlage(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = readKopf(formData);
  const positionen = lesePositionen(formData);
  const errors = validateVorlage({
    name: values.name,
    art: values.art,
    typischeTeilnehmerzahl: values.typischeTeilnehmerzahl,
    budgetRichtwert: values.budgetRichtwert,
  });

  if (values.kundeId) {
    const kunde = await prisma.kunde.findUnique({ where: { id: values.kundeId }, select: { id: true } });
    if (!kunde) errors.kundeId = "Der gewählte Kunde existiert nicht mehr.";
  }

  if (hasErrors(errors)) return { errors, values: { ...values, positionen: JSON.stringify(positionen) } };

  const { dienstleisterRows, aufgabenRows, termineRows } = await positionenZuCreate(positionen);

  const vorlage = await prisma.veranstaltungVorlage.create({
    data: {
      name: values.name,
      beschreibung: values.beschreibung || null,
      art: values.art || null,
      typischeTeilnehmerzahl: intOderNull(values.typischeTeilnehmerzahl),
      typischerOrt: values.typischerOrt || null,
      budgetRichtwertCent: centsOderNull(values.budgetRichtwert),
      kundeId: values.kundeId || null,
      dienstleister: { create: dienstleisterRows },
      aufgaben: { create: aufgabenRows },
      termine: { create: termineRows },
    },
  });

  revalidateVorlagen();
  redirect(`/veranstaltungen/vorlagen/${vorlage.id}`);
}

export async function updateVorlage(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const values = readKopf(formData);
  const positionen = lesePositionen(formData);
  const errors = validateVorlage({
    name: values.name,
    art: values.art,
    typischeTeilnehmerzahl: values.typischeTeilnehmerzahl,
    budgetRichtwert: values.budgetRichtwert,
  });

  if (values.kundeId) {
    const kunde = await prisma.kunde.findUnique({ where: { id: values.kundeId }, select: { id: true } });
    if (!kunde) errors.kundeId = "Der gewählte Kunde existiert nicht mehr.";
  }

  if (hasErrors(errors)) return { errors, values: { ...values, positionen: JSON.stringify(positionen) } };

  const { dienstleisterRows, aufgabenRows, termineRows } = await positionenZuCreate(positionen);

  await prisma.$transaction(async (tx) => {
    await tx.veranstaltungVorlage.update({
      where: { id },
      data: {
        name: values.name,
        beschreibung: values.beschreibung || null,
        art: values.art || null,
        typischeTeilnehmerzahl: intOderNull(values.typischeTeilnehmerzahl),
        typischerOrt: values.typischerOrt || null,
        budgetRichtwertCent: centsOderNull(values.budgetRichtwert),
        kundeId: values.kundeId || null,
      },
    });
    // Positionen vollstaendig neu setzen (Snapshot bleibt eigenstaendig; bereits erstellte
    // Veranstaltungen sind davon nicht betroffen).
    await tx.vorlageDienstleister.deleteMany({ where: { vorlageId: id } });
    await tx.vorlageAufgabe.deleteMany({ where: { vorlageId: id } });
    await tx.vorlageTermin.deleteMany({ where: { vorlageId: id } });
    if (dienstleisterRows.length) await tx.vorlageDienstleister.createMany({ data: dienstleisterRows.map((row) => ({ ...row, vorlageId: id })) });
    if (aufgabenRows.length) await tx.vorlageAufgabe.createMany({ data: aufgabenRows.map((row) => ({ ...row, vorlageId: id })) });
    if (termineRows.length) await tx.vorlageTermin.createMany({ data: termineRows.map((row) => ({ ...row, vorlageId: id })) });
  });

  revalidateVorlagen();
  revalidatePath(`/veranstaltungen/vorlagen/${id}`);
  redirect(`/veranstaltungen/vorlagen/${id}`);
}

export async function deleteVorlage(formData: FormData): Promise<void> {
  const id = read(formData, "id");
  await prisma.veranstaltungVorlage.delete({ where: { id } });
  revalidateVorlagen();
  redirect("/veranstaltungen");
}

export async function createVeranstaltungAusVorlage(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = {
    vorlageId: read(formData, "vorlageId"),
    kundeId: read(formData, "kundeId"),
    bezeichnung: read(formData, "bezeichnung"),
    datum: read(formData, "datum"),
    teilnehmerzahl: read(formData, "teilnehmerzahl"),
    ort: read(formData, "ort"),
    budget: read(formData, "budget"),
  };

  const errors = validateVeranstaltungAusVorlage(values);

  // Idempotenz: mehrfaches Absenden desselben Formulars erzeugt keine zweite Veranstaltung.
  const token = read(formData, "formToken");
  if (!hasErrors(errors) && !verbraucheToken(token)) {
    errors.vorlageId = "Dieses Formular wurde bereits übermittelt.";
  }

  if (!hasErrors(errors)) {
    const kunde = await prisma.kunde.findUnique({ where: { id: values.kundeId }, select: { id: true } });
    if (!kunde) errors.kundeId = "Der gewählte Kunde existiert nicht mehr.";
  }

  const dienstleisterPositionen = formData
    .getAll("dienstleisterPosition")
    .map((eintrag) => String(eintrag))
    .filter(Boolean)
    .map((eintrag) => {
      const [vorlageDienstleisterId, dienstleisterId] = eintrag.split("|");
      return { vorlageDienstleisterId, dienstleisterId: dienstleisterId || null };
    });
  const aufgabeIds = formData.getAll("aufgabeId").map((eintrag) => String(eintrag)).filter(Boolean);
  const terminIds = formData.getAll("terminId").map((eintrag) => String(eintrag)).filter(Boolean);

  if (hasErrors(errors)) return { errors, values };

  const datum = parseDateInput(values.datum)!;

  try {
    const { veranstaltungId } = await erstelleVeranstaltungAusVorlage({
      vorlageId: values.vorlageId,
      kundeId: values.kundeId,
      bezeichnung: values.bezeichnung,
      datum,
      teilnehmerzahl: intOderNull(values.teilnehmerzahl),
      ort: values.ort || null,
      budgetCent: centsOderNull(values.budget),
      dienstleisterPositionen,
      aufgabeIds,
      terminIds,
    });

    revalidatePath("/veranstaltungen");
    revalidatePath("/aufgaben");
    revalidatePath("/termine");
    revalidatePath("/");
    redirect(`/veranstaltungen/${veranstaltungId}`);
  } catch (error) {
    if (error instanceof VorlageFehler) {
      errors[error.feld] = error.message;
      return { errors, values };
    }
    throw error;
  }
}

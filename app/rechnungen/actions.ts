"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { read, type FormState } from "@/lib/forms";
import { parseDateInput, istZukunftsDatum } from "@/lib/format";
import { formatCents, parseEuroToCents } from "@/lib/money";
import { hasErrors, validateRechnung, validateZahlung } from "@/lib/validation";
import { regulaererRestbetragCent } from "@/lib/br05";
import { verbraucheToken } from "@/lib/idempotenz";
import {
  loeschePdf,
  pruefePdf,
  sichererAnzeigename,
  speicherePdf,
} from "@/lib/upload";

const STANDARD_ZURUECK = "/rechnungen";

function sichereZurueck(value: string): string {
  const ziel = value.trim();
  if (ziel.startsWith("/") && !ziel.startsWith("//")) return ziel;
  return STANDARD_ZURUECK;
}

function betragCent(wert: string): number | null {
  const cents = parseEuroToCents(wert);
  return cents === null || Number.isNaN(cents) ? null : cents;
}

function revalidateRechnung(rechnungId: string, veranstaltungId?: string | null, buchungId?: string | null) {
  revalidatePath("/rechnungen");
  revalidatePath(`/rechnungen/${rechnungId}`);
  revalidatePath("/veranstaltungen");
  revalidatePath("/");
  if (veranstaltungId) revalidatePath(`/veranstaltungen/${veranstaltungId}`);
  if (buchungId) revalidatePath(`/buchungen/${buchungId}`);
}

function readRechnung(formData: FormData) {
  return {
    veranstaltungId: read(formData, "veranstaltungId"),
    buchungId: read(formData, "buchungId"),
    richtung: read(formData, "richtung"),
    art: read(formData, "art"),
    rechnungsnummer: read(formData, "rechnungsnummer"),
    betrag: read(formData, "betrag"),
    rechnungsdatum: read(formData, "rechnungsdatum"),
    versandAm: read(formData, "versandAm"),
    eingangAm: read(formData, "eingangAm"),
    faelligkeit: read(formData, "faelligkeit"),
    beschreibung: read(formData, "beschreibung"),
    abweichungBestaetigt: read(formData, "abweichungBestaetigt"),
  };
}

/** Prueft Veranstaltung/Buchung und liefert einen Fehlertext oder null. */
async function pruefeReferenzen(werte: ReturnType<typeof readRechnung>): Promise<string | null> {
  const veranstaltung = await prisma.veranstaltung.findUnique({
    where: { id: werte.veranstaltungId },
    select: { id: true },
  });
  if (!veranstaltung) return "Die gewählte Veranstaltung existiert nicht mehr.";

  if (werte.art === "DIENSTLEISTER") {
    const buchung = await prisma.buchung.findUnique({
      where: { id: werte.buchungId },
      select: { id: true, veranstaltungId: true },
    });
    if (!buchung) return "Die gewählte Dienstleisterbuchung existiert nicht mehr.";
    if (buchung.veranstaltungId !== werte.veranstaltungId) {
      return "Die Buchung gehört nicht zu dieser Veranstaltung.";
    }
  }
  return null;
}

type RestAbweichung = { regulaerCent: number; betragCent: number };

/**
 * Regulärer Restrechnungsbetrag (70 % des Auftragswerts) und bereits fakturierter Ausgangsbetrag.
 * Die aktuell bearbeitete Rechnung wird dabei ausgeschlossen (Entwürfe zählen ohnehin nicht).
 */
async function restKontext(veranstaltungId: string, ausschlussRechnungId?: string) {
  const [veranstaltung, fakturiert] = await Promise.all([
    prisma.veranstaltung.findUnique({ where: { id: veranstaltungId }, select: { budgetCent: true } }),
    prisma.rechnung.aggregate({
      where: {
        veranstaltungId,
        richtung: "AUSGANG",
        status: "FESTGESCHRIEBEN",
        ...(ausschlussRechnungId ? { id: { not: ausschlussRechnungId } } : {}),
      },
      _sum: { betragCent: true },
    }),
  ]);
  const auftragswertCent = veranstaltung?.budgetCent ?? null;
  return {
    auftragswertCent,
    fakturiertCent: fakturiert._sum.betragCent ?? 0,
    regulaerCent: regulaererRestbetragCent(auftragswertCent),
  };
}

/**
 * Prüft eine Restrechnung gegen den regulären 70-%-Betrag. Abweichungen sind zulässig (z. B. bei
 * abweichender Anzahlungsrechnung oder geändertem Auftragswert), müssen aber ausdrücklich
 * bestätigt werden (Checkbox `abweichungBestaetigt`).
 */
async function pruefeRestAbweichung(
  werte: ReturnType<typeof readRechnung>,
  ausschlussRechnungId?: string,
): Promise<{ fehler?: string; abweichung?: RestAbweichung }> {
  if (werte.art !== "REST" || werte.richtung !== "AUSGANG") return {};
  const cents = betragCent(werte.betrag);
  if (cents === null) return {};
  const kontext = await restKontext(werte.veranstaltungId, ausschlussRechnungId);
  if (kontext.regulaerCent === null || cents === kontext.regulaerCent) return {};
  if (werte.abweichungBestaetigt !== "1") {
    return {
      fehler: `Der Betrag weicht vom regulären Restbetrag (70 % = ${formatCents(kontext.regulaerCent)}) ab. Bitte die Abweichung ausdrücklich bestätigen.`,
    };
  }
  return { abweichung: { regulaerCent: kontext.regulaerCent, betragCent: cents } };
}

export async function createRechnung(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = readRechnung(formData);
  const zurueck = sichereZurueck(read(formData, "zurueck"));
  const errors = validateRechnung(values);

  let abweichung: RestAbweichung | undefined;
  if (!hasErrors(errors)) {
    const referenzFehler = await pruefeReferenzen(values);
    if (referenzFehler) errors.buchungId = referenzFehler;
  }
  if (!hasErrors(errors)) {
    const rest = await pruefeRestAbweichung(values);
    if (rest.fehler) errors.abweichungBestaetigt = rest.fehler;
    abweichung = rest.abweichung;
  }
  if (hasErrors(errors)) return { errors, values };

  const rechnung = await prisma.$transaction(async (tx) => {
    const neu = await tx.rechnung.create({
      data: {
        rechnungsnummer: values.rechnungsnummer || null,
        richtung: values.richtung,
        art: values.art,
        status: "ENTWURF",
        betragCent: betragCent(values.betrag) as number,
        rechnungsdatum: parseDateInput(values.rechnungsdatum),
        versandAm: parseDateInput(values.versandAm),
        eingangAm: parseDateInput(values.eingangAm),
        faelligkeit: parseDateInput(values.faelligkeit),
        beschreibung: values.beschreibung || null,
        veranstaltungId: values.veranstaltungId,
        buchungId: values.art === "DIENSTLEISTER" ? values.buchungId : null,
      },
    });
    await tx.rechnungEreignis.create({
      data: { rechnungId: neu.id, aktion: "ERFASST", notiz: "Rechnungsentwurf angelegt." },
    });
    if (abweichung) {
      await tx.rechnungEreignis.create({
        data: {
          rechnungId: neu.id,
          aktion: "ABWEICHUNG_BESTAETIGT",
          notiz: `Restrechnung weicht vom regulären 70-%-Betrag ab (regulär ${formatCents(abweichung.regulaerCent)}, erfasst ${formatCents(abweichung.betragCent)}).`,
        },
      });
    }
    return neu;
  });

  revalidateRechnung(rechnung.id, rechnung.veranstaltungId, rechnung.buchungId);
  redirect(`/rechnungen/${rechnung.id}?zurueck=${encodeURIComponent(zurueck)}`);
}

export async function updateRechnung(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const values = readRechnung(formData);
  const bestehend = await prisma.rechnung.findUnique({ where: { id } });
  if (!bestehend) return { errors: { betrag: "Diese Rechnung existiert nicht mehr." }, values };
  if (bestehend.status !== "ENTWURF") {
    return {
      errors: { betrag: "Nur Entwürfe können bearbeitet werden. Festgeschriebene Rechnungen sind geschützt." },
      values,
    };
  }

  const errors = validateRechnung(values);
  let abweichung: RestAbweichung | undefined;
  if (!hasErrors(errors)) {
    const referenzFehler = await pruefeReferenzen(values);
    if (referenzFehler) errors.buchungId = referenzFehler;
  }
  if (!hasErrors(errors)) {
    const rest = await pruefeRestAbweichung(values, id);
    if (rest.fehler) errors.abweichungBestaetigt = rest.fehler;
    abweichung = rest.abweichung;
  }
  if (hasErrors(errors)) return { errors, values };

  await prisma.$transaction(async (tx) => {
    await tx.rechnung.update({
      where: { id },
      data: {
        rechnungsnummer: values.rechnungsnummer || null,
        richtung: values.richtung,
        art: values.art,
        betragCent: betragCent(values.betrag) as number,
        rechnungsdatum: parseDateInput(values.rechnungsdatum),
        versandAm: parseDateInput(values.versandAm),
        eingangAm: parseDateInput(values.eingangAm),
        faelligkeit: parseDateInput(values.faelligkeit),
        beschreibung: values.beschreibung || null,
        buchungId: values.art === "DIENSTLEISTER" ? values.buchungId : null,
      },
    });
    await tx.rechnungEreignis.create({
      data: { rechnungId: id, aktion: "AKTUALISIERT", notiz: "Entwurf bearbeitet." },
    });
    if (abweichung) {
      await tx.rechnungEreignis.create({
        data: {
          rechnungId: id,
          aktion: "ABWEICHUNG_BESTAETIGT",
          notiz: `Restrechnung weicht vom regulären 70-%-Betrag ab (regulär ${formatCents(abweichung.regulaerCent)}, erfasst ${formatCents(abweichung.betragCent)}).`,
        },
      });
    }
  });

  revalidateRechnung(id, bestehend.veranstaltungId, bestehend.buchungId);
  redirect(`/rechnungen/${id}`);
}

export async function festschreibenRechnung(formData: FormData): Promise<void> {
  const id = read(formData, "id");
  const bestehend = await prisma.rechnung.findUnique({ where: { id } });
  if (!bestehend || bestehend.status !== "ENTWURF") redirect(sichereZurueck(read(formData, "zurueck")));

  await prisma.$transaction(async (tx) => {
    await tx.rechnung.update({ where: { id }, data: { status: "FESTGESCHRIEBEN" } });
    await tx.rechnungEreignis.create({
      data: { rechnungId: id, aktion: "FESTGESCHRIEBEN", notiz: "Rechnung festgeschrieben." },
    });
  });

  revalidateRechnung(id, bestehend.veranstaltungId, bestehend.buchungId);
  redirect(sichereZurueck(read(formData, "zurueck")));
}

export async function markiereRechnungVersendet(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const values = { versandAm: read(formData, "versandAm") };
  const bestehend = await prisma.rechnung.findUnique({ where: { id } });
  if (!bestehend) return { errors: { versandAm: "Diese Rechnung existiert nicht mehr." }, values };
  if (bestehend.richtung !== "AUSGANG") {
    return { errors: { versandAm: "Nur Ausgangsrechnungen werden versendet." }, values };
  }
  if (!values.versandAm.trim()) {
    return { errors: { versandAm: "Bitte das tatsächliche Versanddatum angeben." }, values };
  }
  const versand = parseDateInput(values.versandAm);
  if (!versand) return { errors: { versandAm: "Bitte ein gültiges Versanddatum wählen." }, values };
  if (istZukunftsDatum(versand)) {
    return { errors: { versandAm: "Das Versanddatum darf nicht in der Zukunft liegen." }, values };
  }

  await prisma.$transaction(async (tx) => {
    await tx.rechnung.update({ where: { id }, data: { versandAm: versand } });
    await tx.rechnungEreignis.create({
      data: { rechnungId: id, aktion: "VERSENDET", notiz: "Versand dokumentiert." },
    });
  });

  revalidateRechnung(id, bestehend.veranstaltungId, bestehend.buchungId);
  redirect(`/rechnungen/${id}`);
}

export async function deleteRechnung(formData: FormData): Promise<void> {
  const id = read(formData, "id");
  const bestehend = await prisma.rechnung.findUnique({
    where: { id },
    include: { dokumente: { select: { id: true, speicherPfad: true } } },
  });
  if (!bestehend) redirect(STANDARD_ZURUECK);
  // Nur unverbindliche Entwuerfe duerfen geloescht werden; festgeschriebene Rechnungen bleiben erhalten.
  if (bestehend.status !== "ENTWURF") {
    redirect(`/rechnungen/${id}?fehler=geschuetzt`);
  }

  await prisma.$transaction(async (tx) => {
    await tx.rechnungDokument.deleteMany({ where: { rechnungId: id } });
    await tx.rechnung.delete({ where: { id } });
  });
  for (const dokument of bestehend.dokumente) {
    if (dokument.speicherPfad) await loeschePdf(dokument.speicherPfad);
  }

  revalidateRechnung(id, bestehend.veranstaltungId, bestehend.buchungId);
  redirect(STANDARD_ZURUECK);
}

export async function createZahlung(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = {
    rechnungId: read(formData, "rechnungId"),
    betrag: read(formData, "betrag"),
    zahlungsdatum: read(formData, "zahlungsdatum"),
    referenz: read(formData, "referenz"),
    notiz: read(formData, "notiz"),
  };
  const errors = validateZahlung(values);
  if (hasErrors(errors)) return { errors, values };

  const rechnung = await prisma.rechnung.findUnique({ where: { id: values.rechnungId } });
  if (!rechnung) return { errors: { rechnungId: "Diese Rechnung existiert nicht mehr." }, values };
  if (rechnung.art === "ANZAHLUNG") {
    return {
      errors: {
        rechnungId:
          "Zahlungen auf Anzahlungsrechnungen werden über den Zahlungseingang der Veranstaltung erfasst.",
      },
      values,
    };
  }
  if (!verbraucheToken(read(formData, "formToken"))) {
    return { errors: { betrag: "Diese Zahlung wurde bereits erfasst." }, values };
  }

  await prisma.$transaction(async (tx) => {
    const zahlung = await tx.zahlung.create({
      data: {
        rechnungId: values.rechnungId,
        betragCent: betragCent(values.betrag) as number,
        zahlungsdatum: parseDateInput(values.zahlungsdatum) as Date,
        referenz: values.referenz || null,
        notiz: values.notiz || null,
      },
    });
    await tx.zahlungEreignis.create({
      data: {
        zahlungId: zahlung.id,
        rechnungId: values.rechnungId,
        aktion: "ERFASST",
        betragNachherCent: zahlung.betragCent,
        notiz: values.notiz || null,
      },
    });
  });

  revalidateRechnung(rechnung.id, rechnung.veranstaltungId, rechnung.buchungId);
  redirect(`/rechnungen/${rechnung.id}`);
}

export async function korrigiereZahlung(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const values = {
    rechnungId: read(formData, "rechnungId"),
    betrag: read(formData, "betrag"),
    zahlungsdatum: read(formData, "zahlungsdatum"),
    referenz: read(formData, "referenz"),
    notiz: read(formData, "notiz"),
  };
  const bestehend = await prisma.zahlung.findUnique({ where: { id }, include: { rechnung: true } });
  if (!bestehend) return { errors: { betrag: "Diese Zahlung existiert nicht mehr." }, values };

  const errors = validateZahlung({ ...values, rechnungId: bestehend.rechnungId });
  if (hasErrors(errors)) return { errors, values };

  await prisma.$transaction(async (tx) => {
    await tx.zahlung.update({
      where: { id },
      data: {
        betragCent: betragCent(values.betrag) as number,
        zahlungsdatum: parseDateInput(values.zahlungsdatum) as Date,
        referenz: values.referenz || null,
        notiz: values.notiz || null,
      },
    });
    await tx.zahlungEreignis.create({
      data: {
        zahlungId: id,
        rechnungId: bestehend.rechnungId,
        aktion: "KORRIGIERT",
        betragVorherCent: bestehend.betragCent,
        betragNachherCent: betragCent(values.betrag),
        notiz: values.notiz || null,
      },
    });
  });

  revalidateRechnung(bestehend.rechnungId, bestehend.rechnung.veranstaltungId, bestehend.rechnung.buchungId);
  redirect(`/rechnungen/${bestehend.rechnungId}`);
}

export async function deleteZahlung(formData: FormData): Promise<void> {
  const id = read(formData, "id");
  const bestehend = await prisma.zahlung.findUnique({ where: { id }, include: { rechnung: true } });
  if (!bestehend) redirect(STANDARD_ZURUECK);

  await prisma.$transaction(async (tx) => {
    await tx.zahlung.delete({ where: { id } });
    await tx.zahlungEreignis.create({
      data: {
        zahlungId: id,
        rechnungId: bestehend.rechnungId,
        aktion: "GELOESCHT",
        betragVorherCent: bestehend.betragCent,
        betragNachherCent: null,
      },
    });
  });

  revalidateRechnung(bestehend.rechnungId, bestehend.rechnung.veranstaltungId, bestehend.rechnung.buchungId);
  redirect(`/rechnungen/${bestehend.rechnungId}`);
}

export async function ordneAnzahlungZu(_prev: FormState, formData: FormData): Promise<FormState> {
  const anzahlungId = read(formData, "anzahlungId");
  const rechnungId = read(formData, "rechnungId");
  const values = { anzahlungId, rechnungId };

  const [anzahlung, rechnung] = await Promise.all([
    prisma.anzahlung.findUnique({ where: { id: anzahlungId } }),
    prisma.rechnung.findUnique({ where: { id: rechnungId } }),
  ]);
  if (!anzahlung) return { errors: { anzahlungId: "Diese Anzahlung existiert nicht mehr." }, values };
  if (!rechnung) return { errors: { rechnungId: "Diese Rechnung existiert nicht mehr." }, values };
  if (rechnung.art !== "ANZAHLUNG" || rechnung.richtung !== "AUSGANG") {
    return { errors: { rechnungId: "Anzahlungen dürfen nur Anzahlungsrechnungen zugeordnet werden." }, values };
  }
  if (anzahlung.veranstaltungId !== rechnung.veranstaltungId) {
    return { errors: { rechnungId: "Die Anzahlung gehört zu einer anderen Veranstaltung." }, values };
  }

  await prisma.$transaction(async (tx) => {
    await tx.anzahlung.update({ where: { id: anzahlungId }, data: { rechnungId } });
    await tx.rechnungEreignis.create({
      data: {
        rechnungId,
        aktion: "ANZAHLUNG_ZUGEORDNET",
        notiz: `Anzahlung ${anzahlungId} zugeordnet.`,
      },
    });
  });

  revalidateRechnung(rechnungId, rechnung.veranstaltungId, rechnung.buchungId);
  redirect(`/rechnungen/${rechnungId}`);
}

export async function hebeAnzahlungZuordnungAuf(formData: FormData): Promise<void> {
  const anzahlungId = read(formData, "anzahlungId");
  const bestehend = await prisma.anzahlung.findUnique({ where: { id: anzahlungId } });
  if (!bestehend) redirect(STANDARD_ZURUECK);
  const rechnungId = bestehend.rechnungId;

  await prisma.$transaction(async (tx) => {
    await tx.anzahlung.update({ where: { id: anzahlungId }, data: { rechnungId: null } });
    if (rechnungId) {
      await tx.rechnungEreignis.create({
        data: {
          rechnungId,
          aktion: "ZUORDNUNG_AUFGEHOBEN",
          notiz: `Zuordnung der Anzahlung ${anzahlungId} aufgehoben.`,
        },
      });
    }
  });

  if (rechnungId) {
    const rechnung = await prisma.rechnung.findUnique({ where: { id: rechnungId } });
    revalidateRechnung(rechnungId, rechnung?.veranstaltungId, rechnung?.buchungId);
  }
  redirect(rechnungId ? `/rechnungen/${rechnungId}` : STANDARD_ZURUECK);
}

export async function uploadRechnungDokument(_prev: FormState, formData: FormData): Promise<FormState> {
  const rechnungId = read(formData, "rechnungId");
  const zurueck = sichereZurueck(read(formData, "zurueck"));
  const rechnung = await prisma.rechnung.findUnique({ where: { id: rechnungId }, select: { id: true } });
  if (!rechnung) return { errors: { datei: "Diese Rechnung existiert nicht mehr." }, values: {} };

  const datei = formData.get("datei");
  if (!(datei instanceof File) || datei.size === 0) {
    return { errors: { datei: "Bitte eine PDF-Datei auswählen." }, values: {} };
  }
  const bytes = new Uint8Array(await datei.arrayBuffer());
  const pruefung = pruefePdf({ name: datei.name, type: datei.type, size: datei.size, bytes });
  if (!pruefung.ok) return { errors: { datei: pruefung.fehler }, values: {} };

  let speicherPfad: string | null = null;
  try {
    speicherPfad = await speicherePdf(pruefung.bytes);
    await prisma.rechnungDokument.create({
      data: {
        rechnungId,
        dateiname: sichererAnzeigename(datei.name),
        mimeTyp: "application/pdf",
        groesseBytes: datei.size,
        speicherPfad,
        sha256: pruefung.sha256,
      },
    });
  } catch {
    if (speicherPfad) await loeschePdf(speicherPfad);
    return { errors: { datei: "Das Dokument konnte nicht gespeichert werden." }, values: {} };
  }

  revalidatePath(`/rechnungen/${rechnungId}`);
  redirect(zurueck);
}

export async function addExternerVerweisRechnung(_prev: FormState, formData: FormData): Promise<FormState> {
  const rechnungId = read(formData, "rechnungId");
  const zurueck = sichereZurueck(read(formData, "zurueck"));
  const bezeichnung = read(formData, "bezeichnung");
  const verweis = read(formData, "externerVerweis");
  const values = { bezeichnung, externerVerweis: verweis };

  if (!/^https?:\/\//i.test(verweis)) {
    return { errors: { externerVerweis: "Bitte eine gültige http(s)-Adresse angeben." }, values };
  }
  const rechnung = await prisma.rechnung.findUnique({ where: { id: rechnungId }, select: { id: true } });
  if (!rechnung) return { errors: { externerVerweis: "Diese Rechnung existiert nicht mehr." }, values };

  await prisma.rechnungDokument.create({
    data: {
      rechnungId,
      dateiname: bezeichnung || verweis,
      mimeTyp: "text/uri-list",
      groesseBytes: 0,
      externerVerweis: verweis,
    },
  });

  revalidatePath(`/rechnungen/${rechnungId}`);
  redirect(zurueck);
}

export async function deleteRechnungDokument(formData: FormData): Promise<void> {
  const id = read(formData, "id");
  const zurueck = sichereZurueck(read(formData, "zurueck"));
  const dokument = await prisma.rechnungDokument.findUnique({ where: { id } });
  if (!dokument) redirect(zurueck);

  await prisma.rechnungDokument.delete({ where: { id } });
  if (dokument.speicherPfad) await loeschePdf(dokument.speicherPfad);
  revalidatePath(`/rechnungen/${dokument.rechnungId}`);
  redirect(zurueck);
}


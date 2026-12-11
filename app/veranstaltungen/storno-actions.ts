"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { read, type Errors, type FormState } from "@/lib/forms";
import { parseEuroToCents } from "@/lib/money";
import { parseDateInput } from "@/lib/format";
import {
  hasErrors,
  validateAbsage,
  validateStornoBuchung,
  validateStornoPosition,
  validateWiederaufnahme,
} from "@/lib/validation";
import { AUFGABE_KATEGORIE_STORNO, STORNO_SCHRITTE } from "@/lib/options";
import { berechneAnzahlung, summeAnzahlungenCent } from "@/lib/anzahlung";

const STANDARD_ZURUECK = "/veranstaltungen";

function sichereZurueck(value: string): string {
  const ziel = value.trim();
  if (ziel.startsWith("/") && !ziel.startsWith("//")) return ziel;
  return STANDARD_ZURUECK;
}

function betragCent(wert: string): number | null {
  const cents = parseEuroToCents(wert);
  return cents === null || Number.isNaN(cents) ? null : cents;
}

function revalidateVeranstaltung(veranstaltungId: string) {
  revalidatePath(`/veranstaltungen/${veranstaltungId}`);
  revalidatePath("/veranstaltungen");
  revalidatePath("/aufgaben");
  revalidatePath("/");
}

/**
 * Dokumentiert eine Veranstaltungsabsage als Stornierungsvorgang: tatsächlicher Absagezeitpunkt,
 * Erfassungszeitpunkt, Absagegrund, Stornierungscheckliste und dienstleisterbezogene
 * Stornierungsbearbeitung. Der Veranstaltungsstatus wird auf ABGESAGT gesetzt. Es werden keine
 * Verträge, Rechnungen oder Zahlungen verändert.
 *
 * Der Vorgang kann auch nachträglich (auch in der Vergangenheit) für eine bereits als abgesagt
 * markierte Veranstaltung erfasst werden. Eine wiederholte Übermittlung erzeugt keinen zweiten
 * aktiven Vorgang.
 */
export async function absagen(_prev: FormState, formData: FormData): Promise<FormState> {
  const veranstaltungId = read(formData, "veranstaltungId");
  const abgesagtAmRoh = read(formData, "abgesagtAm");
  const grund = read(formData, "grund");
  const bestaetigung = read(formData, "bestaetigung");
  const zurueck = sichereZurueck(read(formData, "zurueck"));
  const values = { veranstaltungId, abgesagtAm: abgesagtAmRoh, grund, zurueck };

  const errors = validateAbsage({ abgesagtAm: abgesagtAmRoh, grund, bestaetigung });

  const veranstaltung = veranstaltungId
    ? await prisma.veranstaltung.findUnique({ where: { id: veranstaltungId }, select: { id: true } })
    : null;
  if (!veranstaltung) errors.veranstaltungId = "Die Veranstaltung existiert nicht mehr.";

  if (!hasErrors(errors) && veranstaltung) {
    const aktiv = await prisma.stornoVorgang.findFirst({
      where: { veranstaltungId, aufgehobenAm: null },
      select: { id: true },
    });
    if (aktiv) errors.veranstaltungId = "Für diese Veranstaltung ist bereits eine Absage dokumentiert.";
  }

  if (hasErrors(errors)) return { errors, values };

  const abgesagtAm = parseDateInput(abgesagtAmRoh)!;

  await prisma.$transaction(async (tx) => {
    const vorgang = await tx.stornoVorgang.create({
      data: { veranstaltungId, abgesagtAm, grund: grund.trim() },
    });

    await tx.aufgabe.createMany({
      data: STORNO_SCHRITTE.map((schritt) => ({
        bezeichnung: schritt.bezeichnung,
        beschreibung: schritt.beschreibung ?? null,
        kategorie: AUFGABE_KATEGORIE_STORNO,
        schrittKennung: schritt.kennung,
        stornoVorgangId: vorgang.id,
        veranstaltungId,
      })),
    });

    const buchungen = await tx.buchung.findMany({ where: { veranstaltungId }, select: { id: true } });
    if (buchungen.length > 0) {
      await tx.stornoBuchung.createMany({
        data: buchungen.map((buchung) => ({ vorgangId: vorgang.id, buchungId: buchung.id })),
      });
    }

    await tx.veranstaltung.update({ where: { id: veranstaltungId }, data: { veranstaltungsstatus: "ABGESAGT" } });
  });

  revalidateVeranstaltung(veranstaltungId);
  redirect(zurueck);
}

/**
 * Hebt eine laufende Absage ausdrücklich auf. Der Stornierungsvorgang bleibt vollständig erhalten
 * (aufgehobenAm), erledigte Checklistenpunkte und dokumentierte Stornierungen werden nicht
 * zurückgesetzt. Eine bestätigte Wiederaufnahme setzt weiterhin die erforderliche Anzahlung voraus.
 */
export async function wiederaufnehmen(_prev: FormState, formData: FormData): Promise<FormState> {
  const veranstaltungId = read(formData, "veranstaltungId");
  const zielstatus = read(formData, "zielstatus");
  const bestaetigung = read(formData, "bestaetigung");
  const zurueck = sichereZurueck(read(formData, "zurueck"));
  const values = { veranstaltungId, zielstatus, zurueck };

  const errors = validateWiederaufnahme({ zielstatus, bestaetigung });

  const veranstaltung = veranstaltungId
    ? await prisma.veranstaltung.findUnique({ where: { id: veranstaltungId }, select: { id: true, budgetCent: true } })
    : null;
  if (!veranstaltung) errors.veranstaltungId = "Die Veranstaltung existiert nicht mehr.";

  const vorgang = veranstaltungId
    ? await prisma.stornoVorgang.findFirst({ where: { veranstaltungId, aufgehobenAm: null } })
    : null;
  if (!hasErrors(errors) && veranstaltung && !vorgang) {
    errors.veranstaltungId = "Es ist keine laufende Absage dokumentiert.";
  }

  if (!hasErrors(errors) && zielstatus === "BESTAETIGT") {
    const anzahlungen = await prisma.anzahlung.findMany({
      where: { veranstaltungId },
      select: { betragCent: true },
    });
    const uebersicht = berechneAnzahlung(veranstaltung!.budgetCent, summeAnzahlungenCent(anzahlungen));
    if (!uebersicht.freigegeben) {
      errors.zielstatus = "Eine bestätigte Veranstaltung setzt die erforderliche Anzahlung voraus.";
    }
  }

  if (hasErrors(errors)) return { errors, values };

  await prisma.$transaction(async (tx) => {
    await tx.stornoVorgang.update({ where: { id: vorgang!.id }, data: { aufgehobenAm: new Date() } });
    await tx.veranstaltung.update({ where: { id: veranstaltungId }, data: { veranstaltungsstatus: zielstatus } });
  });

  revalidateVeranstaltung(veranstaltungId);
  redirect(zurueck);
}

/** Aktualisiert den dienstleisterbezogenen Stornierungsbearbeitungsstand einer Buchung. */
export async function aktualisiereStornoBuchung(
  id: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const status = read(formData, "status");
  const kontaktAmRoh = read(formData, "kontaktAm");
  const geklaertAmRoh = read(formData, "geklaertAm");
  const vertragId = read(formData, "vertragId");
  const notiz = read(formData, "notiz");
  const zurueck = sichereZurueck(read(formData, "zurueck"));
  const values = { status, kontaktAm: kontaktAmRoh, geklaertAm: geklaertAmRoh, vertragId, notiz, zurueck };

  const errors = validateStornoBuchung({ status, kontaktAm: kontaktAmRoh, geklaertAm: geklaertAmRoh });

  const bestehend = await prisma.stornoBuchung.findUnique({
    where: { id },
    select: { id: true, buchungId: true, buchung: { select: { veranstaltungId: true } } },
  });
  if (!bestehend) errors.status = "Dieser Stornierungsschritt existiert nicht mehr.";

  if (!hasErrors(errors) && bestehend && vertragId) {
    const vertrag = await prisma.vertrag.findUnique({ where: { id: vertragId }, select: { buchungId: true } });
    if (!vertrag || vertrag.buchungId !== bestehend.buchungId) {
      errors.vertragId = "Der gewählte Vertrag gehört nicht zu dieser Buchung.";
    }
  }

  if (hasErrors(errors)) return { errors, values };

  const geklaertAm = parseDateInput(geklaertAmRoh) ?? (status === "STORNIERUNG_GEPRUEFT" ? new Date() : null);

  await prisma.stornoBuchung.update({
    where: { id },
    data: {
      bearbeitungsstatus: status,
      kontaktAm: parseDateInput(kontaktAmRoh),
      geklaertAm,
      vertragId: vertragId || null,
      notiz: notiz || null,
    },
  });

  revalidateVeranstaltung(bestehend!.buchung.veranstaltungId);
  redirect(zurueck);
}

/** Erfasst eine Storno-Position (mögliche/vereinbarte Stornokosten oder Kundenrückzahlung). */
export async function createStornoPosition(_prev: FormState, formData: FormData): Promise<FormState> {
  const vorgangId = read(formData, "vorgangId");
  const veranstaltungId = read(formData, "veranstaltungId");
  const buchungId = read(formData, "buchungId");
  const vertragId = read(formData, "vertragId");
  const rechnungId = read(formData, "rechnungId");
  const richtung = read(formData, "richtung");
  const status = read(formData, "status") || "UNGEPRUEFT";
  const betragRoh = read(formData, "betrag");
  const beschreibung = read(formData, "beschreibung");
  const zurueck = sichereZurueck(read(formData, "zurueck"));
  const values = { richtung, status, betrag: betragRoh, beschreibung, zurueck };

  const errors = validateStornoPosition({ richtung, status, betrag: betragRoh, beschreibung });

  const vorgang = vorgangId
    ? await prisma.stornoVorgang.findUnique({ where: { id: vorgangId }, select: { id: true, veranstaltungId: true } })
    : null;
  if (!vorgang || vorgang.veranstaltungId !== veranstaltungId) {
    errors.richtung = "Der Stornierungsvorgang existiert nicht mehr.";
  }

  if (!hasErrors(errors) && vorgang && buchungId) {
    const buchung = await prisma.buchung.findUnique({ where: { id: buchungId }, select: { veranstaltungId: true } });
    if (!buchung || buchung.veranstaltungId !== veranstaltungId) {
      errors.richtung = "Die gewählte Buchung gehört nicht zu dieser Veranstaltung.";
    }
  }
  if (!hasErrors(errors) && vorgang && rechnungId) {
    const rechnung = await prisma.rechnung.findUnique({ where: { id: rechnungId }, select: { veranstaltungId: true } });
    if (!rechnung || rechnung.veranstaltungId !== veranstaltungId) {
      errors.richtung = "Die gewählte Rechnung gehört nicht zu dieser Veranstaltung.";
    }
  }

  if (hasErrors(errors)) return { errors, values };

  const cents = betragCent(betragRoh) ?? 0;

  await prisma.$transaction(async (tx) => {
    const position = await tx.stornoPosition.create({
      data: {
        vorgangId: vorgang!.id,
        veranstaltungId,
        buchungId: buchungId || null,
        vertragId: vertragId || null,
        rechnungId: rechnungId || null,
        richtung,
        status,
        betragCent: cents,
        beschreibung: beschreibung || null,
      },
    });
    await tx.stornoPositionEreignis.create({
      data: { positionId: position.id, aktion: "ERFASST", betragNachherCent: cents, notiz: beschreibung || null },
    });
  });

  revalidateVeranstaltung(veranstaltungId);
  redirect(zurueck);
}

/** Korrigiert eine Storno-Position. Der Vorgang bleibt nachvollziehbar (Ereignis-Historie). */
export async function updateStornoPosition(
  id: string,
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const richtung = read(formData, "richtung");
  const status = read(formData, "status") || "UNGEPRUEFT";
  const betragRoh = read(formData, "betrag");
  const beschreibung = read(formData, "beschreibung");
  const zurueck = sichereZurueck(read(formData, "zurueck"));
  const values = { richtung, status, betrag: betragRoh, beschreibung, zurueck };

  const errors = validateStornoPosition({ richtung, status, betrag: betragRoh, beschreibung });

  const bestehend = await prisma.stornoPosition.findUnique({
    where: { id },
    select: { id: true, betragCent: true, veranstaltungId: true },
  });
  if (!bestehend) errors.richtung = "Diese Storno-Position existiert nicht mehr.";

  if (hasErrors(errors)) return { errors, values };

  const cents = betragCent(betragRoh) ?? 0;

  await prisma.$transaction(async (tx) => {
    await tx.stornoPosition.update({
      where: { id },
      data: { richtung, status, betragCent: cents, beschreibung: beschreibung || null },
    });
    await tx.stornoPositionEreignis.create({
      data: {
        positionId: id,
        aktion: "KORRIGIERT",
        betragVorherCent: bestehend!.betragCent,
        betragNachherCent: cents,
        notiz: beschreibung || null,
      },
    });
  });

  revalidateVeranstaltung(bestehend!.veranstaltungId);
  redirect(zurueck);
}

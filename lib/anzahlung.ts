import { prisma } from "./prisma";
import { istZukunftsDatum } from "./format";

/**
 * Fachlogik zur Kundenanzahlung (BR01).
 *
 * Auftragswert = Veranstaltungsbudget (dokumentierte Annahme, siehe docs/decisions.md).
 * Die erforderliche Anzahlung betraegt 30 % des Auftragswerts und wird auf Cent gerundet.
 * Erfasst werden ausschliesslich tatsaechliche Zahlungseingaenge (kein Rechnungsdokument;
 * Rechnungen folgen mit F-009).
 */

export const ANZAHLUNG_PROZENT = 0.3;

export type AnzahlungStatus = "OFFEN" | "ANGEZAHLT" | "BEZAHLT";

export type AnzahlungEingang = { betragCent: number; eingangAm?: Date | string | null };

export type AnzahlungsUebersicht = {
  auftragswertCent: number | null;
  erforderlicheCent: number | null;
  eingegangenCent: number;
  fehlendCent: number | null;
  ueberzahlungCent: number;
  status: AnzahlungStatus;
  freigegeben: boolean;
  sperrgrund: string | null;
};

/**
 * Erforderliche Anzahlung (30 % des Auftragswerts) in Cent.
 * null, wenn kein gueltiger (positiver) Auftragswert hinterlegt ist – dann darf keine
 * verbindliche Buchung erfolgen.
 */
export function erforderlicheAnzahlungCent(auftragswertCent: number | null | undefined): number | null {
  if (auftragswertCent === null || auftragswertCent === undefined) return null;
  if (!Number.isFinite(auftragswertCent) || auftragswertCent <= 0) return null;
  return Math.round(auftragswertCent * ANZAHLUNG_PROZENT);
}

/**
 * Summe der tatsaechlich eingegangenen Teilzahlungen in Cent.
 * Zahlungen mit einem Datum in der Zukunft werden noch nicht angerechnet, solange der
 * Eingangstag nicht erreicht ist (bestehende Datensaetze bleiben unveraendert erhalten).
 */
export function summeAnzahlungenCent(anzahlungen: AnzahlungEingang[], heute: Date = new Date()): number {
  return anzahlungen.reduce((summe, anzahlung) => {
    if (istZukunftsDatum(anzahlung.eingangAm, heute)) return summe;
    return summe + anzahlung.betragCent;
  }, 0);
}

/**
 * Leitet aus Auftragswert und eingegangener Summe die Anzahlungsuebersicht ab.
 * Der Status ist bewusst abgeleitet und nicht frei editierbar.
 */
export function berechneAnzahlung(
  auftragswertCent: number | null | undefined,
  eingegangenCent: number,
): AnzahlungsUebersicht {
  const erforderlicheCent = erforderlicheAnzahlungCent(auftragswertCent);
  const eingegangen = Math.max(0, eingegangenCent);

  let status: AnzahlungStatus;
  if (eingegangen <= 0) {
    status = "OFFEN";
  } else if (erforderlicheCent !== null && eingegangen >= erforderlicheCent) {
    status = "BEZAHLT";
  } else {
    status = "ANGEZAHLT";
  }

  const freigegeben = erforderlicheCent !== null && eingegangen >= erforderlicheCent;
  const fehlendCent = erforderlicheCent === null ? null : Math.max(0, erforderlicheCent - eingegangen);
  // Ueberzahlung: erfasste Zahlungen ueber dem Auftragswert. Rein informativ; das
  // Veranstaltungsbudget wird dadurch nicht veraendert.
  const ueberzahlungCent =
    auftragswertCent !== null && auftragswertCent !== undefined && auftragswertCent > 0
      ? Math.max(0, eingegangen - auftragswertCent)
      : 0;

  let sperrgrund: string | null = null;
  if (!freigegeben) {
    sperrgrund =
      erforderlicheCent === null
        ? "Es ist kein gültiges Budget hinterlegt."
        : "Die erforderliche Anzahlung ist noch nicht vollständig eingegangen.";
  }

  return {
    auftragswertCent: auftragswertCent ?? null,
    erforderlicheCent,
    eingegangenCent: eingegangen,
    fehlendCent,
    ueberzahlungCent,
    status,
    freigegeben,
    sperrgrund,
  };
}

/** Laedt die Anzahlungsuebersicht samt erfassten Zahlungseingaengen aus der Datenbank. */
export async function ladeAnzahlungsuebersicht(veranstaltungId: string): Promise<
  AnzahlungsUebersicht & { anzahlungen: AnzahlungEingang[] }
> {
  const [veranstaltung, anzahlungen] = await Promise.all([
    prisma.veranstaltung.findUnique({ where: { id: veranstaltungId }, select: { budgetCent: true } }),
    prisma.anzahlung.findMany({
      where: { veranstaltungId },
      orderBy: [{ eingangAm: "asc" }, { erstelltAm: "asc" }],
      select: { betragCent: true, eingangAm: true },
    }),
  ]);

  const uebersicht = berechneAnzahlung(
    veranstaltung?.budgetCent ?? null,
    summeAnzahlungenCent(anzahlungen),
  );
  return { ...uebersicht, anzahlungen };
}

/**
 * Setzt den abgeleiteten Anzahlungsstatus der Veranstaltung neu.
 * Wird nach jeder Aenderung an Zahlungen oder Budget aufgerufen.
 */
export async function syncAnzahlungsstatus(veranstaltungId: string): Promise<AnzahlungsUebersicht> {
  const uebersicht = await ladeAnzahlungsuebersicht(veranstaltungId);
  await prisma.veranstaltung.update({
    where: { id: veranstaltungId },
    data: { anzahlungsstatus: uebersicht.status },
  });
  return uebersicht;
}

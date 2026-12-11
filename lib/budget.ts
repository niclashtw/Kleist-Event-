import { prisma } from "./prisma";
import type { Prisma } from "./generated/prisma/client";
import {
  effektiveBuchungskostenCent,
  summeUnverbindlicheNachtraegeCent,
  type NachtragKosten,
} from "./nachtraege";

/**
 * Fachlogik zur Budgetueberwachung (BR03).
 *
 * Auftragswert = Veranstaltungsbudget (dokumentierte Annahme, siehe docs/decisions.md).
 * Massgeblich fuer Warnung und Freigabe sind ausschliesslich die verbindlich bestaetigten
 * Buchungskosten. Unverbindliche Anfragen werden getrennt als Prognose gefuehrt.
 * Durchgefuehrte und bezahlte Buchungen zaehlen weiter zu den verbindlichen Kosten, werden
 * aber nie zusaetzlich addiert (keine Doppelzaehlung).
 */

export const BUDGET_WARNSCHWELLE_PROZENT = 85;

// Unverbindliche Kosten: aus Vorlagen uebernommene Planungen (GEPLANT), Anfragen und Zusagen.
// GEPLANT zaehlt ausschliesslich als Prognose, nie als verbindlicher Kostenbestandteil.
export const UNVERBINDLICHE_KOSTEN_STATUS = ["GEPLANT", "ANGEFRAGT", "ZUGESAGT"] as const;
// Verbindliche Kosten: bestaetigt, durchgefuehrt, bezahlt.
export const VERBINDLICHE_KOSTEN_STATUS = ["BESTAETIGT", "DURCHGEFUEHRT", "BEZAHLT"] as const;
// Bereits bezahlte Dienstleisterkosten (manuell erfasster Status, keine Bank-/Rechnungspruefung).
export const BEZAHLTE_KOSTEN_STATUS = ["BEZAHLT"] as const;

export type BuchungKosten = {
  id: string;
  status: string;
  geplantCent: number | null;
  bestaetigtCent: number | null;
  // Verbindliche und unverbindliche Nachträge der Verträge dieser Buchung (F-008).
  // Fehlt das Feld, verhalten sich die Berechnungen wie bisher.
  nachtraege?: NachtragKosten[];
  // B-5 (FINAL-QA-01): true, wenn die Buchung in einem Stornierungsvorgang tatsächlich als
  // storniert geklärt wurde (STORNIERUNG_GEPRUEFT). Eine tatsächlich stornierte Vereinbarung
  // zählt nicht mehr als aktive Kosten; bei einer erneuten Vereinbarung entsteht keine
  // Doppelzählung. Der historische Datensatz bleibt unverändert erhalten.
  stornoGeklaert?: boolean;
};

export type BudgetStatus = "KEIN_BUDGET" | "GRUEN" | "WARNUNG" | "UEBERSCHRITTEN";

export type BudgetUebersicht = {
  budgetCent: number | null;
  /** Geplante Kosten aus unverbindlichen Anfragen (Prognose). */
  geplantCent: number;
  /** Verbindlich bestaetigte Kosten (inkl. durchgefuehrt/bezahlt). */
  verbindlichCent: number;
  /** Davon bereits bezahlt (Teilmenge von verbindlichCent). */
  bezahltCent: number;
  /** Voraussichtliche Gesamtkosten = geplantCent + verbindlichCent. */
  prognoseCent: number;
  /** Verbleibendes Budget auf Basis der verbindlichen Kosten. */
  verbleibendCent: number | null;
  /** Verbindliche Budgetauslastung in Prozent. */
  auslastungProzent: number | null;
  /** Voraussichtliche Auslastung in Prozent (informativ). */
  prognoseAuslastungProzent: number | null;
  /** Verbindliche Budgetueberschreitung (max(0, verbindlich - budget)). */
  ueberschreitungCent: number;
  /** Prognostizierte Budgetueberschreitung (informativ, max(0, prognose - budget)). */
  prognoseUeberschreitungCent: number;
  warnung: boolean;
  freigabeErforderlich: boolean;
  status: BudgetStatus;
};

function istStatusIn(status: string, liste: readonly string[]): boolean {
  return liste.includes(status);
}

function summe(buchungen: BuchungKosten[], feld: (buchung: BuchungKosten) => number | null): number {
  return buchungen.reduce((gesamt, buchung) => {
    const wert = feld(buchung);
    // null, NaN und unendliche Werte werden ignoriert, damit keine fehlerhaften Summen entstehen.
    return Number.isFinite(wert) ? gesamt + (wert as number) : gesamt;
  }, 0);
}

/** Ein Budget ist nur gueltig, wenn es vorhanden, endlich und groesser als 0 ist. */
export function istGueltigesBudget(budgetCent: number | null | undefined): budgetCent is number {
  return typeof budgetCent === "number" && Number.isFinite(budgetCent) && budgetCent > 0;
}

/**
 * Wandelt eine Buchung mit ihren Vertraegen/Nachtraegen in die Kostenstruktur der Budgetlogik um.
 * So verwenden alle Ansichten dieselbe effektive Kostenbasis (Grundwert + verbindliche Deltas).
 */
export function zuBuchungKosten(buchung: {
  id: string;
  status: string;
  geplantCent: number | null;
  bestaetigtCent: number | null;
  vertraege?: Array<{ nachtraege: NachtragKosten[] }>;
  stornoBuchungen?: Array<{ bearbeitungsstatus: string }>;
}): BuchungKosten {
  return {
    id: buchung.id,
    status: buchung.status,
    geplantCent: buchung.geplantCent,
    bestaetigtCent: buchung.bestaetigtCent,
    nachtraege: (buchung.vertraege ?? []).flatMap((vertrag) => vertrag.nachtraege),
    stornoGeklaert: (buchung.stornoBuchungen ?? []).some(
      (storno) => storno.bearbeitungsstatus === "STORNIERUNG_GEPRUEFT",
    ),
  };
}

/** Leitet aus Budget und Buchungen die vollstaendige Budgetuebersicht ab. */
export function berechneBudget(
  budgetCent: number | null | undefined,
  buchungen: BuchungKosten[],
): BudgetUebersicht {
  // Tatsächlich stornierte Buchungen (B-5) zählen nicht mehr als aktive Kosten.
  const aktive = buchungen.filter((buchung) => !buchung.stornoGeklaert);
  const geplantCent = summe(
    aktive.filter((buchung) => istStatusIn(buchung.status, UNVERBINDLICHE_KOSTEN_STATUS)),
    (buchung) => buchung.geplantCent,
  );
  const verbindlichCent = summe(
    aktive.filter((buchung) => istStatusIn(buchung.status, VERBINDLICHE_KOSTEN_STATUS)),
    (buchung) => effektiveBuchungskostenCent(buchung.bestaetigtCent, buchung.nachtraege),
  );
  const bezahltCent = summe(
    aktive.filter((buchung) => istStatusIn(buchung.status, BEZAHLTE_KOSTEN_STATUS)),
    (buchung) => buchung.bestaetigtCent,
  );
  // Unverbindliche Nachträge erscheinen ausschliesslich in der Prognose.
  const prognoseNachtraegeCent = summe(
    aktive.filter((buchung) => istStatusIn(buchung.status, VERBINDLICHE_KOSTEN_STATUS)),
    (buchung) => summeUnverbindlicheNachtraegeCent(buchung.nachtraege),
  );
  const prognoseCent = geplantCent + verbindlichCent + prognoseNachtraegeCent;

  const budget = budgetCent ?? null;

  let verbleibendCent: number | null = null;
  let auslastungProzent: number | null = null;
  let prognoseAuslastungProzent: number | null = null;
  let ueberschreitungCent = 0;
  let prognoseUeberschreitungCent = 0;
  let warnung = false;
  let freigabeErforderlich = false;

  if (istGueltigesBudget(budget)) {
    verbleibendCent = budget - verbindlichCent;
    auslastungProzent = (verbindlichCent / budget) * 100;
    prognoseAuslastungProzent = (prognoseCent / budget) * 100;
    ueberschreitungCent = Math.max(0, verbindlichCent - budget);
    prognoseUeberschreitungCent = Math.max(0, prognoseCent - budget);
    // Ganzzahlige Schwellenpruefung vermeidet Rundungsfehler (Warnung ab einschliesslich 85 %).
    warnung = verbindlichCent * 100 >= budget * BUDGET_WARNSCHWELLE_PROZENT;
    // Freigabe nur bei echter Ueberschreitung (strikt ueber 100 %); exakt 100 % bleibt frei.
    freigabeErforderlich = verbindlichCent > budget;
  }

  let status: BudgetStatus;
  if (!istGueltigesBudget(budget)) status = "KEIN_BUDGET";
  else if (freigabeErforderlich) status = "UEBERSCHRITTEN";
  else if (warnung) status = "WARNUNG";
  else status = "GRUEN";

  return {
    budgetCent: budget,
    geplantCent,
    verbindlichCent,
    bezahltCent,
    prognoseCent,
    verbleibendCent,
    auslastungProzent,
    prognoseAuslastungProzent,
    ueberschreitungCent,
    prognoseUeberschreitungCent,
    warnung,
    freigabeErforderlich,
    status,
  };
}

/**
 * Prueft, ob eine zusaetzliche verbindliche Buchung eine freigabepflichtige Ueberschreitung
 * ausloesen wuerde. Massgeblich sind die bereits verbindlichen Kosten (ohne die neue Buchung).
 */
export function freigabeErforderlichFuer(
  budgetCent: number | null | undefined,
  verbindlichCent: number,
  neuerBetragCent: number,
): boolean {
  return istGueltigesBudget(budgetCent) && verbindlichCent + neuerBetragCent > budgetCent;
}

/**
 * Die prognostizierte Ueberschreitung wird nur zusaetzlich angezeigt, wenn es offene
 * Anfragen gibt. Ohne offene Anfragen entspricht die Prognose den verbindlichen Kosten und
 * waere eine Dopplung der bereits angezeigten Ueberschreitung.
 */
export function zeigtPrognoseUeberschreitung(uebersicht: BudgetUebersicht): boolean {
  return uebersicht.prognoseUeberschreitungCent > 0 && uebersicht.geplantCent > 0;
}

const BUCHUNG_KOSTEN_SELECT = {
  id: true,
  status: true,
  geplantCent: true,
  bestaetigtCent: true,
  // Nachträge werden über die Verträge der Buchung geladen (F-008).
  vertraege: { select: { nachtraege: { select: { aenderungCent: true, status: true } } } },
  // B-5: tatsächlich stornierte Buchungen zählen nicht mehr als aktive Kosten.
  stornoBuchungen: { select: { bearbeitungsstatus: true } },
} as const;

/**
 * Laedt die Budgetuebersicht einer Veranstaltung. `ausserBuchungId` blendet eine Buchung aus,
 * damit Vorschauen und Freigabepruefungen die gerade bearbeitete Buchung nicht doppelt zaehlen.
 * `client` erlaubt die Berechnung innerhalb einer laufenden Transaktion (BR03).
 */
export async function ladeBudgetuebersicht(
  veranstaltungId: string,
  opts: { client?: Prisma.TransactionClient; ausserBuchungId?: string } = {},
): Promise<BudgetUebersicht> {
  const client = opts.client ?? prisma;
  // Sequenziell, damit die Abfragen auch innerhalb einer Transaktion zuverlaessig laufen.
  const veranstaltung = await client.veranstaltung.findUnique({
    where: { id: veranstaltungId },
    select: { budgetCent: true },
  });
  const buchungenRoh = await client.buchung.findMany({
    where: { veranstaltungId, ...(opts.ausserBuchungId ? { id: { not: opts.ausserBuchungId } } : {}) },
    select: BUCHUNG_KOSTEN_SELECT,
  });

  const buchungen: BuchungKosten[] = buchungenRoh.map((buchung) => ({
    id: buchung.id,
    status: buchung.status,
    geplantCent: buchung.geplantCent,
    bestaetigtCent: buchung.bestaetigtCent,
    nachtraege: buchung.vertraege.flatMap((vertrag) => vertrag.nachtraege),
    stornoGeklaert: buchung.stornoBuchungen.some(
      (storno) => storno.bearbeitungsstatus === "STORNIERUNG_GEPRUEFT",
    ),
  }));

  return berechneBudget(veranstaltung?.budgetCent ?? null, buchungen);
}

import { kalenderTageZwischen } from "./format";

/**
 * Fachlogik fuer die Dashboard-Kennzahlen.
 *
 * Massgeblich fuer die Zuordnung des Auftragsvolumens ist der Veranstaltungsstatus.
 * Der Angebotsstatus differenziert nur innerhalb der geplanten Veranstaltungen.
 *
 * - Gesichertes Auftragsvolumen: nur BESTAETIGT.
 * - Unverbindliches Potenzial: GEPLANT mit nicht abgelehntem Angebot.
 * - Abgeschlossenes Auftragsvolumen: DURCHGEFUEHRT (separat, kein "Umsatz").
 * - Abgesagt: aus allen aktiven Kennzahlen ausgeschlossen (Daten bleiben erhalten).
 *
 * Auftragswert = Veranstaltungsbudget (budgetCent), dokumentierte Annahme (docs/decisions.md).
 */

export const VERANSTALTUNGS_STATUS = {
  GEPLANT: "GEPLANT",
  BESTAETIGT: "BESTAETIGT",
  DURCHGEFUEHRT: "DURCHGEFUEHRT",
  ABGESAGT: "ABGESAGT",
} as const;

export const ANGEBOTS_STATUS = {
  OFFEN: "OFFEN",
  VERSENDET: "VERSENDET",
  ANGENOMMEN: "ANGENOMMEN",
  ABGELEHNT: "ABGELEHNT",
} as const;

export type DashboardVeranstaltung = {
  veranstaltungsstatus: string;
  angebotsstatus: string;
  budgetCent: number | null;
};

export function istGesicherteVeranstaltung(veranstaltung: { veranstaltungsstatus: string }): boolean {
  return veranstaltung.veranstaltungsstatus === VERANSTALTUNGS_STATUS.BESTAETIGT;
}

/** Geplant und nicht abgelehnt: offene, versendete oder angenommene Angebote. */
export function istPotenzielleVeranstaltung(veranstaltung: {
  veranstaltungsstatus: string;
  angebotsstatus: string;
}): boolean {
  return (
    veranstaltung.veranstaltungsstatus === VERANSTALTUNGS_STATUS.GEPLANT &&
    veranstaltung.angebotsstatus !== ANGEBOTS_STATUS.ABGELEHNT
  );
}

/**
 * Aktiv = bestaetigt oder geplant. Eine geplante Veranstaltung mit abgelehntem Angebot gilt
 * nicht als aktiv; sie bleibt aber vollstaendig in der Verwaltung und Historie erhalten und
 * wird wieder aktiv, sobald das Angebot erneut geoeffnet (also nicht mehr ABGELEHNT) ist.
 */
export function istAktiveVeranstaltung(veranstaltung: {
  veranstaltungsstatus: string;
  angebotsstatus: string;
}): boolean {
  if (veranstaltung.veranstaltungsstatus === VERANSTALTUNGS_STATUS.BESTAETIGT) return true;
  if (veranstaltung.veranstaltungsstatus === VERANSTALTUNGS_STATUS.GEPLANT) {
    return veranstaltung.angebotsstatus !== ANGEBOTS_STATUS.ABGELEHNT;
  }
  return false;
}

export function istAbgeschlosseneVeranstaltung(veranstaltung: { veranstaltungsstatus: string }): boolean {
  return veranstaltung.veranstaltungsstatus === VERANSTALTUNGS_STATUS.DURCHGEFUEHRT;
}

export function istAbgesagteVeranstaltung(veranstaltung: { veranstaltungsstatus: string }): boolean {
  return veranstaltung.veranstaltungsstatus === VERANSTALTUNGS_STATUS.ABGESAGT;
}

/**
 * Widerspruechliche Statuskombinationen (nicht automatisch aufloesen!). Beispiel:
 * verbindlich bestaetigte oder durchgefuehrte Veranstaltung mit abgelehntem Angebot.
 * Der Veranstaltungsstatus bleibt massgeblich; der Konflikt wird nur gemeldet.
 */
export function erkenneStatusKonflikte(veranstaltung: {
  veranstaltungsstatus: string;
  angebotsstatus: string;
}): string[] {
  const konflikte: string[] = [];
  const bestaetigtOderDurchgefuehrt =
    veranstaltung.veranstaltungsstatus === VERANSTALTUNGS_STATUS.BESTAETIGT ||
    veranstaltung.veranstaltungsstatus === VERANSTALTUNGS_STATUS.DURCHGEFUEHRT;
  if (bestaetigtOderDurchgefuehrt && veranstaltung.angebotsstatus === ANGEBOTS_STATUS.ABGELEHNT) {
    konflikte.push("BESTAETIGT_ODER_DURCHGEFUEHRT_MIT_ABGELEHNTEM_ANGEBOT");
  }
  return konflikte;
}

export type DashboardKennzahlen = {
  kundenAnzahl: number;
  aktiveVeranstaltungen: number;
  gesichertesAuftragsvolumenCent: number;
  gesicherteVeranstaltungen: number;
  unverbindlichesPotenzialCent: number;
  potenzialVeranstaltungen: number;
  abgeschlossenesAuftragsvolumenCent: number;
  abgeschlosseneVeranstaltungen: number;
  abgesagteVeranstaltungen: number;
  statusKonflikte: number;
};

function budgetCent(veranstaltung: { budgetCent: number | null }): number {
  const wert = veranstaltung.budgetCent;
  return typeof wert === "number" && Number.isFinite(wert) ? wert : 0;
}

/**
 * Berechnet alle Dashboard-Kennzahlen in einem Durchlauf. Jede Veranstaltung faellt in
 * genau eine Kategorie, sodass keine Doppelzaehlung entsteht.
 */
export function berechneDashboardKennzahlen(params: {
  kundenAnzahl: number;
  veranstaltungen: DashboardVeranstaltung[];
}): DashboardKennzahlen {
  let aktiveVeranstaltungen = 0;
  let gesichertesAuftragsvolumenCent = 0;
  let gesicherteVeranstaltungen = 0;
  let unverbindlichesPotenzialCent = 0;
  let potenzialVeranstaltungen = 0;
  let abgeschlossenesAuftragsvolumenCent = 0;
  let abgeschlosseneVeranstaltungen = 0;
  let abgesagteVeranstaltungen = 0;
  let statusKonflikte = 0;

  for (const veranstaltung of params.veranstaltungen) {
    if (erkenneStatusKonflikte(veranstaltung).length > 0) statusKonflikte += 1;

    if (istAbgesagteVeranstaltung(veranstaltung)) {
      abgesagteVeranstaltungen += 1;
      continue;
    }
    if (istAbgeschlosseneVeranstaltung(veranstaltung)) {
      abgeschlosseneVeranstaltungen += 1;
      abgeschlossenesAuftragsvolumenCent += budgetCent(veranstaltung);
      continue;
    }
    if (istAktiveVeranstaltung(veranstaltung)) aktiveVeranstaltungen += 1;
    if (istGesicherteVeranstaltung(veranstaltung)) {
      gesicherteVeranstaltungen += 1;
      gesichertesAuftragsvolumenCent += budgetCent(veranstaltung);
      continue;
    }
    if (istPotenzielleVeranstaltung(veranstaltung)) {
      potenzialVeranstaltungen += 1;
      unverbindlichesPotenzialCent += budgetCent(veranstaltung);
    }
  }

  return {
    kundenAnzahl: params.kundenAnzahl,
    aktiveVeranstaltungen,
    gesichertesAuftragsvolumenCent,
    gesicherteVeranstaltungen,
    unverbindlichesPotenzialCent,
    potenzialVeranstaltungen,
    abgeschlossenesAuftragsvolumenCent,
    abgeschlosseneVeranstaltungen,
    abgesagteVeranstaltungen,
    statusKonflikte,
  };
}

/**
 * Waehlt die "Naechsten Veranstaltungen": zukuenftiger Termin, nicht abgesagt,
 * nicht durchgefuehrt und kein abgelehntes Angebot. Sortiert nach Datum.
 */
export function waehleNaechsteVeranstaltungen<
  T extends { datum: Date | null; veranstaltungsstatus: string; angebotsstatus: string },
>(veranstaltungen: T[], heute: Date, anzahl = 5): T[] {
  return veranstaltungen
    .filter(
      (veranstaltung) =>
        veranstaltung.datum !== null &&
        !Number.isNaN(veranstaltung.datum.getTime()) &&
        kalenderTageZwischen(veranstaltung.datum, heute) >= 0,
    )
    .filter(
      (veranstaltung) =>
        veranstaltung.veranstaltungsstatus !== VERANSTALTUNGS_STATUS.ABGESAGT &&
        veranstaltung.veranstaltungsstatus !== VERANSTALTUNGS_STATUS.DURCHGEFUEHRT,
    )
    .filter((veranstaltung) => veranstaltung.angebotsstatus !== ANGEBOTS_STATUS.ABGELEHNT)
    .sort((a, b) => a.datum!.getTime() - b.datum!.getTime())
    .slice(0, anzahl);
}

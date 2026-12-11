import { prisma } from "./prisma";
import type { BadgeTone } from "./options";
import { kalenderTageZwischen, subtractDays } from "./format";

/**
 * Fachlogik zur Dienstleister-Buchungsfrist (BR04 / NA01).
 *
 * Der Vendor-Cutoff liegt exakt 21 Kalendertage vor dem Veranstaltungsdatum und wird
 * ausschliesslich daraus berechnet (keine manuelle Ueberschreibung). Warnungen werden
 * immer aus dem aktuellen Datum und der aktuellen Datenlage abgeleitet; es werden keine
 * mit der Zeit veraltenden Statuswerte gespeichert.
 *
 * Der Cutoff sperrt keine Buchungen: verbindliche Buchungen bleiben auch nach Fristablauf
 * moeglich. Er ist eine Frist zur Ueberwachung und Entscheidungsunterstuetzung.
 */

export const VENDOR_CUTOFF_TAGE = 21;

/**
 * Vorwarnfrist: Ab so vielen verbleibenden Kalendertagen bis zum Cutoff wird gewarnt.
 *
 * ACHTUNG: Diese Zahl ist eine Projektentscheidung. Die SPEC.md laesst die Frage
 * "Wann genau vor dem Vendor-Cutoff soll gewarnt werden?" ausdruecklich offen; es handelt
 * sich daher NICHT um eine ausdruecklich erhobene Kundenanforderung. Siehe docs/decisions.md.
 */
export const VORWARNFRIST_TAGE = 7;

/** Veranstaltungsstatus, fuer die keine aktive Fristwarnung erscheint. */
export const INAKTIVE_VERANSTALTUNGSSTATUS = ["ABGESAGT", "DURCHGEFUEHRT"] as const;

// Unverbindlich sind auch aus einer Vorlage uebernommene, noch nicht angefragte Planungen
// (GEPLANT). Sie zaehlen bei der Fristueberwachung als offen (BR04/NA01).
export const UNVERBINDLICH = ["GEPLANT", "ANGEFRAGT", "ZUGESAGT"] as const;
export const VERBINDLICH = ["BESTAETIGT", "DURCHGEFUEHRT", "BEZAHLT"] as const;

export type CutoffStatus =
  | "KEINE_ERFASST"
  | "KEIN_DATUM"
  | "INAKTIV"
  | "KEINE_OFFENEN"
  | "OK"
  | "VORWARNUNG"
  | "HEUTE"
  | "UEBERSCHRITTEN"
  | "RISIKO_AKZEPTIERT";

export function istUnverbindlich(status: string): boolean {
  return (UNVERBINDLICH as readonly string[]).includes(status);
}

export function istVerbindlich(status: string): boolean {
  return (VERBINDLICH as readonly string[]).includes(status);
}

export type BuchungKurz = {
  id: string;
  status: string;
  leistung: string;
  geaendertAm: Date;
  dienstleister: { firma: string };
};

export type AkzeptanzKurz = {
  id: string;
  buchungId: string;
  begruendung: string;
  zeitpunkt: Date;
  cutoffAm: Date | null;
  zurueckgenommenAm: Date | null;
};

export type OffeneBuchung = {
  id: string;
  leistung: string;
  dienstleister: string;
  status: string;
  /** Aktive, gueltige Risikoakzeptanz (falls vorhanden). */
  aktiveAkzeptanz: { id: string; begruendung: string; zeitpunkt: Date } | null;
  /** Fruehere, nicht mehr gueltige (abgelaufene) Risikoakzeptanz. */
  abgelaufeneAkzeptanz: { id: string; begruendung: string; zeitpunkt: Date } | null;
};

export type VendorCutoffUebersicht = {
  hatDatum: boolean;
  cutoff: Date | null;
  /** Verbleibende Kalendertage bis zum Cutoff (negativ = ueberschritten). */
  verbleibendeTage: number | null;
  ueberschritten: boolean;
  anzahlErfasst: number;
  anzahlVerbindlich: number;
  anzahlOffen: number;
  anzahlOffenOhneAkzeptanz: number;
  anzahlAkzeptiert: number;
  offene: OffeneBuchung[];
  status: CutoffStatus;
  /** Aktiver Handlungsbedarf (offene Buchung ohne gueltige Akzeptanz). */
  warnungAktiv: boolean;
  inaktiv: boolean;
};

/** Berechnet den Vendor-Cutoff: exakt 21 Kalendertage vor dem Veranstaltungsdatum. */
export function berechneVendorCutoff(datum: Date | null | undefined): Date | null {
  if (!datum || Number.isNaN(datum.getTime())) return null;
  return subtractDays(datum, VENDOR_CUTOFF_TAGE);
}

/**
 * Eine Risikoakzeptanz ist gueltig, wenn sie nicht zurueckgenommen wurde, sich der Cutoff
 * (also das Veranstaltungsdatum) seither nicht geaendert hat und die Buchung seit der
 * Entscheidung nicht mehr geaendert wurde.
 */
export function istRisikoakzeptanzGueltig(
  akzeptanz: AkzeptanzKurz,
  buchung: { geaendertAm: Date },
  aktuellerCutoff: Date | null,
): boolean {
  if (akzeptanz.zurueckgenommenAm) return false;
  if (!aktuellerCutoff) return false;
  if (!akzeptanz.cutoffAm) return false;
  if (akzeptanz.cutoffAm.getTime() !== aktuellerCutoff.getTime()) return false;
  if (buchung.geaendertAm.getTime() > akzeptanz.zeitpunkt.getTime()) return false;
  return true;
}

function akzeptanzenFuer(buchungId: string, akzeptanzen: AkzeptanzKurz[]): AkzeptanzKurz[] {
  return akzeptanzen
    .filter((akzeptanz) => akzeptanz.buchungId === buchungId)
    .sort((a, b) => b.zeitpunkt.getTime() - a.zeitpunkt.getTime());
}

/**
 * Beste (jeweils neueste) Akzeptanz je Buchung: entweder gueltig (aktiv) oder abgelaufen.
 * Fruehere Entscheidungen bleiben in der Datenbank als Historie erhalten; eine neuere
 * Entscheidung ersetzt nur die Gueltigkeit der vorherigen.
 */
export function bewerteRisikoakzeptanz(
  buchung: { id: string; geaendertAm: Date },
  akzeptanzen: AkzeptanzKurz[],
  aktuellerCutoff: Date | null,
): { aktiveAkzeptanz: AkzeptanzKurz | null; abgelaufeneAkzeptanz: AkzeptanzKurz | null } {
  const nichtZurueckgenommen = akzeptanzenFuer(buchung.id, akzeptanzen).filter(
    (akzeptanz) => !akzeptanz.zurueckgenommenAm,
  );
  const neueste = nichtZurueckgenommen[0] ?? null;
  if (!neueste) return { aktiveAkzeptanz: null, abgelaufeneAkzeptanz: null };
  if (istRisikoakzeptanzGueltig(neueste, buchung, aktuellerCutoff)) {
    return { aktiveAkzeptanz: neueste, abgelaufeneAkzeptanz: null };
  }
  return { aktiveAkzeptanz: null, abgelaufeneAkzeptanz: neueste };
}

function istVergangen(datum: Date | null | undefined, heute: Date): boolean {
  if (!datum || Number.isNaN(datum.getTime())) return false;
  return kalenderTageZwischen(datum, heute) < 0;
}

export function berechneVendorCutoffUebersicht(params: {
  datum: Date | null | undefined;
  veranstaltungsstatus: string;
  buchungen: BuchungKurz[];
  akzeptanzen: AkzeptanzKurz[];
  heute?: Date;
}): VendorCutoffUebersicht {
  const heute = params.heute ?? new Date();
  const cutoff = berechneVendorCutoff(params.datum ?? null);
  const verbleibendeTage = cutoff ? kalenderTageZwischen(cutoff, heute) : null;

  const inaktiv =
    (INAKTIVE_VERANSTALTUNGSSTATUS as readonly string[]).includes(params.veranstaltungsstatus) ||
    istVergangen(params.datum ?? null, heute);

  const buchungen = params.buchungen;
  const offeneBuchungen = buchungen.filter((buchung) => istUnverbindlich(buchung.status));
  const anzahlVerbindlich = buchungen.filter((buchung) => istVerbindlich(buchung.status)).length;

  const offene: OffeneBuchung[] = offeneBuchungen.map((buchung) => {
    const { aktiveAkzeptanz, abgelaufeneAkzeptanz } = bewerteRisikoakzeptanz(
      buchung,
      params.akzeptanzen,
      cutoff,
    );
    return {
      id: buchung.id,
      leistung: buchung.leistung,
      dienstleister: buchung.dienstleister.firma,
      status: buchung.status,
      aktiveAkzeptanz: aktiveAkzeptanz
        ? { id: aktiveAkzeptanz.id, begruendung: aktiveAkzeptanz.begruendung, zeitpunkt: aktiveAkzeptanz.zeitpunkt }
        : null,
      abgelaufeneAkzeptanz: abgelaufeneAkzeptanz
        ? { id: abgelaufeneAkzeptanz.id, begruendung: abgelaufeneAkzeptanz.begruendung, zeitpunkt: abgelaufeneAkzeptanz.zeitpunkt }
        : null,
    };
  });

  const anzahlOffen = offene.length;
  const anzahlOffenOhneAkzeptanz = offene.filter((buchung) => !buchung.aktiveAkzeptanz).length;
  const anzahlAkzeptiert = anzahlOffen - anzahlOffenOhneAkzeptanz;

  let status: CutoffStatus;
  if (buchungen.length === 0) status = "KEINE_ERFASST";
  else if (inaktiv) status = "INAKTIV";
  else if (anzahlOffen === 0) status = "KEINE_OFFENEN";
  else if (!cutoff) status = "KEIN_DATUM";
  else if (anzahlOffenOhneAkzeptanz === 0) status = "RISIKO_AKZEPTIERT";
  else if (verbleibendeTage !== null && verbleibendeTage < 0) status = "UEBERSCHRITTEN";
  else if (verbleibendeTage === 0) status = "HEUTE";
  else if (verbleibendeTage !== null && verbleibendeTage <= VORWARNFRIST_TAGE) status = "VORWARNUNG";
  else status = "OK";

  const warnungAktiv = !inaktiv && anzahlOffen > 0 && anzahlOffenOhneAkzeptanz > 0 && cutoff !== null;

  return {
    hatDatum: cutoff !== null,
    cutoff,
    verbleibendeTage,
    ueberschritten: verbleibendeTage !== null && verbleibendeTage < 0,
    anzahlErfasst: buchungen.length,
    anzahlVerbindlich,
    anzahlOffen,
    anzahlOffenOhneAkzeptanz,
    anzahlAkzeptiert,
    offene,
    status,
    warnungAktiv,
    inaktiv,
  };
}

export function cutoffStatusLabel(status: CutoffStatus): string {
  switch (status) {
    case "KEINE_ERFASST":
      return "Keine Dienstleister erfasst";
    case "KEIN_DATUM":
      return "Kein Veranstaltungsdatum";
    case "INAKTIV":
      return "Keine Fristüberwachung";
    case "KEINE_OFFENEN":
      return "Alle erfassten Buchungen verbindlich";
    case "OK":
      return "Buchungsfrist im Blick";
    case "VORWARNUNG":
      return "Buchungsfrist nähert sich";
    case "HEUTE":
      return "Buchungsfrist heute erreicht";
    case "UEBERSCHRITTEN":
      return "Buchungsfrist überschritten";
    case "RISIKO_AKZEPTIERT":
      return "Risiko bewusst akzeptiert";
  }
}

export function cutoffStatusTone(status: CutoffStatus): BadgeTone {
  switch (status) {
    case "KEINE_OFFENEN":
      return "success";
    case "OK":
      return "info";
    case "VORWARNUNG":
    case "RISIKO_AKZEPTIERT":
      return "warning";
    case "HEUTE":
    case "UEBERSCHRITTEN":
      return "danger";
    default:
      return "neutral";
  }
}

const BUCHUNG_SELECT = {
  id: true,
  status: true,
  leistung: true,
  geaendertAm: true,
  dienstleister: { select: { firma: true } },
} as const;

const AKZEPTANZ_SELECT = {
  id: true,
  buchungId: true,
  begruendung: true,
  zeitpunkt: true,
  cutoffAm: true,
  zurueckgenommenAm: true,
} as const;

/** Laedt die Cutoff-Uebersicht einer einzelnen Veranstaltung. */
export async function ladeVendorCutoffUebersicht(
  veranstaltungId: string,
  heute?: Date,
): Promise<VendorCutoffUebersicht | null> {
  const veranstaltung = await prisma.veranstaltung.findUnique({
    where: { id: veranstaltungId },
    select: {
      datum: true,
      veranstaltungsstatus: true,
      buchungen: { select: BUCHUNG_SELECT },
      risikoakzeptanzen: { select: AKZEPTANZ_SELECT },
    },
  });
  if (!veranstaltung) return null;

  return berechneVendorCutoffUebersicht({
    datum: veranstaltung.datum,
    veranstaltungsstatus: veranstaltung.veranstaltungsstatus,
    buchungen: veranstaltung.buchungen,
    akzeptanzen: veranstaltung.risikoakzeptanzen,
    heute,
  });
}

/** Laedt die Cutoff-Uebersicht fuer mehrere Veranstaltungen (fuer Liste und Dashboard). */
export async function ladeVendorCutoffUebersichten(
  ids: string[],
  heute?: Date,
): Promise<Map<string, VendorCutoffUebersicht>> {
  if (ids.length === 0) return new Map();
  const veranstaltungen = await prisma.veranstaltung.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      datum: true,
      veranstaltungsstatus: true,
      buchungen: { select: BUCHUNG_SELECT },
      risikoakzeptanzen: { select: AKZEPTANZ_SELECT },
    },
  });

  return new Map(
    veranstaltungen.map((veranstaltung) => [
      veranstaltung.id,
      berechneVendorCutoffUebersicht({
        datum: veranstaltung.datum,
        veranstaltungsstatus: veranstaltung.veranstaltungsstatus,
        buchungen: veranstaltung.buchungen,
        akzeptanzen: veranstaltung.risikoakzeptanzen,
        heute,
      }),
    ]),
  );
}

import { prisma } from "./prisma";
import { istZukunftsDatum, kalenderTageZwischen } from "./format";

/**
 * Fachlogik rund um Rechnungen (F-009).
 *
 * Grundsaetze:
 * - Geldbetraege sind ganzzahlige Cent-Betraege.
 * - Der Zahlungsstatus wird NICHT gespeichert, sondern aus den tatsaechlich zugeordneten
 *   Zahlungen abgeleitet. Eine erstellte/versendete Rechnung ist nicht automatisch bezahlt.
 * - Eine Anzahlungsrechnung wird ueber die bestehende Anzahlung beglichen (zentrale Quelle
 *   fuer BR01); alle uebrigen Rechnungen ueber die Zahlung-Entitaet. So wird dieselbe
 *   Geldbewegung nie doppelt gezaehlt.
 * - Zukuenftige Zahlungs- oder Versanddaten zaehlen nicht als tatsaechlich erfolgt.
 */

export const RECHNUNGSRICHTUNGEN = ["AUSGANG", "EINGANG"] as const;
export type RechnungsRichtung = (typeof RECHNUNGSRICHTUNGEN)[number];

export const RECHNUNGSARTEN = ["ANZAHLUNG", "REST", "DIENSTLEISTER"] as const;
export type RechnungsArt = (typeof RECHNUNGSARTEN)[number];

export const RECHNUNGSLEBENSZYKLUS = ["ENTWURF", "FESTGESCHRIEBEN"] as const;
export type RechnungsLebenszyklus = (typeof RECHNUNGSLEBENSZYKLUS)[number];

export const ZAHLUNGSSTATUS = ["OFFEN", "TEILWEISE_BEZAHLT", "BEZAHLT", "UEBERZAHLT"] as const;
export type Zahlungsstatus = (typeof ZAHLUNGSSTATUS)[number];

export type ZahlungKurz = { betragCent: number; zahlungsdatum: Date | string | null };
export type AnzahlungKurz = { betragCent: number; eingangAm: Date | string | null; rechnungId?: string | null };

export type RechnungBasis = {
  id: string;
  richtung: string;
  art: string;
  status: string;
  betragCent: number;
  versandAm?: Date | string | null;
  faelligkeit?: Date | string | null;
  buchungId?: string | null;
  zahlungen?: ZahlungKurz[];
  anzahlungen?: AnzahlungKurz[];
};

/** Summe der tatsaechlich erfolgten Zahlungen (Zukunftsdatensaetze zaehlen nicht). */
export function summeZahlungenCent(zahlungen: ZahlungKurz[] | undefined, heute: Date = new Date()): number {
  return (zahlungen ?? []).reduce((summe, zahlung) => {
    if (istZukunftsDatum(zahlung.zahlungsdatum, heute)) return summe;
    return Number.isFinite(zahlung.betragCent) ? summe + zahlung.betragCent : summe;
  }, 0);
}

/** Summe der tatsaechlich eingegangenen Anzahlungen (nur zugeordnete oder alle, je Aufruf). */
export function summeAnzahlungenKurz(anzahlungen: AnzahlungKurz[] | undefined, heute: Date = new Date()): number {
  return (anzahlungen ?? []).reduce((summe, anzahlung) => {
    if (istZukunftsDatum(anzahlung.eingangAm, heute)) return summe;
    return Number.isFinite(anzahlung.betragCent) ? summe + anzahlung.betragCent : summe;
  }, 0);
}

/**
 * Tatsaechlich bezahlter Betrag einer Rechnung. Anzahlungsrechnungen werden ueber die
 * bestehende Anzahlung beglichen, alle uebrigen ueber die Zahlung-Entitaet.
 */
export function bezahlterBetragCent(rechnung: RechnungBasis, heute: Date = new Date()): number {
  if (rechnung.art === "ANZAHLUNG") {
    return summeAnzahlungenKurz(rechnung.anzahlungen, heute);
  }
  return summeZahlungenCent(rechnung.zahlungen, heute);
}

export function istRechnungFestgeschrieben(rechnung: { status: string }): boolean {
  return rechnung.status === "FESTGESCHRIEBEN";
}

/** Abgeleiteter Zahlungsstatus aus Rechnungsbetrag und bezahltem Betrag. */
export function berechneZahlungsstatus(betragCent: number, bezahltCent: number): Zahlungsstatus {
  if (bezahltCent <= 0) return "OFFEN";
  if (bezahltCent > betragCent) return "UEBERZAHLT";
  if (bezahltCent >= betragCent) return "BEZAHLT";
  return "TEILWEISE_BEZAHLT";
}

/**
 * Ueberfaellig nur, wenn eine tatsaechlich hinterlegte Faelligkeit ueberschritten ist und
 * noch ein offener Betrag besteht. Es werden keine Standardzahlungsfristen erfunden.
 */
export function istUeberfaellig(
  rechnung: { status: string; faelligkeit?: Date | string | null },
  betragCent: number,
  bezahltCent: number,
  heute: Date = new Date(),
): boolean {
  if (!istRechnungFestgeschrieben(rechnung)) return false;
  if (!rechnung.faelligkeit) return false;
  if (bezahltCent >= betragCent) return false;
  // Faelligkeit strikt vor dem heutigen Kalendertag (Europe/Berlin).
  return kalenderTageZwischen(new Date(rechnung.faelligkeit), heute) < 0;
}

export type RechnungsKennzahlen = {
  betragCent: number;
  bezahltCent: number;
  offenCent: number;
  ueberzahltCent: number;
  status: Zahlungsstatus;
  ueberfaellig: boolean;
  festgeschrieben: boolean;
  zahlungsdatum: Date | null;
  versendet: boolean;
};

/** Gesamte abgeleitete Kennzahlen einer Rechnung. */
export function berechneRechnungsKennzahlen(rechnung: RechnungBasis, heute: Date = new Date()): RechnungsKennzahlen {
  const betragCent = Number.isFinite(rechnung.betragCent) ? rechnung.betragCent : 0;
  const bezahltCent = bezahlterBetragCent(rechnung, heute);
  const offenCent = Math.max(0, betragCent - bezahltCent);
  const ueberzahltCent = Math.max(0, bezahltCent - betragCent);
  const status = berechneZahlungsstatus(betragCent, bezahltCent);
  const zahlungsdatum = spaetestesZahlungsdatum(rechnung, heute);
  return {
    betragCent,
    bezahltCent,
    offenCent,
    ueberzahltCent,
    status,
    ueberfaellig: istUeberfaellig(rechnung, betragCent, bezahltCent, heute),
    festgeschrieben: istRechnungFestgeschrieben(rechnung),
    zahlungsdatum,
    versendet: istVersendet(rechnung, heute),
  };
}

function spaetestesZahlungsdatum(rechnung: RechnungBasis, heute: Date): Date | null {
  const quelle =
    rechnung.art === "ANZAHLUNG"
      ? (rechnung.anzahlungen ?? []).map((a) => a.eingangAm)
      : (rechnung.zahlungen ?? []).map((z) => z.zahlungsdatum);
  const daten = quelle
    .filter((wert): wert is Date | string => Boolean(wert) && !istZukunftsDatum(wert, heute))
    .map((wert) => new Date(wert as string | Date))
    .filter((d) => !Number.isNaN(d.getTime()));
  if (daten.length === 0) return null;
  return new Date(Math.max(...daten.map((d) => d.getTime())));
}

/** Eine Ausgangsrechnung gilt als versendet, wenn ein tatsaechliches Versanddatum vorliegt. */
export function istVersendet(rechnung: RechnungBasis, heute: Date = new Date()): boolean {
  if (rechnung.richtung !== "AUSGANG") return rechnung.richtung === "EINGANG";
  if (!rechnung.versandAm) return false;
  return !istZukunftsDatum(rechnung.versandAm, heute);
}

/** Serverregel: widerspruechliche Richtung/Art/Buchung verhindern. */
export function pruefeRechnungsKonsistenz(input: {
  richtung: string;
  art: string;
  buchungId?: string | null;
}): string | null {
  if (!RECHNUNGSRICHTUNGEN.includes(input.richtung as RechnungsRichtung)) {
    return "Ungültige Rechnungsrichtung.";
  }
  if (!RECHNUNGSARTEN.includes(input.art as RechnungsArt)) {
    return "Ungültige Rechnungsart.";
  }
  if (input.art === "DIENSTLEISTER") {
    if (input.richtung !== "EINGANG") return "Dienstleisterrechnungen sind Eingangsrechnungen.";
    if (!input.buchungId) return "Dienstleisterrechnungen brauchen eine Dienstleisterbuchung.";
  } else {
    if (input.richtung !== "AUSGANG") return "Anzahlungs- und Restrechnungen sind Ausgangsrechnungen.";
    if (input.buchungId) return "Anzahlungs- und Restrechnungen dürfen keiner Dienstleisterbuchung zugeordnet sein.";
  }
  return null;
}

// ---------------------------------------------------------------------------
// Datenzugriff
// ---------------------------------------------------------------------------

const ZAHLUNG_SELECT = { id: true, betragCent: true, zahlungsdatum: true, referenz: true, notiz: true, erstelltAm: true } as const;
const ANZAHLUNG_SELECT = { id: true, betragCent: true, eingangAm: true, notiz: true, rechnungId: true } as const;
const DOKUMENT_SELECT = { id: true, dateiname: true, externerVerweis: true, speicherPfad: true, groesseBytes: true } as const;

export const RECHNUNG_LIST_SELECT = {
  id: true,
  rechnungsnummer: true,
  richtung: true,
  art: true,
  status: true,
  betragCent: true,
  rechnungsdatum: true,
  versandAm: true,
  eingangAm: true,
  faelligkeit: true,
  beschreibung: true,
  erstelltAm: true,
  geaendertAm: true,
  veranstaltung: {
    select: {
      id: true,
      bezeichnung: true,
      datum: true,
      veranstaltungsstatus: true,
      kunde: { select: { id: true, name: true } },
    },
  },
  buchung: { select: { id: true, leistung: true, dienstleister: { select: { id: true, firma: true } } } },
  zahlungen: { select: ZAHLUNG_SELECT },
  anzahlungen: { select: ANZAHLUNG_SELECT },
} as const;

export async function ladeRechnungen() {
  return prisma.rechnung.findMany({
    orderBy: [{ erstelltAm: "desc" }],
    select: RECHNUNG_LIST_SELECT,
  });
}

export async function ladeRechnungenFuerVeranstaltung(veranstaltungId: string) {
  return prisma.rechnung.findMany({
    where: { veranstaltungId },
    orderBy: [{ erstelltAm: "desc" }],
    select: RECHNUNG_LIST_SELECT,
  });
}

export async function ladeRechnungenFuerBuchung(buchungId: string) {
  return prisma.rechnung.findMany({
    where: { buchungId },
    orderBy: [{ erstelltAm: "desc" }],
    select: RECHNUNG_LIST_SELECT,
  });
}

export async function ladeRechnungDetail(id: string) {
  return prisma.rechnung.findUnique({
    where: { id },
    select: {
      ...RECHNUNG_LIST_SELECT,
      ereignisse: { orderBy: { zeitpunkt: "desc" } },
      dokumente: { orderBy: { erstelltAm: "asc" }, select: DOKUMENT_SELECT },
    },
  });
}

/** Laedt die zu einer Veranstaltung gehoerenden Anzahlungen samt Zuordnung. */
export async function ladeAnzahlungenMitZuordnung(veranstaltungId: string) {
  return prisma.anzahlung.findMany({
    where: { veranstaltungId },
    orderBy: [{ eingangAm: "asc" }, { erstelltAm: "asc" }],
    select: ANZAHLUNG_SELECT,
  });
}

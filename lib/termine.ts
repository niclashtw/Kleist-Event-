import { prisma } from "./prisma";
import {
  deutscherKalendertag,
  kalenderTageZwischen,
  terminBeginnUtc,
  terminEndeUtc,
} from "./format";

/**
 * Fachlogik zur veranstaltungsbezogenen Terminverwaltung (F-007).
 *
 * Ein Termin ist ein Ereignis zu einem bestimmten Zeitpunkt. Datum (deutscher Kalendertag,
 * UTC-Mitternacht) und Beginn (Minuten seit lokaler Mitternacht, Europe/Berlin) sind Pflicht,
 * Ende/Ort/Beschreibung optional. Fuer Vergleiche wird daraus ein echter UTC-Zeitpunkt
 * berechnet (terminBeginnUtc/terminEndeUtc), damit Sommer-/Winterzeit und Termine ueber
 * Mitternacht korrekt behandelt werden. Es gibt bewusst keinen Terminstatus; vergangen und
 * zukuenftig werden aus Datum und Uhrzeit abgeleitet.
 */

/** Fuer die Anzeige benoetigte Terminfelder (ohne Beziehung). */
export type TerminKurz = {
  id: string;
  bezeichnung: string;
  beschreibung: string | null;
  datum: Date;
  beginnMinuten: number;
  endeMinuten: number | null;
  endeTagesversatz: number;
  ort: string | null;
  erstelltAm: Date;
  geaendertAm: Date;
  veranstaltungId: string;
};

/** Minimalform fuer Zeitberechnungen (Beginn, Ende, Laufzeit, Ueberschneidungen). */
export type TerminZeit = Pick<
  TerminKurz,
  "id" | "datum" | "beginnMinuten" | "endeMinuten" | "endeTagesversatz"
>;

export function terminBeginn(termin: TerminZeit): Date | null {
  return terminBeginnUtc(termin.datum, termin.beginnMinuten);
}

export function terminEnde(termin: TerminZeit): Date | null {
  if (termin.endeMinuten === null || termin.endeMinuten === undefined) return null;
  return terminEndeUtc(termin.datum, termin.endeMinuten, termin.endeTagesversatz);
}

/** Laeuft der Termin gerade (nur mit Endzeit eindeutig bestimmbar)? */
export function istLaufend(termin: TerminZeit, now: Date = new Date()): boolean {
  const beginn = terminBeginn(termin);
  const ende = terminEnde(termin);
  if (!beginn || !ende) return false;
  return beginn.getTime() <= now.getTime() && now.getTime() <= ende.getTime();
}

/**
 * Ist der Termin vorbei? Mit Endzeit erst nach dem Ende (ein laufender Termin gilt also nicht
 * vorzeitig als vergangen). Ohne Endzeit gilt ein Termin ab dem Beginn als vergangen, weil
 * keine Dauer bekannt ist.
 */
export function istTerminVergangen(termin: TerminZeit, now: Date = new Date()): boolean {
  const ende = terminEnde(termin);
  if (ende) return now.getTime() > ende.getTime();
  const beginn = terminBeginn(termin);
  if (!beginn) return false;
  return now.getTime() > beginn.getTime();
}

export type TerminTagKategorie = "HEUTE" | "MORGEN" | "WEITERE" | "VERGANGEN";

/** Ordnet einen Termin anhand seines Kalendertags ein (Heute, Morgen, weitere, vergangen). */
export function terminTagKategorie(termin: TerminZeit, heute: Date = new Date()): TerminTagKategorie {
  const tage = kalenderTageZwischen(termin.datum, heute);
  if (tage < 0) return "VERGANGEN";
  if (tage === 0) return "HEUTE";
  if (tage === 1) return "MORGEN";
  return "WEITERE";
}

/**
 * Sortiert Termine chronologisch. Standard aufsteigend (aelteste/naechste zuerst) nach
 * Kalendertag und Beginn; bei Gleichstand nach Bezeichnung und ID (stabil). Mit
 * richtung="desc" fuer die Vergangenheitsliste (neueste zuerst).
 */
export function sortiereTermine<T extends TerminZeit & { bezeichnung: string }>(
  termine: T[],
  richtung: "asc" | "desc" = "asc",
): T[] {
  const faktor = richtung === "asc" ? 1 : -1;
  return [...termine].sort((a, b) => {
    const tag = a.datum.getTime() - b.datum.getTime();
    if (tag !== 0) return faktor * tag;
    const zeit = a.beginnMinuten - b.beginnMinuten;
    if (zeit !== 0) return faktor * zeit;
    const name = a.bezeichnung.localeCompare(b.bezeichnung, "de");
    if (name !== 0) return faktor * name;
    return a.id.localeCompare(b.id);
  });
}

export type TerminKennzahlen = {
  /** Termine am heutigen deutschen Kalendertag (aktive Veranstaltungen). */
  heute: number;
  /** Termine an den sieben folgenden Kalendertagen (ohne heute). */
  naechste7Tage: number;
};

/** Zaehlt Termine fuer die kompakten Kennzahlen (ohne Veranstaltungen, keine Doppelzaehlung). */
export function berechneTerminKennzahlen(
  termine: Pick<TerminKurz, "datum">[],
  heute: Date = new Date(),
): TerminKennzahlen {
  let heuteAnzahl = 0;
  let naechste = 0;
  for (const termin of termine) {
    const tage = kalenderTageZwischen(termin.datum, heute);
    if (tage === 0) heuteAnzahl += 1;
    else if (tage >= 1 && tage <= 7) naechste += 1;
  }
  return { heute: heuteAnzahl, naechste7Tage: naechste };
}

export type TerminIntervall = { id: string; beginn: Date; ende: Date };

function intervalle(termine: TerminZeit[]): TerminIntervall[] {
  const ergebnis: TerminIntervall[] = [];
  for (const termin of termine) {
    const beginn = terminBeginn(termin);
    const ende = terminEnde(termin);
    // Nur Termine mit ausreichender Zeitangabe (Beginn und Ende) und gueltigem Intervall.
    if (!beginn || !ende) continue;
    if (ende.getTime() <= beginn.getTime()) continue;
    ergebnis.push({ id: termin.id, beginn, ende });
  }
  return ergebnis;
}

/**
 * Findet zeitliche Ueberschneidungen veranstaltungsuebergreifend. Nur Termine mit Beginn und
 * Ende werden verglichen; direkt aufeinanderfolgende Termine (Ende = naechster Beginn) gelten
 * nicht als Ueberschneidung. Ein Termin wird nie mit sich selbst verglichen. Das Ergebnis ist
 * rein informativ: Die Speicherung wird nicht blockiert, nichts wird verschoben oder geloescht.
 */
export function findeUeberschneidungen<T extends TerminZeit>(termine: T[]): Map<string, T[]> {
  const liste = intervalle(termine);
  const nachId = new Map(termine.map((termin) => [termin.id, termin]));
  const ergebnis = new Map<string, T[]>();

  for (let i = 0; i < liste.length; i += 1) {
    for (let j = i + 1; j < liste.length; j += 1) {
      const a = liste[i];
      const b = liste[j];
      if (a.id === b.id) continue;
      if (a.beginn.getTime() < b.ende.getTime() && b.beginn.getTime() < a.ende.getTime()) {
        const terminA = nachId.get(a.id);
        const terminB = nachId.get(b.id);
        if (terminA && terminB) {
          ergebnis.set(a.id, [...(ergebnis.get(a.id) ?? []), terminB]);
          ergebnis.set(b.id, [...(ergebnis.get(b.id) ?? []), terminA]);
        }
      }
    }
  }

  return ergebnis;
}

// --- Kalenderhilfen (Montag als Wochenbeginn, deutsche Darstellung) --------------------------

/** Baut das Monatsraster als Wochen (Montag zuerst); Zellen sind UTC-Mitternacht des Tages. */
export function monatsRaster(jahr: number, monat: number): Date[][] {
  const erster = new Date(Date.UTC(jahr, monat - 1, 1));
  const wochentagMontag = (erster.getUTCDay() + 6) % 7;
  const tageImMonat = new Date(Date.UTC(jahr, monat, 0)).getUTCDate();
  const wochen = Math.ceil((wochentagMontag + tageImMonat) / 7);
  const start = Date.UTC(jahr, monat - 1, 1 - wochentagMontag);

  const raster: Date[][] = [];
  for (let w = 0; w < wochen; w += 1) {
    const woche: Date[] = [];
    for (let d = 0; d < 7; d += 1) {
      woche.push(new Date(start + (w * 7 + d) * 86_400_000));
    }
    raster.push(woche);
  }
  return raster;
}

export function verschiebeMonat(jahr: number, monat: number, delta: number): { jahr: number; monat: number } {
  const basis = new Date(Date.UTC(jahr, monat - 1 + delta, 1));
  return { jahr: basis.getUTCFullYear(), monat: basis.getUTCMonth() + 1 };
}

const monatFormatierer = new Intl.DateTimeFormat("de-DE", { month: "long", year: "numeric", timeZone: "UTC" });

export function monatLabel(jahr: number, monat: number): string {
  return monatFormatierer.format(new Date(Date.UTC(jahr, monat - 1, 1)));
}

/** Wandelt "YYYY-MM" in Jahr/Monat um (null bei ungueltiger Eingabe). */
export function parseMonatInput(value: string | null | undefined): { jahr: number; monat: number } | null {
  const match = String(value ?? "").trim().match(/^(\d{4})-(\d{2})$/);
  if (!match) return null;
  const jahr = Number(match[1]);
  const monat = Number(match[2]);
  if (jahr < 1900 || jahr > 2200 || monat < 1 || monat > 12) return null;
  return { jahr, monat };
}

export function toMonatInput(jahr: number, monat: number): string {
  return `${String(jahr).padStart(4, "0")}-${String(monat).padStart(2, "0")}`;
}

/** Heutiger Monat als { jahr, monat } auf dem deutschen Kalendertag. */
export function aktuellerMonat(heute: Date = new Date()): { jahr: number; monat: number } {
  const { jahr, monat } = deutscherKalendertag(heute);
  return { jahr, monat };
}

// --- Datenbankzugriffe ----------------------------------------------------------------------

const TERMIN_SELECT = {
  id: true,
  bezeichnung: true,
  beschreibung: true,
  datum: true,
  beginnMinuten: true,
  endeMinuten: true,
  endeTagesversatz: true,
  ort: true,
  erstelltAm: true,
  geaendertAm: true,
  veranstaltungId: true,
} as const;

export async function ladeTermineFuerVeranstaltung(veranstaltungId: string): Promise<TerminKurz[]> {
  return prisma.termin.findMany({ where: { veranstaltungId }, select: TERMIN_SELECT });
}

export type ZentralerTermin = TerminKurz & {
  veranstaltung: {
    id: string;
    bezeichnung: string;
    veranstaltungsstatus: string;
    angebotsstatus: string;
    datum: Date | null;
  };
};

/** Laedt alle Termine samt ihrer Veranstaltung fuer die zentrale Uebersicht. */
export async function ladeAlleTermine(): Promise<ZentralerTermin[]> {
  return prisma.termin.findMany({
    select: {
      ...TERMIN_SELECT,
      veranstaltung: {
        select: {
          id: true,
          bezeichnung: true,
          veranstaltungsstatus: true,
          angebotsstatus: true,
          datum: true,
        },
      },
    },
  });
}


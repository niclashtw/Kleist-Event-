import { prisma } from "./prisma";
import { germanToday, kalenderTageZwischen } from "./format";
import type { BadgeTone } from "./options";

/**
 * Fachlogik zur veranstaltungsbezogenen Aufgabenverwaltung (F-006).
 *
 * Eine Aufgabe ist eine organisatorische Taetigkeit, die erledigt werden muss. Der
 * Erledigungsstatus ist bewusst einfach ("Offen" oder "Erledigt") und vollstaendig
 * unabhaengig von Veranstaltungs-, Angebots- und Buchungsstatus. Aufgaben loesen niemals
 * fachliche Statuswechsel aus und umgehen keine Business Rules.
 *
 * Alle Datumsvergleiche nutzen die bestehende, zeitzonenfeste Europe/Berlin-Kalenderlogik
 * aus F-005 (UTC-Mitternacht, kein Sommerzeitfehler).
 */

/** Bis zu so vielen verbleibenden Kalendertagen gilt eine Aufgabe als "demnächst fällig". */
export const DEMNAECHST_TAGE = 7;

export type FaelligkeitKategorie =
  | "UEBERFAELLIG"
  | "HEUTE"
  | "DEMNAECHST"
  | "SPAETER"
  | "OHNE"
  | "ERLEDIGT";

/** Anzeige-Label und Farbton einer Faelligkeitskategorie (null = keine Kennzeichnung). */
export function faelligkeitBadge(kategorie: FaelligkeitKategorie): { label: string; tone: BadgeTone } | null {
  switch (kategorie) {
    case "UEBERFAELLIG":
      return { label: "Überfällig", tone: "danger" };
    case "HEUTE":
      return { label: "Heute fällig", tone: "warning" };
    case "DEMNAECHST":
      return { label: "Demnächst fällig", tone: "info" };
    case "SPAETER":
      return { label: "Später fällig", tone: "neutral" };
    case "OHNE":
      return { label: "Ohne Fälligkeit", tone: "neutral" };
    case "ERLEDIGT":
      return null;
  }
}

/** Fuer die Anzeige benoetigte Aufgabenfelder (ohne Beziehungen). */
export type AufgabeKurz = {
  id: string;
  bezeichnung: string;
  beschreibung: string | null;
  erledigt: boolean;
  erledigtAm: Date | null;
  faelligkeit: Date | null;
  erstelltAm: Date;
  geaendertAm: Date;
  veranstaltungId: string;
  // F-010: Kategorie (z. B. "STORNO") und Vorgangszuordnung. Normale Aufgaben bleiben null.
  kategorie?: string | null;
  stornoVorgangId?: string | null;
};

/**
 * Ordnet eine Aufgabe einer Faelligkeitskategorie zu. Erledigte Aufgaben sind immer
 * "ERLEDIGT" und werden daher nie als ueberfaellig gefuehrt. Eine heute faellige Aufgabe
 * ist "HEUTE" (nicht ueberfaellig).
 */
export function kategorisiereFaelligkeit(
  aufgabe: Pick<AufgabeKurz, "erledigt" | "faelligkeit">,
  heute: Date = new Date(),
): FaelligkeitKategorie {
  if (aufgabe.erledigt) return "ERLEDIGT";
  if (!aufgabe.faelligkeit || Number.isNaN(aufgabe.faelligkeit.getTime())) return "OHNE";

  const tage = kalenderTageZwischen(aufgabe.faelligkeit, heute);
  if (tage < 0) return "UEBERFAELLIG";
  if (tage === 0) return "HEUTE";
  if (tage <= DEMNAECHST_TAGE) return "DEMNAECHST";
  return "SPAETER";
}

export function istUeberfaellig(
  aufgabe: Pick<AufgabeKurz, "erledigt" | "faelligkeit">,
  heute: Date = new Date(),
): boolean {
  return kategorisiereFaelligkeit(aufgabe, heute) === "UEBERFAELLIG";
}

const SORTIER_RANG: Record<FaelligkeitKategorie, number> = {
  UEBERFAELLIG: 0,
  HEUTE: 1,
  DEMNAECHST: 2,
  SPAETER: 3,
  OHNE: 4,
  ERLEDIGT: 5,
};

/**
 * Standard-Sortierung: ueberfaellig -> heute -> demnaechst -> spaeter -> ohne Faelligkeit
 * -> erledigt. Innerhalb einer Kategorie nach Faelligkeit aufsteigend (ohne Datum zuletzt),
 * danach stabil nach Erstellungszeitpunkt und ID. Erledigte Aufgaben zuletzt, neueste zuerst.
 */
export function sortiereAufgaben<T extends Pick<AufgabeKurz, "id" | "erledigt" | "faelligkeit" | "erstelltAm" | "erledigtAm">>(
  aufgaben: T[],
  heute: Date = new Date(),
): T[] {
  return [...aufgaben].sort((a, b) => {
    const rangA = SORTIER_RANG[kategorisiereFaelligkeit(a, heute)];
    const rangB = SORTIER_RANG[kategorisiereFaelligkeit(b, heute)];
    if (rangA !== rangB) return rangA - rangB;

    if (rangA === SORTIER_RANG.ERLEDIGT) {
      const erledigtA = a.erledigtAm?.getTime() ?? 0;
      const erledigtB = b.erledigtAm?.getTime() ?? 0;
      if (erledigtA !== erledigtB) return erledigtB - erledigtA;
    } else {
      const zeitA = a.faelligkeit?.getTime();
      const zeitB = b.faelligkeit?.getTime();
      if (zeitA !== undefined && zeitB !== undefined && zeitA !== zeitB) return zeitA - zeitB;
      if (zeitA === undefined && zeitB !== undefined) return 1;
      if (zeitA !== undefined && zeitB === undefined) return -1;
    }

    const erstellt = a.erstelltAm.getTime() - b.erstelltAm.getTime();
    if (erstellt !== 0) return erstellt;
    return a.id.localeCompare(b.id);
  });
}

export type AufgabenKennzahlen = {
  gesamt: number;
  offen: number;
  erledigt: number;
  ueberfaellig: number;
  heute: number;
  /** Anteil erledigter Aufgaben in Prozent; null, wenn keine Aufgabe erfasst ist. */
  fortschrittProzent: number | null;
};

/**
 * Zaehlt Aufgaben und berechnet den Fortschritt ausschliesslich ueber erfasste Aufgaben.
 * Eine Veranstaltung ohne Aufgaben liefert fortschrittProzent = null (keine irrefuehrende
 * Fertigmeldung). Erledigte Aufgaben werden nie als ueberfaellig gezaehlt.
 */
export function berechneAufgabenKennzahlen(
  aufgaben: Pick<AufgabeKurz, "erledigt" | "faelligkeit">[],
  heute: Date = new Date(),
): AufgabenKennzahlen {
  let offen = 0;
  let erledigt = 0;
  let ueberfaellig = 0;
  let heuteFaellig = 0;

  for (const aufgabe of aufgaben) {
    if (aufgabe.erledigt) {
      erledigt += 1;
      continue;
    }
    offen += 1;
    const kategorie = kategorisiereFaelligkeit(aufgabe, heute);
    if (kategorie === "UEBERFAELLIG") ueberfaellig += 1;
    if (kategorie === "HEUTE") heuteFaellig += 1;
  }

  const gesamt = offen + erledigt;
  return {
    gesamt,
    offen,
    erledigt,
    ueberfaellig,
    heute: heuteFaellig,
    fortschrittProzent: gesamt === 0 ? null : Math.round((erledigt / gesamt) * 100),
  };
}

/**
 * Ist eine Veranstaltung fuer die regulaere aktive Aufgabenuebersicht relevant?
 * Abgesagte und abgelehnte (geplante) Veranstaltungen werden aus der Standardansicht
 * herausgenommen, bleiben aber ueber einen Filter erreichbar. Durchgefuehrte
 * Veranstaltungen bleiben sichtbar (Nachbereitung kann offen sein).
 */
export function istAktiveAufgabenVeranstaltung(veranstaltung: {
  veranstaltungsstatus: string;
  angebotsstatus: string;
}): boolean {
  if (veranstaltung.veranstaltungsstatus === "ABGESAGT") return false;
  if (veranstaltung.veranstaltungsstatus === "GEPLANT" && veranstaltung.angebotsstatus === "ABGELEHNT") return false;
  return true;
}

/**
 * Ist eine Aufgabe in der Standardübersicht sichtbar?
 *
 * Normale Aufgaben folgen der Aktivität der Veranstaltung. Stornierungsaufgaben sind dagegen
 * ausschließlich an ihren laufenden (nicht aufgehobenen) Stornierungsvorgang gebunden: offene
 * Checklistenpunkte bleiben sichtbar, solange die Absage läuft – auch wenn die Veranstaltung
 * abgesagt ist. Nach einer Wiederaufnahme erzeugen die historischen Checklistenpunkte keine
 * irreführenden aktiven Aufgaben mehr. Normale Aufgaben abgesagter Veranstaltungen bleiben
 * weiterhin ausgeblendet.
 */
export function istSichtbareAufgabe(aufgabe: {
  erledigt: boolean;
  kategorie?: string | null;
  stornoVorgang?: { aufgehobenAm: Date | null } | null;
  veranstaltung: { veranstaltungsstatus: string; angebotsstatus: string };
}): boolean {
  if (aufgabe.kategorie === "STORNO") {
    return (
      !aufgabe.erledigt &&
      aufgabe.stornoVorgang != null &&
      aufgabe.stornoVorgang.aufgehobenAm == null
    );
  }
  return istAktiveAufgabenVeranstaltung(aufgabe.veranstaltung);
}

const AUFGABE_SELECT = {
  id: true,
  bezeichnung: true,
  beschreibung: true,
  erledigt: true,
  erledigtAm: true,
  faelligkeit: true,
  erstelltAm: true,
  geaendertAm: true,
  veranstaltungId: true,
  kategorie: true,
  stornoVorgangId: true,
} as const;

/** Laedt alle Aufgaben einer Veranstaltung (unsortiert). */
export async function ladeAufgabenFuerVeranstaltung(veranstaltungId: string): Promise<AufgabeKurz[]> {
  return prisma.aufgabe.findMany({
    where: { veranstaltungId },
    select: AUFGABE_SELECT,
  });
}

export type ZentraleAufgabe = AufgabeKurz & {
  stornoVorgang: { aufgehobenAm: Date | null } | null;
  veranstaltung: {
    id: string;
    bezeichnung: string;
    veranstaltungsstatus: string;
    angebotsstatus: string;
    datum: Date | null;
  };
};

/**
 * Laedt alle Aufgaben samt ihrer Veranstaltung fuer die zentrale Uebersicht.
 * Es wird bewusst keine Aufgabe ausgeblendet; die Filterung nach Aktivitaet erfolgt in
 * der Oberflaeche, damit abgesagte/abgelehnte Aufgaben auffindbar bleiben.
 */
export async function ladeAlleAufgaben(): Promise<ZentraleAufgabe[]> {
  return prisma.aufgabe.findMany({
    select: {
      ...AUFGABE_SELECT,
      stornoVorgang: { select: { aufgehobenAm: true } },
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

/** Heutiger deutscher Kalendertag (UTC-Mitternacht) fuer stabile Tagesvergleiche. */
export function aufgabenHeute(now: Date = new Date()): Date {
  return germanToday(now);
}

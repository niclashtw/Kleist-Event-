import { prisma } from "./prisma";
import { GESCHUETZTE_VERTRAGSSTATUS } from "./options";
import {
  summeUnverbindlicheNachtraegeCent,
  summeVerbindlicheNachtraegeCent,
  type NachtragKosten,
} from "./nachtraege";

/**
 * Fachliche Helfer rund um Verträge (F-008). Der massgebliche Vertragswert eines Vertrags ist
 * sein urspruenglichCent; fehlt dieser, wird der bestaetigte Buchungswert als Anzeigebasis
 * verwendet. Finanzielle Verbindlichkeit entsteht ausschliesslich ueber die Buchung
 * (Buchung.bestaetigtCent) plus verbindliche Nachtrags-Deltas – nie ueber mehrere Vertraege.
 */

export function istVertragGeschuetzt(status: string | null | undefined): boolean {
  return (GESCHUETZTE_VERTRAGSSTATUS as readonly string[]).includes(status ?? "");
}

export type DokumentKurz = { id: string; dateiname: string; externerVerweis: string | null; speicherPfad: string | null };

export type VertragKennzahlen = {
  urspruenglichCent: number | null;
  verbindlichDeltaCent: number;
  unverbindlichDeltaCent: number;
  aktuellCent: number | null;
  anzahlVerbindlicheNachtraege: number;
  anzahlUnverbindlicheNachtraege: number;
  anzahlDokumente: number;
  hatUnterlagen: boolean;
};

export function berechneVertragskennzahlen(input: {
  urspruenglichCent: number | null | undefined;
  bestaetigtCent: number | null | undefined;
  nachtraege: NachtragKosten[];
  dokumente: unknown[];
}): VertragKennzahlen {
  const basis = input.urspruenglichCent ?? input.bestaetigtCent ?? null;
  const verbindlichDeltaCent = summeVerbindlicheNachtraegeCent(input.nachtraege);
  const unverbindlichDeltaCent = summeUnverbindlicheNachtraegeCent(input.nachtraege);
  const aktuellCent = basis === null ? null : Math.max(0, basis + verbindlichDeltaCent);
  const anzahlVerbindlicheNachtraege = input.nachtraege.filter((n) => n.status === "VERBINDLICH").length;
  const anzahlUnverbindlicheNachtraege = input.nachtraege.length - anzahlVerbindlicheNachtraege;

  return {
    urspruenglichCent: basis,
    verbindlichDeltaCent,
    unverbindlichDeltaCent,
    aktuellCent,
    anzahlVerbindlicheNachtraege,
    anzahlUnverbindlicheNachtraege,
    anzahlDokumente: input.dokumente.length,
    hatUnterlagen: input.dokumente.length > 0,
  };
}

const DOKUMENT_SELECT = {
  id: true,
  dateiname: true,
  externerVerweis: true,
  speicherPfad: true,
  groesseBytes: true,
} as const;
const NACHTRAG_SELECT = { id: true, aenderungCent: true, status: true } as const;

export const VERTRAG_LIST_SELECT = {
  id: true,
  bezeichnung: true,
  referenz: true,
  status: true,
  vertragsdatum: true,
  unterzeichnungsdatum: true,
  urspruenglichCent: true,
  erstelltAm: true,
  geaendertAm: true,
  buchung: {
    select: {
      id: true,
      leistung: true,
      status: true,
      bestaetigtCent: true,
      bestaetigenderVertragId: true,
      veranstaltung: { select: { id: true, bezeichnung: true, datum: true, veranstaltungsstatus: true } },
      dienstleister: { select: { id: true, firma: true } },
    },
  },
  dokumente: { select: DOKUMENT_SELECT },
  nachtraege: { select: NACHTRAG_SELECT },
} as const;

/** Laedt die Verträge einer Veranstaltung (über deren Buchungen) inkl. Kennzahlen-Basis. */
export async function ladeVertraegeFuerVeranstaltung(veranstaltungId: string) {
  return prisma.vertrag.findMany({
    where: { buchung: { veranstaltungId } },
    orderBy: [{ erstelltAm: "desc" }],
    select: VERTRAG_LIST_SELECT,
  });
}

/** Laedt die Verträge einer Buchung. */
export async function ladeVertraegeFuerBuchung(buchungId: string) {
  return prisma.vertrag.findMany({
    where: { buchungId },
    orderBy: [{ erstelltAm: "desc" }],
    select: VERTRAG_LIST_SELECT,
  });
}

/** Laedt einen Vertrag mit allen Beziehungen für die Detailseite. */
export async function ladeVertragDetail(id: string) {
  return prisma.vertrag.findUnique({
    where: { id },
    select: {
      ...VERTRAG_LIST_SELECT,
      beschreibung: true,
      stornobedingungen: true,
      ersetztDurchId: true,
      ersetztDurch: { select: { id: true, bezeichnung: true, status: true } },
      ersetzt: { select: { id: true, bezeichnung: true, status: true } },
      stornoStufen: { orderBy: [{ reihenfolge: "asc" }, { erstelltAm: "asc" }] },
      nachtraege: {
        orderBy: [{ erstelltAm: "asc" }],
        select: {
          id: true,
          bezeichnung: true,
          beschreibung: true,
          datum: true,
          aenderungCent: true,
          status: true,
          bestaetigungsgrundlage: true,
          bestaetigtAm: true,
          stornobedingungen: true,
          erstelltAm: true,
          dokumente: { select: DOKUMENT_SELECT },
        },
      },
      dokumente: { orderBy: [{ erstelltAm: "asc" }], select: DOKUMENT_SELECT },
    },
  });
}

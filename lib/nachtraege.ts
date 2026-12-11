/**
 * Finanzlogik fuer Nachträge (F-008).
 *
 * Grundprinzip (Delta-Ansatz): Die urspruenglich bestaetigten Buchungskosten
 * (Buchung.bestaetigtCent) bleiben unveraendert erhalten. Ein Nachtrag speichert nur die
 * finanzielle Aenderung (aenderungCent). Die aktuellen verbindlichen Buchungskosten ergeben
 * sich aus den urspruenglichen Kosten plus der Summe aller *verbindlich* bestaetigten
 * Nachtrags-Deltas. So wird weder der Grundwert noch ein einzelner Nachtrag doppelt gezaehlt,
 * und Ersatzvertraege oder mehrere Vertraege erzeugen keine zusaetzlichen Verpflichtungen.
 */

export type NachtragKosten = { aenderungCent: number; status: string };

function istEndlich(wert: number): boolean {
  return Number.isFinite(wert);
}

/** Summe der Deltas verbindlich bestaetigter Nachträge in Cent. */
export function summeVerbindlicheNachtraegeCent(nachtraege: NachtragKosten[] | undefined): number {
  return (nachtraege ?? [])
    .filter((nachtrag) => nachtrag.status === "VERBINDLICH")
    .reduce((summe, nachtrag) => (istEndlich(nachtrag.aenderungCent) ? summe + nachtrag.aenderungCent : summe), 0);
}

/** Summe der Deltas unverbindlicher Nachträge in Cent (nur fuer die Prognose). */
export function summeUnverbindlicheNachtraegeCent(nachtraege: NachtragKosten[] | undefined): number {
  return (nachtraege ?? [])
    .filter((nachtrag) => nachtrag.status !== "VERBINDLICH")
    .reduce((summe, nachtrag) => (istEndlich(nachtrag.aenderungCent) ? summe + nachtrag.aenderungCent : summe), 0);
}

/**
 * Aktuelle verbindliche Buchungskosten: urspruengliche bestaetigte Kosten plus verbindliche
 * Nachtrags-Deltas. Defensiv auf 0 begrenzt (negative Kosten werden bereits bei der
 * Bestaetigung verhindert).
 */
export function effektiveBuchungskostenCent(
  bestaetigtCent: number | null | undefined,
  nachtraege: NachtragKosten[] | undefined,
): number {
  const basis = istEndlich(bestaetigtCent as number) ? (bestaetigtCent as number) : 0;
  return Math.max(0, basis + summeVerbindlicheNachtraegeCent(nachtraege));
}

/**
 * Prueft, ob ein weiterer (verbindlicher) Nachtrags-Delta die effektiven Buchungskosten unter
 * 0 senken wuerde. Kostensenkende Nachträge sind nur bis zum Nullpunkt zulaessig.
 */
export function wuerdeKostenNegativ(
  bestaetigtCent: number | null | undefined,
  bisherigeNachtraege: NachtragKosten[] | undefined,
  neuerDeltaCent: number,
): boolean {
  const basis = istEndlich(bestaetigtCent as number) ? (bestaetigtCent as number) : 0;
  return basis + summeVerbindlicheNachtraegeCent(bisherigeNachtraege) + neuerDeltaCent < 0;
}

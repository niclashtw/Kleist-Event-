import { istZukunftsDatum } from "./format";
import { bezahlterBetragCent, type RechnungBasis } from "./rechnungen";

/**
 * Zentraler Finanz-Lesehelfer (F-009).
 *
 * Vereinigt die beiden Geldquellen doppelzaehlungsfrei:
 * - Anzahlung  = tatsaechlich eingegangenes Anzahlungsgeld (zentrale Quelle fuer BR01).
 * - Zahlung    = tatsaechlicher Ausgleich aller uebrigen Rechnungen.
 * Jede Geldbewegung liegt in genau einer Quelle, sodass keine Summe doppelt gezaehlt wird.
 *
 * Zusaetzlich wird der historische, manuell als bezahlt markierte Buchungsstand (F-004)
 * beruecksichtigt, ohne ihn als dokumentierte Bankzahlung auszugeben.
 */

export type BuchungZahlungsstand = {
  verbindlicheKostenCent: number;
  historischerStandCent: number;
  dokumentierteZahlungenCent: number;
  verbleibenderHistorischerCent: number;
  beruecksichtigterStandCent: number;
  differenzCent: number;
  ueberzahlungCent: number;
  historischManuell: boolean;
};

/**
 * Zahlungsstand einer Buchung. Der historische manuelle Stand (Status "BEZAHLT") entspricht
 * den urspruenglich bestaetigten Kosten. Sobald dokumentierte Zahlungen den historischen Stand
 * erreichen, gilt der historische Stand als durch Belege abgeloest (keine Doppelzaehlung).
 */
export function berechneBuchungZahlungsstand(input: {
  status: string;
  bestaetigtCent: number | null;
  verbindlicheKostenCent: number;
  dokumentierteZahlungenCent: number;
}): BuchungZahlungsstand {
  const historischManuell = input.status === "BEZAHLT";
  const historischerStandCent = historischManuell && Number.isFinite(input.bestaetigtCent as number)
    ? Math.max(0, input.bestaetigtCent as number)
    : 0;
  const dokumentiert = Math.max(0, Number.isFinite(input.dokumentierteZahlungenCent) ? input.dokumentierteZahlungenCent : 0);
  const rohStand = dokumentiert >= historischerStandCent ? dokumentiert : historischerStandCent + dokumentiert;
  const verbindlich = Math.max(0, input.verbindlicheKostenCent);
  const beruecksichtigt = Math.min(verbindlich, rohStand);
  const verbleibenderHistorischerCent = Math.max(0, historischerStandCent - dokumentiert);
  return {
    verbindlicheKostenCent: verbindlich,
    historischerStandCent,
    dokumentierteZahlungenCent: dokumentiert,
    verbleibenderHistorischerCent,
    beruecksichtigterStandCent: beruecksichtigt,
    differenzCent: Math.max(0, verbindlich - beruecksichtigt),
    ueberzahlungCent: Math.max(0, rohStand - verbindlich),
    historischManuell,
  };
}

export type BuchungFinanz = {
  id: string;
  status: string;
  bestaetigtCent: number | null;
  verbindlicheKostenCent: number;
  dokumentierteZahlungenCent: number;
};

export type Finanzuebersicht = {
  auftragswertCent: number | null;
  gestellteKundenrechnungenCent: number;
  erhalteneKundenzahlungenCent: number;
  nichtZugeordneteKundenzahlungenCent: number;
  offeneKundenrechnungenCent: number;
  verbindlicheDienstleisterkostenCent: number;
  eingegangeneDienstleisterrechnungenCent: number;
  dokumentierteDienstleisterzahlungenCent: number;
  historischeManuelleZahlungsstaendeCent: number;
  offeneDienstleisterrechnungenCent: number;
  nochNichtAbgerechneteKostenCent: number;
  kalkulatorischeMargeCent: number | null;
  dokumentierterZahlungsueberschussCent: number;
};

function summe<T>(liste: T[], wert: (eintrag: T) => number): number {
  return liste.reduce((gesamt, eintrag) => {
    const betrag = wert(eintrag);
    return Number.isFinite(betrag) ? gesamt + betrag : gesamt;
  }, 0);
}

/**
 * Berechnet die finanzielle Uebersicht. Rechnungsentwuerfe zaehlen nicht als Forderung oder
 * Verbindlichkeit; nur festgeschriebene Rechnungen werden beruecksichtigt.
 */
export function berechneFinanzuebersicht(input: {
  auftragswertCent: number | null | undefined;
  verbindlicheDienstleisterkostenCent: number;
  rechnungen: RechnungBasis[];
  anzahlungen: Array<{ betragCent: number; eingangAm: Date | string | null; rechnungId?: string | null }>;
  buchungen: BuchungFinanz[];
  heute?: Date;
}): Finanzuebersicht {
  const heute = input.heute ?? new Date();
  const ausgang = input.rechnungen.filter((r) => r.richtung === "AUSGANG");
  const eingang = input.rechnungen.filter((r) => r.richtung === "EINGANG");
  const ausgangFest = ausgang.filter((r) => r.status === "FESTGESCHRIEBEN");
  const eingangFest = eingang.filter((r) => r.status === "FESTGESCHRIEBEN");

  const gestellteKundenrechnungenCent = summe(ausgangFest, (r) => r.betragCent);
  const zahlungenAusgangCent = summe(ausgang, (r) =>
    summe(r.zahlungen ?? [], (z) => (istZukunftsDatum(z.zahlungsdatum, heute) ? 0 : z.betragCent)),
  );
  const anzahlungenCent = summe(input.anzahlungen, (a) => (istZukunftsDatum(a.eingangAm, heute) ? 0 : a.betragCent));
  const erhalteneKundenzahlungenCent = anzahlungenCent + zahlungenAusgangCent;
  const nichtZugeordneteKundenzahlungenCent = summe(
    input.anzahlungen.filter((a) => !a.rechnungId),
    (a) => (istZukunftsDatum(a.eingangAm, heute) ? 0 : a.betragCent),
  );
  const offeneKundenrechnungenCent = summe(ausgangFest, (r) => {
    const bezahlt = bezahlterBetragCent(r, heute);
    return Math.max(0, r.betragCent - bezahlt);
  });

  const eingegangeneDienstleisterrechnungenCent = summe(eingangFest, (r) => r.betragCent);
  const dokumentierteDienstleisterzahlungenCent = summe(eingang, (r) =>
    summe(r.zahlungen ?? [], (z) => (istZukunftsDatum(z.zahlungsdatum, heute) ? 0 : z.betragCent)),
  );
  const offeneDienstleisterrechnungenCent = summe(eingangFest, (r) => {
    const bezahlt = bezahlterBetragCent(r, heute);
    return Math.max(0, r.betragCent - bezahlt);
  });

  const historischeManuelleZahlungsstaendeCent = summe(
    input.buchungen.map((b) => berechneBuchungZahlungsstand(b)),
    (stand) => stand.verbleibenderHistorischerCent,
  );

  const verbindlicheDienstleisterkostenCent = Math.max(0, input.verbindlicheDienstleisterkostenCent);
  const nochNichtAbgerechneteKostenCent = Math.max(
    0,
    verbindlicheDienstleisterkostenCent - eingegangeneDienstleisterrechnungenCent,
  );
  const auftragswertCent =
    input.auftragswertCent && Number.isFinite(input.auftragswertCent) && input.auftragswertCent > 0
      ? input.auftragswertCent
      : null;
  const kalkulatorischeMargeCent = auftragswertCent === null ? null : auftragswertCent - verbindlicheDienstleisterkostenCent;

  return {
    auftragswertCent,
    gestellteKundenrechnungenCent,
    erhalteneKundenzahlungenCent,
    nichtZugeordneteKundenzahlungenCent,
    offeneKundenrechnungenCent,
    verbindlicheDienstleisterkostenCent,
    eingegangeneDienstleisterrechnungenCent,
    dokumentierteDienstleisterzahlungenCent,
    historischeManuelleZahlungsstaendeCent,
    offeneDienstleisterrechnungenCent,
    nochNichtAbgerechneteKostenCent,
    kalkulatorischeMargeCent,
    dokumentierterZahlungsueberschussCent: erhalteneKundenzahlungenCent - dokumentierteDienstleisterzahlungenCent,
  };
}

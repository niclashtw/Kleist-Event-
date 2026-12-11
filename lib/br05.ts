import { istZukunftsDatum, kalenderTageZwischen, subtractDays, toStartOfDay } from "./format";
import type { RechnungBasis } from "./rechnungen";

/**
 * BR05 – Restrechnung (Nachricht 16).
 *
 * Wortlaut: "Die Restrechnung ueber 70 % des Auftragswerts wird spaetestens 14 Tage vor der
 * Veranstaltung versendet. Der tatsaechliche Zahlungstermin ist nicht abschliessend geklaert."
 *
 * BR05 betrifft ausdruecklich den VERSAND, nicht den Zahlungseingang. Deshalb wird nur das
 * tatsaechliche Versanddatum einer festgeschriebenen Restrechnung geprueft. Ein Entwurf
 * erfuellt BR05 nicht, eine festgeschriebene Restrechnung ohne Versanddatum ebenfalls nicht.
 * Zukuenftige Versanddaten zaehlen nicht. Der Versand am Stichtag ist fristgerecht.
 */

export const RESTRECHNUNG_TAGE_VOR_EVENT = 14;
export const RESTRECHNUNG_PROZENT = 0.7;

export type Br05Status =
  | "KEIN_DATUM"
  | "INAKTIV"
  | "LAEUFT"
  | "FRISTGERECHT"
  | "FEHLT"
  | "NICHT_VERSENDET"
  | "VERSPAETET";

export type Br05Uebersicht = {
  status: Br05Status;
  stichtag: Date | null;
  tageBisStichtag: number | null;
  versandAm: Date | null;
  restRechnungId: string | null;
  warnungAktiv: boolean;
  historisch: boolean;
};

/** Stichtag = Veranstaltungsdatum minus 14 Kalendertage (Europe/Berlin, UTC-Mitternacht). */
export function restrechnungsStichtag(datum: Date | string): Date {
  return subtractDays(toStartOfDay(new Date(datum)), RESTRECHNUNG_TAGE_VOR_EVENT);
}

/** Regulaerer Restrechnungsbetrag: 70 % des Auftragswerts, auf Cent gerundet. */
export function regulaererRestbetragCent(auftragswertCent: number | null | undefined): number | null {
  if (auftragswertCent === null || auftragswertCent === undefined) return null;
  if (!Number.isFinite(auftragswertCent) || auftragswertCent <= 0) return null;
  return Math.round(auftragswertCent * RESTRECHNUNG_PROZENT);
}

export function berechneBr05(input: {
  datum: Date | string | null | undefined;
  veranstaltungsstatus: string;
  angebotsstatus: string;
  rechnungen: RechnungBasis[];
  heute?: Date;
}): Br05Uebersicht {
  const heute = input.heute ?? new Date();
  const historisch = input.veranstaltungsstatus === "DURCHGEFUEHRT";
  const inaktiv =
    input.veranstaltungsstatus === "ABGESAGT" ||
    (input.veranstaltungsstatus === "GEPLANT" && input.angebotsstatus === "ABGELEHNT");

  if (!input.datum) {
    return { status: "KEIN_DATUM", stichtag: null, tageBisStichtag: null, versandAm: null, restRechnungId: null, warnungAktiv: false, historisch };
  }

  const stichtag = restrechnungsStichtag(input.datum);
  const tageBisStichtag = kalenderTageZwischen(stichtag, heute);

  if (inaktiv) {
    return { status: "INAKTIV", stichtag, tageBisStichtag, versandAm: null, restRechnungId: null, warnungAktiv: false, historisch };
  }

  const restRechnungen = input.rechnungen.filter((r) => r.richtung === "AUSGANG" && r.art === "REST");
  const festgeschrieben = restRechnungen.filter((r) => r.status === "FESTGESCHRIEBEN");
  const versendete = festgeschrieben
    .filter((r) => r.versandAm && !istZukunftsDatum(r.versandAm, heute))
    .map((r) => ({ rechnung: r, versandAm: new Date(r.versandAm as Date | string) }))
    .sort((a, b) => a.versandAm.getTime() - b.versandAm.getTime());

  const fristgerecht = versendete.find((eintrag) => kalenderTageZwischen(eintrag.versandAm, stichtag) <= 0);
  if (fristgerecht) {
    return {
      status: "FRISTGERECHT",
      stichtag,
      tageBisStichtag,
      versandAm: fristgerecht.versandAm,
      restRechnungId: fristgerecht.rechnung.id,
      warnungAktiv: false,
      historisch,
    };
  }

  if (tageBisStichtag >= 0) {
    return { status: "LAEUFT", stichtag, tageBisStichtag, versandAm: null, restRechnungId: null, warnungAktiv: false, historisch };
  }

  // Frist ist verstrichen.
  if (restRechnungen.length === 0) {
    return { status: "FEHLT", stichtag, tageBisStichtag, versandAm: null, restRechnungId: null, warnungAktiv: !historisch, historisch };
  }
  if (versendete.length > 0) {
    const letzte = versendete[versendete.length - 1];
    return {
      status: "VERSPAETET",
      stichtag,
      tageBisStichtag,
      versandAm: letzte.versandAm,
      restRechnungId: letzte.rechnung.id,
      warnungAktiv: !historisch,
      historisch,
    };
  }
  return { status: "NICHT_VERSENDET", stichtag, tageBisStichtag, versandAm: null, restRechnungId: null, warnungAktiv: !historisch, historisch };
}

export type RestbetragHinweise = {
  regulaerCent: number | null;
  fakturiertCent: number;
  nichtFakturiertCent: number | null;
};

/**
 * Hinweise zum Restrechnungsbetrag. Regulaer sind 70 % des Auftragswerts; abweichend ist der
 * noch nicht in Rechnung gestellte Auftragswert. Die Restrechnung ist NICHT automatisch der
 * offene Zahlungsbetrag. Abweichungen muss der Nutzer ausdruecklich bestaetigen.
 */
export function berechneRestbetragHinweise(input: {
  auftragswertCent: number | null | undefined;
  rechnungen: RechnungBasis[];
}): RestbetragHinweise {
  const fakturiertCent = input.rechnungen
    .filter((r) => r.richtung === "AUSGANG" && r.status === "FESTGESCHRIEBEN")
    .reduce((summe, r) => summe + (Number.isFinite(r.betragCent) ? r.betragCent : 0), 0);
  const regulaerCent = regulaererRestbetragCent(input.auftragswertCent);
  const auftragswert =
    input.auftragswertCent && Number.isFinite(input.auftragswertCent) && input.auftragswertCent > 0
      ? input.auftragswertCent
      : null;
  const nichtFakturiertCent = auftragswert === null ? null : Math.max(0, auftragswert - fakturiertCent);
  return { regulaerCent, fakturiertCent, nichtFakturiertCent };
}

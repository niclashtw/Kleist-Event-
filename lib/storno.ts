import { prisma } from "./prisma";
import { kalenderTageZwischen } from "./format";

/**
 * Fachlogik zu Veranstaltungsstornierungen (F-010).
 *
 * Eine Absage wird als eindeutig identifizierbarer `StornoVorgang` dokumentiert. Der
 * Veranstaltungsstatus bleibt ausschließlich ABGESAGT (kein zweiter Status). Eine Absage
 * storniert niemals automatisch Verträge, Rechnungen oder Zahlungen.
 *
 * Die rechnerische Gebührenorientierung ist ausdrücklich unverbindlich und nur bei eindeutig
 * auswertbaren Vertragsbedingungen möglich. Bei fehlenden oder mehrdeutigen Grundlagen wird
 * keine Zahl berechnet.
 */

export type StornoStufeEingabe = {
  id: string;
  bezeichnung: string | null;
  fristTage: number | null;
  gebuehrProzent: number | null;
  gebuehrCent: number | null;
  bezugsgroesse: string | null;
};

export type OrientierungStatus = "KEINE_GRUNDLAGE" | "MEHRDEUTIG" | "ORIENTIERUNG";

export type GebuehrOrientierung = {
  status: OrientierungStatus;
  stufeId: string | null;
  stufeBezeichnung: string | null;
  gebuehrCent: number | null;
  bezugsbasisCent: number | null;
  bezugsbasisLabel: string | null;
  hinweis: string;
};

const HINWEIS_ORIENTIERUNG =
  "Unverbindliche rechnerische Orientierung auf Basis der dokumentierten Stornostufe – keine verbindliche oder rechtliche Aussage.";

/**
 * Ordnet eine Bezugsgröße einer konkreten Basis zu. Unbekannte oder unklare Bezugsgrößen führen
 * zu null (keine Berechnung). Die Zuordnung ist bewusst konservativ.
 */
function basisFuerBezugsgroesse(
  bezugsgroesse: string | null,
  kontext: { vertragswertCent: number | null; buchungswertCent: number | null; veranstaltungswertCent: number | null },
): { cent: number | null; label: string } | null {
  const wert = (bezugsgroesse ?? "").trim().toLowerCase();
  if (!wert || wert.includes("vertrag")) {
    return kontext.vertragswertCent !== null
      ? { cent: kontext.vertragswertCent, label: "Vertragswert" }
      : kontext.buchungswertCent !== null
        ? { cent: kontext.buchungswertCent, label: "Buchungswert" }
        : null;
  }
  if (wert.includes("buchung")) {
    return kontext.buchungswertCent !== null ? { cent: kontext.buchungswertCent, label: "Buchungswert" } : null;
  }
  if (wert.includes("veranstaltung") || wert.includes("auftrag") || wert.includes("budget") || wert.includes("gesamt")) {
    return kontext.veranstaltungswertCent !== null
      ? { cent: kontext.veranstaltungswertCent, label: "Auftragswert der Veranstaltung" }
      : null;
  }
  return null;
}

/**
 * Ermittelt eine unverbindliche Gebührenorientierung aus dokumentierten Stornostufen.
 * Es wird nur dann gerechnet, wenn genau eine eindeutig anwendbare Stufe vorliegt.
 */
export function ermittleGebuehrOrientierung(input: {
  stufen: StornoStufeEingabe[];
  abgesagtAm: Date | null;
  veranstaltungsdatum: Date | null;
  vertragswertCent: number | null;
  buchungswertCent: number | null;
  veranstaltungswertCent: number | null;
}): GebuehrOrientierung {
  const leer: GebuehrOrientierung = {
    status: "KEINE_GRUNDLAGE",
    stufeId: null,
    stufeBezeichnung: null,
    gebuehrCent: null,
    bezugsbasisCent: null,
    bezugsbasisLabel: null,
    hinweis: "Keine eindeutig auswertbare Stornostufe dokumentiert.",
  };

  if (!input.abgesagtAm || !input.veranstaltungsdatum) {
    return { ...leer, hinweis: "Absagezeitpunkt oder Veranstaltungsdatum fehlt – keine Berechnung möglich." };
  }
  if (input.stufen.length === 0) return leer;

  const tageBisEvent = kalenderTageZwischen(input.veranstaltungsdatum, input.abgesagtAm);
  const anwendbar = input.stufen
    .filter((stufe) => stufe.fristTage !== null)
    .filter((stufe) => tageBisEvent <= (stufe.fristTage as number));

  if (anwendbar.length === 0) {
    return { ...leer, hinweis: "Zum tatsächlichen Absagezeitpunkt greift keine dokumentierte Stufe." };
  }

  const kleinstesFrist = Math.min(...anwendbar.map((stufe) => stufe.fristTage as number));
  const eindeutige = anwendbar.filter((stufe) => stufe.fristTage === kleinstesFrist);
  if (eindeutige.length !== 1) {
    return {
      ...leer,
      status: "MEHRDEUTIG",
      hinweis: "Mehrere Stufen greifen gleichzeitig – keine eindeutige Berechnung möglich.",
    };
  }

  const stufe = eindeutige[0];
  if (stufe.gebuehrProzent !== null && stufe.gebuehrCent !== null) {
    return {
      ...leer,
      status: "MEHRDEUTIG",
      stufeId: stufe.id,
      stufeBezeichnung: stufe.bezeichnung,
      hinweis: "Die Stufe nennt Prozent und Festbetrag gleichzeitig – keine eindeutige Berechnung möglich.",
    };
  }

  if (stufe.gebuehrCent !== null) {
    return {
      status: "ORIENTIERUNG",
      stufeId: stufe.id,
      stufeBezeichnung: stufe.bezeichnung,
      gebuehrCent: stufe.gebuehrCent,
      bezugsbasisCent: null,
      bezugsbasisLabel: "Festbetrag",
      hinweis: HINWEIS_ORIENTIERUNG,
    };
  }

  if (stufe.gebuehrProzent !== null) {
    const basis = basisFuerBezugsgroesse(stufe.bezugsgroesse, input);
    if (!basis || basis.cent === null) {
      return {
        ...leer,
        status: "MEHRDEUTIG",
        stufeId: stufe.id,
        stufeBezeichnung: stufe.bezeichnung,
        hinweis: "Bezugsgröße der prozentualen Gebühr ist unklar oder nicht verfügbar – keine Berechnung möglich.",
      };
    }
    return {
      status: "ORIENTIERUNG",
      stufeId: stufe.id,
      stufeBezeichnung: stufe.bezeichnung,
      gebuehrCent: Math.round((basis.cent * stufe.gebuehrProzent) / 100),
      bezugsbasisCent: basis.cent,
      bezugsbasisLabel: basis.label,
      hinweis: HINWEIS_ORIENTIERUNG,
    };
  }

  return { ...leer, stufeId: stufe.id, stufeBezeichnung: stufe.bezeichnung };
}

export type ChecklistenFortschritt = {
  gesamt: number;
  erledigt: number;
  offen: number;
  prozent: number;
};

/** Fortschritt der Stornierungscheckliste aus den zugeordneten Aufgaben. */
export function berechneChecklistenFortschritt(
  aufgaben: Array<{ erledigt: boolean }>,
): ChecklistenFortschritt {
  const gesamt = aufgaben.length;
  const erledigt = aufgaben.filter((aufgabe) => aufgabe.erledigt).length;
  const offen = gesamt - erledigt;
  const prozent = gesamt === 0 ? 0 : Math.round((erledigt / gesamt) * 100);
  return { gesamt, erledigt, offen, prozent };
}

export type StornoFinanzuebersicht = {
  stornogebuehrenMoeglichCent: number;
  stornogebuehrenVereinbartCent: number;
  rueckzahlungenMoeglichCent: number;
  rueckzahlungenVereinbartCent: number;
  sonstigeCent: number;
  ungeklaerteCent: number;
};

function summe<T>(liste: T[], wert: (eintrag: T) => number): number {
  return liste.reduce((gesamt, eintrag) => gesamt + (Number.isFinite(wert(eintrag)) ? wert(eintrag) : 0), 0);
}

/**
 * Fasst Storno-Positionen zusammen. Es werden keine Kosten doppelt gezählt und keine
 * ursprünglichen Vertragskosten verrechnet – die Beträge bleiben getrennt und unverbindlich.
 */
export function berechneStornoFinanzuebersicht(
  positionen: Array<{ richtung: string; status: string; betragCent: number }>,
): StornoFinanzuebersicht {
  const gebuehren = positionen.filter((p) => p.richtung === "STORNOGEBUEHR_DIENSTLEISTER");
  const rueckzahlungen = positionen.filter((p) => p.richtung === "RUECKZAHLUNG_KUNDE");
  return {
    stornogebuehrenMoeglichCent: summe(gebuehren.filter((p) => p.status === "GESCHAETZT"), (p) => p.betragCent),
    stornogebuehrenVereinbartCent: summe(gebuehren.filter((p) => p.status === "VEREINBART"), (p) => p.betragCent),
    rueckzahlungenMoeglichCent: summe(rueckzahlungen.filter((p) => p.status === "GESCHAETZT"), (p) => p.betragCent),
    rueckzahlungenVereinbartCent: summe(rueckzahlungen.filter((p) => p.status === "VEREINBART"), (p) => p.betragCent),
    sonstigeCent: summe(positionen.filter((p) => p.richtung === "SONSTIGES"), (p) => p.betragCent),
    ungeklaerteCent: summe(positionen.filter((p) => p.status === "UNGEPRUEFT"), (p) => p.betragCent),
  };
}

export type StornoBuchungAnzeige = {
  id: string;
  buchungId: string;
  bearbeitungsstatus: string;
  kontaktAm: Date | null;
  geklaertAm: Date | null;
  vertragId: string | null;
  notiz: string | null;
  leistung: string;
  buchungsstatus: string;
  dienstleister: string;
  verbindlichCent: number;
};

/** Lädt den aktiven Stornierungsvorgang einer Veranstaltung (falls vorhanden). */
export async function ladeAktivenVorgang(veranstaltungId: string) {
  return prisma.stornoVorgang.findFirst({
    where: { veranstaltungId, aufgehobenAm: null },
    orderBy: { erstelltAm: "desc" },
  });
}

/** Anzahl laufender Stornierungsvorgänge (aktive Absagen) für das Dashboard. */
export async function zaehleLaufendeStornoVorgaenge(): Promise<number> {
  return prisma.stornoVorgang.count({
    where: { aufgehobenAm: null, veranstaltung: { veranstaltungsstatus: "ABGESAGT" } },
  });
}

/** Lädt aktive und historische Stornierungsvorgänge einer Veranstaltung samt Beziehungen. */
export async function ladeStornoProzess(veranstaltungId: string) {
  const vorgaenge = await prisma.stornoVorgang.findMany({
    where: { veranstaltungId },
    orderBy: { erstelltAm: "desc" },
    include: {
      aufgaben: { orderBy: { erstelltAm: "asc" } },
      buchungen: {
        orderBy: { erstelltAm: "asc" },
        include: {
          buchung: {
            select: { id: true, leistung: true, status: true, dienstleister: { select: { firma: true } } },
          },
        },
      },
      positionen: {
        orderBy: { erstelltAm: "asc" },
        include: {
          buchung: { select: { id: true, leistung: true } },
          rechnung: { select: { id: true, rechnungsnummer: true, betragCent: true } },
        },
      },
    },
  });

  return {
    aktiv: vorgaenge.find((vorgang) => vorgang.aufgehobenAm === null) ?? null,
    historisch: vorgaenge.filter((vorgang) => vorgang.aufgehobenAm !== null),
  };
}

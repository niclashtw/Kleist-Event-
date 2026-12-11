import { parseEuroToCents } from "./money";
import {
  berlinerWanduhrZuUtc,
  deutscherKalendertag,
  isValidDateInput,
  isValidTimeInput,
  istZukunftsDatum,
  parseDateInput,
  parseTimeInput,
} from "./format";
import {
  ANGEBOTSSTATUS,
  ANZAHLUNGSSTATUS,
  BUCHUNGSSTATUS,
  KUNDENTYPEN,
  VERANSTALTUNGSARTEN,
  VERANSTALTUNGSSTATUS,
  istGueltigeRechnungsart,
  istGueltigeRechnungsrichtung,
  istGueltigeStornoPositionRichtung,
  istGueltigerStornoPositionStatus,
  istGueltigerAenderungBuchungStatus,
  istGueltigerStornoBuchungStatus,
  istGueltigerVertragsstatus,
} from "./options";
import { pruefeRechnungsKonsistenz } from "./rechnungen";
import type { Errors } from "./forms";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export type KundeInput = {
  name: string;
  email: string;
  kundentyp: string;
};

export function validateKunde(input: KundeInput): Errors {
  const errors: Errors = {};

  if (!input.name.trim()) {
    errors.name = "Bitte einen Namen oder eine Firma angeben.";
  }

  if (input.email.trim() && !EMAIL_PATTERN.test(input.email.trim())) {
    errors.email = "Bitte eine gültige E-Mail-Adresse angeben.";
  }

  if (input.kundentyp && !KUNDENTYPEN.some((option) => option.value === input.kundentyp)) {
    errors.kundentyp = "Bitte einen gültigen Kundentyp wählen.";
  }

  return errors;
}

export type VeranstaltungInput = {
  bezeichnung: string;
  kundeId: string;
  datum: string;
  teilnehmerzahl: string;
  budget: string;
  angebotsstatus: string;
  veranstaltungsstatus: string;
  anzahlungsstatus: string;
};

export function validateVeranstaltung(input: VeranstaltungInput): Errors {
  const errors: Errors = {};

  if (!input.bezeichnung.trim()) {
    errors.bezeichnung = "Bitte eine Bezeichnung angeben.";
  }

  if (!input.kundeId.trim()) {
    errors.kundeId = "Bitte einen Kunden auswählen.";
  }

  if (input.datum.trim() && !isValidDateInput(input.datum)) {
    errors.datum = "Bitte ein gültiges Datum wählen.";
  }

  if (input.teilnehmerzahl.trim()) {
    const teilnehmer = Number(input.teilnehmerzahl);
    if (!Number.isInteger(teilnehmer) || teilnehmer <= 0) {
      errors.teilnehmerzahl = "Bitte eine ganze Zahl größer 0 angeben.";
    }
  }

  if (input.budget.trim()) {
    const cents = parseEuroToCents(input.budget);
    if (cents === null || Number.isNaN(cents)) {
      errors.budget = "Bitte einen gültigen Betrag angeben, z. B. 12500,00.";
    } else if (cents < 0) {
      errors.budget = "Das Budget darf nicht negativ sein.";
    }
  }

  if (input.angebotsstatus && !ANGEBOTSSTATUS.some((option) => option.value === input.angebotsstatus)) {
    errors.angebotsstatus = "Bitte einen gültigen Status wählen.";
  }

  if (
    input.veranstaltungsstatus &&
    !VERANSTALTUNGSSTATUS.some((option) => option.value === input.veranstaltungsstatus)
  ) {
    errors.veranstaltungsstatus = "Bitte einen gültigen Status wählen.";
  }

  if (input.anzahlungsstatus && !ANZAHLUNGSSTATUS.some((option) => option.value === input.anzahlungsstatus)) {
    errors.anzahlungsstatus = "Bitte einen gültigen Status wählen.";
  }

  return errors;
}

export function hasErrors(errors: Errors): boolean {
  return Object.keys(errors).length > 0;
}

export type DienstleisterInput = {
  firma: string;
  email: string;
  zuverlaessigkeit: string;
};

export function validateDienstleister(input: DienstleisterInput): Errors {
  const errors: Errors = {};

  if (!input.firma.trim()) {
    errors.firma = "Bitte eine Firma oder einen Namen angeben.";
  }

  if (input.email.trim() && !EMAIL_PATTERN.test(input.email.trim())) {
    errors.email = "Bitte eine gültige E-Mail-Adresse angeben.";
  }

  if (input.zuverlaessigkeit.trim()) {
    const wert = Number(input.zuverlaessigkeit);
    if (!Number.isInteger(wert) || wert < 1 || wert > 5) {
      errors.zuverlaessigkeit = "Bitte einen Wert von 1 bis 5 wählen.";
    }
  }

  return errors;
}

export type BuchungInput = {
  leistung: string;
  dienstleisterId: string;
  veranstaltungId: string;
  geplant: string;
  status: string;
};

export function validateBuchung(input: BuchungInput): Errors {
  const errors: Errors = {};

  if (!input.leistung.trim()) {
    errors.leistung = "Bitte die angefragte Leistung angeben.";
  }

  if (!input.dienstleisterId.trim()) {
    errors.dienstleisterId = "Bitte einen Dienstleister auswählen.";
  }

  if (!input.veranstaltungId.trim()) {
    errors.veranstaltungId = "Die Buchung braucht eine Veranstaltung.";
  }

  if (input.geplant.trim()) {
    const cents = parseEuroToCents(input.geplant);
    if (cents === null || Number.isNaN(cents)) {
      errors.geplant = "Bitte einen gültigen Betrag angeben, z. B. 12500,00.";
    } else if (cents < 0) {
      errors.geplant = "Die geplanten Kosten dürfen nicht negativ sein.";
    }
  }

  // Gültiger Statuswert. Ob ein Statuswechsel erlaubt ist (BR01/BR02), prüft die
  // Server-Action, weil das von der Anzahlung und der Bestätigungsgrundlage abhängt.
  if (input.status && !BUCHUNGSSTATUS.some((option) => option.value === input.status)) {
    errors.status = "Bitte einen gültigen Status wählen.";
  }

  return errors;
}

export type AnzahlungInput = {
  veranstaltungId: string;
  betrag: string;
  eingangAm: string;
  notiz?: string;
};

export function validateAnzahlung(input: AnzahlungInput, heute: Date = new Date()): Errors {
  const errors: Errors = {};

  if (!input.veranstaltungId.trim()) {
    errors.veranstaltungId = "Die Anzahlung braucht eine Veranstaltung.";
  }

  const cents = parseEuroToCents(input.betrag);
  if (cents === null) {
    errors.betrag = "Bitte den eingegangenen Betrag angeben.";
  } else if (Number.isNaN(cents)) {
    errors.betrag = "Bitte einen gültigen Betrag angeben, z. B. 3750,00.";
  } else if (cents <= 0) {
    errors.betrag = "Der Betrag muss größer als 0 sein.";
  }

  if (!input.eingangAm.trim()) {
    errors.eingangAm = "Bitte das Datum des Zahlungseingangs angeben.";
  } else if (!isValidDateInput(input.eingangAm)) {
    errors.eingangAm = "Bitte ein gültiges Datum wählen.";
  } else if (istZukunftsDatum(input.eingangAm, heute)) {
    errors.eingangAm = "Der Zahlungseingang darf nicht in der Zukunft liegen. Bitte ein Datum bis heute wählen.";
  }

  return errors;
}

export type RisikoakzeptanzInput = {
  bestaetigung: string;
  begruendung: string;
};

/**
 * Prueft die bewusste Risikoakzeptanz: ausdrueckliche Bestaetigung und eine kurze,
 * verpflichtende Begruendung. Die Buchung selbst bleibt unverbindlich.
 */
export function validateRisikoakzeptanz(input: RisikoakzeptanzInput): Errors {
  const errors: Errors = {};

  if (input.bestaetigung !== "on") {
    errors.bestaetigung = "Bitte die bewusste Risikoakzeptanz ausdrücklich bestätigen.";
  }

  const begruendung = input.begruendung.trim();
  if (begruendung.length < 3) {
    errors.begruendung = "Bitte eine kurze Begründung angeben (mindestens 3 Zeichen).";
  }

  return errors;
}

export const AUFGABE_BEZEICHNUNG_MAX = 200;
export const AUFGABE_BESCHREIBUNG_MAX = 2000;

export type AufgabeInput = {
  bezeichnung: string;
  beschreibung: string;
  faelligkeit: string;
  veranstaltungId: string;
};

/**
 * Validiert eine Aufgabe: Pflichtbezeichnung (nicht leer, begrenzte Laenge), optionale
 * Beschreibung und ein optionales, aber gueltiges Faelligkeitsdatum. Ob die Veranstaltung
 * existiert, prueft die Server-Action (Datenbankzugriff).
 */
export function validateAufgabe(input: AufgabeInput): Errors {
  const errors: Errors = {};

  const bezeichnung = input.bezeichnung.trim();
  if (!bezeichnung) {
    errors.bezeichnung = "Bitte eine Aufgabenbezeichnung angeben.";
  } else if (bezeichnung.length > AUFGABE_BEZEICHNUNG_MAX) {
    errors.bezeichnung = `Die Bezeichnung darf höchstens ${AUFGABE_BEZEICHNUNG_MAX} Zeichen enthalten.`;
  }

  if (input.beschreibung.trim().length > AUFGABE_BESCHREIBUNG_MAX) {
    errors.beschreibung = `Die Beschreibung darf höchstens ${AUFGABE_BESCHREIBUNG_MAX} Zeichen enthalten.`;
  }

  if (input.faelligkeit.trim() && !isValidDateInput(input.faelligkeit)) {
    errors.faelligkeit = "Bitte ein gültiges Fälligkeitsdatum wählen.";
  }

  if (!input.veranstaltungId.trim()) {
    errors.veranstaltungId = "Bitte eine Veranstaltung auswählen.";
  }

  return errors;
}

export const TERMIN_BEZEICHNUNG_MAX = 200;
export const TERMIN_BESCHREIBUNG_MAX = 2000;
export const TERMIN_ORT_MAX = 200;

export type TerminInput = {
  bezeichnung: string;
  beschreibung: string;
  datum: string;
  beginn: string;
  ende: string;
  ueberMitternacht: string;
  ort: string;
  veranstaltungId: string;
};

/**
 * Validiert einen Termin. Bezeichnung, Datum und Beginn sind Pflicht, Ende/Ort/Beschreibung
 * optional. Bei angegebener Endzeit muss sie nach dem Beginn liegen; die Option "endet am
 * naechsten Tag" erlaubt bewusst eine Endzeit vor dem Beginn (Termin ueber Mitternacht).
 * Nicht existierende lokale Uhrzeiten (Sommerzeitluecke) werden abgelehnt. Ob die Veranstaltung
 * existiert, prueft die Server-Action (Datenbankzugriff).
 */
export function validateTermin(input: TerminInput): Errors {
  const errors: Errors = {};

  const bezeichnung = input.bezeichnung.trim();
  if (!bezeichnung) {
    errors.bezeichnung = "Bitte eine Terminbezeichnung angeben.";
  } else if (bezeichnung.length > TERMIN_BEZEICHNUNG_MAX) {
    errors.bezeichnung = `Die Bezeichnung darf höchstens ${TERMIN_BEZEICHNUNG_MAX} Zeichen enthalten.`;
  }

  if (input.beschreibung.trim().length > TERMIN_BESCHREIBUNG_MAX) {
    errors.beschreibung = `Die Beschreibung darf höchstens ${TERMIN_BESCHREIBUNG_MAX} Zeichen enthalten.`;
  }

  if (input.ort.trim().length > TERMIN_ORT_MAX) {
    errors.ort = `Der Ort darf höchstens ${TERMIN_ORT_MAX} Zeichen enthalten.`;
  }

  if (!input.datum.trim()) {
    errors.datum = "Bitte ein Datum wählen.";
  } else if (!isValidDateInput(input.datum)) {
    errors.datum = "Bitte ein gültiges Datum wählen.";
  }

  const datum = parseDateInput(input.datum);

  if (!input.beginn.trim()) {
    errors.beginn = "Bitte eine Beginnzeit angeben.";
  } else if (!isValidTimeInput(input.beginn)) {
    errors.beginn = "Bitte eine gültige Uhrzeit im Format HH:mm angeben.";
  } else if (datum && !uhrzeitExistiert(datum, parseTimeInput(input.beginn)!)) {
    errors.beginn = "Diese Uhrzeit existiert am gewählten Datum nicht (Zeitumstellung). Bitte eine andere Uhrzeit wählen.";
  }

  const beginnMinuten = parseTimeInput(input.beginn);
  const ueberMitternacht = input.ueberMitternacht === "on" || input.ueberMitternacht === "1";

  if (input.ende.trim()) {
    if (!isValidTimeInput(input.ende)) {
      errors.ende = "Bitte eine gültige Uhrzeit im Format HH:mm angeben.";
    } else {
      const endeMinuten = parseTimeInput(input.ende)!;
      if (datum && !uhrzeitExistiert(datum, endeMinuten, ueberMitternacht ? 1 : 0)) {
        errors.ende = "Diese Uhrzeit existiert am gewählten Datum nicht (Zeitumstellung). Bitte eine andere Uhrzeit wählen.";
      } else if (
        beginnMinuten !== null &&
        !ueberMitternacht &&
        endeMinuten <= beginnMinuten
      ) {
        errors.ende = "Die Endzeit muss nach der Beginnzeit liegen. Für Termine über Mitternacht bitte „Endet am nächsten Tag“ wählen.";
      }
    }
  }

  if (!input.veranstaltungId.trim()) {
    errors.veranstaltungId = "Bitte eine Veranstaltung auswählen.";
  }

  return errors;
}

/** Prueft, ob eine lokale Berliner Uhrzeit am Kalendertag existiert (mit optionalem Tagesversatz). */
function uhrzeitExistiert(datum: Date, minuten: number, tagesversatz = 0): boolean {
  const { jahr, monat, tag } = deutscherKalendertag(datum);
  const basis = new Date(Date.UTC(jahr, monat - 1, tag + tagesversatz));
  return berlinerWanduhrZuUtc(
    basis.getUTCFullYear(),
    basis.getUTCMonth() + 1,
    basis.getUTCDate(),
    Math.floor(minuten / 60),
    minuten % 60,
  ).ok;
}

// --- F-008: Vertraege, Nachträge und Stornostufen ---

export const VERTRAG_BEZEICHNUNG_MAX = 200;
export const VERTRAG_REFERENZ_MAX = 120;
export const VERTRAG_BESCHREIBUNG_MAX = 4000;
export const VERTRAG_STORNO_MAX = 4000;

export type VertragInput = {
  bezeichnung: string;
  referenz: string;
  status: string;
  vertragsdatum: string;
  unterzeichnungsdatum: string;
  urspruenglich: string;
  beschreibung: string;
  stornobedingungen: string;
  buchungId: string;
};

/**
 * Validiert einen Vertrag. Bezeichnung und Buchung sind Pflicht. Bei Status "Unterzeichnet"
 * ist ein gueltiges Unterzeichnungsdatum erforderlich; der Statuswechsel zu "Unterzeichnet"
 * ist damit stets ein bewusster, dokumentierter Vorgang.
 */
export function validateVertrag(input: VertragInput): Errors {
  const errors: Errors = {};

  const bezeichnung = input.bezeichnung.trim();
  if (!bezeichnung) {
    errors.bezeichnung = "Bitte eine Vertragsbezeichnung angeben.";
  } else if (bezeichnung.length > VERTRAG_BEZEICHNUNG_MAX) {
    errors.bezeichnung = `Die Bezeichnung darf höchstens ${VERTRAG_BEZEICHNUNG_MAX} Zeichen enthalten.`;
  }

  if (input.referenz.trim().length > VERTRAG_REFERENZ_MAX) {
    errors.referenz = `Die Referenz darf höchstens ${VERTRAG_REFERENZ_MAX} Zeichen enthalten.`;
  }

  if (input.beschreibung.trim().length > VERTRAG_BESCHREIBUNG_MAX) {
    errors.beschreibung = `Die Beschreibung darf höchstens ${VERTRAG_BESCHREIBUNG_MAX} Zeichen enthalten.`;
  }

  if (input.stornobedingungen.trim().length > VERTRAG_STORNO_MAX) {
    errors.stornobedingungen = `Die Stornobedingungen dürfen höchstens ${VERTRAG_STORNO_MAX} Zeichen enthalten.`;
  }

  if (!istGueltigerVertragsstatus(input.status)) {
    errors.status = "Bitte einen gültigen Vertragsstatus wählen.";
  }

  if (input.vertragsdatum.trim() && !isValidDateInput(input.vertragsdatum)) {
    errors.vertragsdatum = "Bitte ein gültiges Vertragsdatum wählen.";
  }

  if (input.unterzeichnungsdatum.trim() && !isValidDateInput(input.unterzeichnungsdatum)) {
    errors.unterzeichnungsdatum = "Bitte ein gültiges Unterzeichnungsdatum wählen.";
  } else if (input.status === "UNTERSCHRIEBEN" && !input.unterzeichnungsdatum.trim()) {
    errors.unterzeichnungsdatum = "Für einen unterzeichneten Vertrag wird das Unterzeichnungsdatum benötigt.";
  }

  if (input.urspruenglich.trim()) {
    const cents = parseEuroToCents(input.urspruenglich);
    if (cents === null || Number.isNaN(cents)) {
      errors.urspruenglich = "Bitte einen gültigen Betrag angeben, z. B. 12500,00.";
    } else if (cents < 0) {
      errors.urspruenglich = "Der Vertragswert darf nicht negativ sein.";
    }
  }

  if (!input.buchungId.trim()) {
    errors.buchungId = "Der Vertrag braucht eine Dienstleisterbuchung.";
  }

  return errors;
}

export const NACHTRAG_BEZEICHNUNG_MAX = 200;
export const NACHTRAG_BESCHREIBUNG_MAX = 4000;

export type NachtragInput = {
  vertragId: string;
  bezeichnung: string;
  beschreibung: string;
  datum: string;
  aenderung: string;
  stornobedingungen: string;
};

/** Validiert einen Nachtrag. Der Änderungsbetrag darf positiv, negativ oder 0 sein. */
export function validateNachtrag(input: NachtragInput): Errors {
  const errors: Errors = {};

  const bezeichnung = input.bezeichnung.trim();
  if (!bezeichnung) {
    errors.bezeichnung = "Bitte eine Bezeichnung für den Nachtrag angeben.";
  } else if (bezeichnung.length > NACHTRAG_BEZEICHNUNG_MAX) {
    errors.bezeichnung = `Die Bezeichnung darf höchstens ${NACHTRAG_BEZEICHNUNG_MAX} Zeichen enthalten.`;
  }

  if (input.beschreibung.trim().length > NACHTRAG_BESCHREIBUNG_MAX) {
    errors.beschreibung = `Die Beschreibung darf höchstens ${NACHTRAG_BESCHREIBUNG_MAX} Zeichen enthalten.`;
  }

  if (input.stornobedingungen.trim().length > VERTRAG_STORNO_MAX) {
    errors.stornobedingungen = `Die Stornobedingungen dürfen höchstens ${VERTRAG_STORNO_MAX} Zeichen enthalten.`;
  }

  if (input.datum.trim() && !isValidDateInput(input.datum)) {
    errors.datum = "Bitte ein gültiges Nachtragsdatum wählen.";
  }

  if (input.aenderung.trim()) {
    const cents = parseEuroToCents(input.aenderung);
    if (cents === null || Number.isNaN(cents)) {
      errors.aenderung = "Bitte einen gültigen Betrag angeben, z. B. 500,00 oder -250,00.";
    }
  }

  if (!input.vertragId.trim()) {
    errors.vertragId = "Der Nachtrag braucht einen Vertrag.";
  }

  return errors;
}

export type StornoStufeInput = {
  vertragId: string;
  bezeichnung: string;
  fristTage: string;
  gebuehrProzent: string;
  gebuehr: string;
  bezugsgroesse: string;
  beschreibung: string;
};

/** Validiert eine Stornostufe. Alle Felder sind optional; die Server-Action prueft den Vertrag. */
export function validateStornoStufe(input: StornoStufeInput): Errors {
  const errors: Errors = {};

  if (input.bezeichnung.trim().length > VERTRAG_BEZEICHNUNG_MAX) {
    errors.bezeichnung = `Die Bezeichnung darf höchstens ${VERTRAG_BEZEICHNUNG_MAX} Zeichen enthalten.`;
  }

  if (input.beschreibung.trim().length > VERTRAG_BESCHREIBUNG_MAX) {
    errors.beschreibung = `Die Beschreibung darf höchstens ${VERTRAG_BESCHREIBUNG_MAX} Zeichen enthalten.`;
  }

  if (input.fristTage.trim()) {
    const tage = Number(input.fristTage);
    if (!Number.isInteger(tage) || tage < 0) {
      errors.fristTage = "Bitte eine ganze Zahl ab 0 angeben (Tage vor der Veranstaltung).";
    }
  }

  if (input.gebuehrProzent.trim()) {
    const prozent = Number(input.gebuehrProzent);
    if (!Number.isInteger(prozent) || prozent < 0 || prozent > 100) {
      errors.gebuehrProzent = "Bitte einen Prozentwert von 0 bis 100 angeben.";
    }
  }

  if (input.gebuehr.trim()) {
    const cents = parseEuroToCents(input.gebuehr);
    if (cents === null || Number.isNaN(cents)) {
      errors.gebuehr = "Bitte einen gültigen Betrag angeben, z. B. 250,00.";
    } else if (cents < 0) {
      errors.gebuehr = "Die Gebühr darf nicht negativ sein.";
    }
  }

  if (!input.vertragId.trim()) {
    errors.vertragId = "Die Stornostufe braucht einen Vertrag.";
  }

  return errors;
}

export const RECHNUNG_NUMMER_MAX = 60;
export const RECHNUNG_BESCHREIBUNG_MAX = 2000;
export const ZAHLUNG_REFERENZ_MAX = 120;
export const ZAHLUNG_NOTIZ_MAX = 1000;

export type RechnungInput = {
  veranstaltungId: string;
  buchungId: string;
  richtung: string;
  art: string;
  rechnungsnummer: string;
  betrag: string;
  rechnungsdatum: string;
  versandAm: string;
  eingangAm: string;
  faelligkeit: string;
  beschreibung: string;
};

/** Validiert eine Rechnung (Pflichtfelder, Betrag, Datum, Richtung/Art/Buchung-Konsistenz). */
export function validateRechnung(input: RechnungInput): Errors {
  const errors: Errors = {};

  if (!input.veranstaltungId.trim()) {
    errors.veranstaltungId = "Die Rechnung braucht eine Veranstaltung.";
  }

  if (!istGueltigeRechnungsrichtung(input.richtung)) {
    errors.richtung = "Bitte eine gültige Rechnungsrichtung wählen.";
  }
  if (!istGueltigeRechnungsart(input.art)) {
    errors.art = "Bitte eine gültige Rechnungsart wählen.";
  }
  if (!errors.richtung && !errors.art) {
    const konsistenz = pruefeRechnungsKonsistenz({
      richtung: input.richtung,
      art: input.art,
      buchungId: input.buchungId,
    });
    if (konsistenz) errors.buchungId = konsistenz;
  }

  if (!input.betrag.trim()) {
    errors.betrag = "Bitte einen Rechnungsbetrag angeben.";
  } else {
    const cents = parseEuroToCents(input.betrag);
    if (cents === null || Number.isNaN(cents)) {
      errors.betrag = "Bitte einen gültigen Betrag angeben, z. B. 12500,00.";
    } else if (cents <= 0) {
      errors.betrag = "Der Rechnungsbetrag muss größer als 0 sein.";
    }
  }

  if (input.rechnungsnummer.trim().length > RECHNUNG_NUMMER_MAX) {
    errors.rechnungsnummer = `Die Rechnungsnummer darf höchstens ${RECHNUNG_NUMMER_MAX} Zeichen enthalten.`;
  }
  if (input.beschreibung.trim().length > RECHNUNG_BESCHREIBUNG_MAX) {
    errors.beschreibung = `Die Beschreibung darf höchstens ${RECHNUNG_BESCHREIBUNG_MAX} Zeichen enthalten.`;
  }

  if (input.rechnungsdatum.trim() && !isValidDateInput(input.rechnungsdatum)) {
    errors.rechnungsdatum = "Bitte ein gültiges Rechnungsdatum wählen.";
  }
  if (input.versandAm.trim() && !isValidDateInput(input.versandAm)) {
    errors.versandAm = "Bitte ein gültiges Versanddatum wählen.";
  }
  if (input.eingangAm.trim() && !isValidDateInput(input.eingangAm)) {
    errors.eingangAm = "Bitte ein gültiges Eingangsdatum wählen.";
  }
  if (input.faelligkeit.trim() && !isValidDateInput(input.faelligkeit)) {
    errors.faelligkeit = "Bitte ein gültiges Fälligkeitsdatum wählen.";
  }

  return errors;
}

export type ZahlungInput = {
  rechnungId: string;
  betrag: string;
  zahlungsdatum: string;
  referenz: string;
  notiz: string;
};

/**
 * Validiert eine Zahlung. Betraege muessen positiv sein, das Zahlungsdatum darf nicht in der
 * Zukunft liegen (es handelt sich um tatsaechlich erfolgte Zahlungen).
 */
export function validateZahlung(input: ZahlungInput): Errors {
  const errors: Errors = {};

  if (!input.rechnungId.trim()) {
    errors.rechnungId = "Die Zahlung braucht eine Rechnung.";
  }

  if (!input.betrag.trim()) {
    errors.betrag = "Bitte einen Zahlungsbetrag angeben.";
  } else {
    const cents = parseEuroToCents(input.betrag);
    if (cents === null || Number.isNaN(cents)) {
      errors.betrag = "Bitte einen gültigen Betrag angeben, z. B. 500,00.";
    } else if (cents <= 0) {
      errors.betrag = "Der Zahlungsbetrag muss größer als 0 sein.";
    }
  }

  if (!input.zahlungsdatum.trim()) {
    errors.zahlungsdatum = "Bitte das tatsächliche Zahlungsdatum angeben.";
  } else if (!isValidDateInput(input.zahlungsdatum)) {
    errors.zahlungsdatum = "Bitte ein gültiges Zahlungsdatum wählen.";
  } else if (istZukunftsDatum(parseDateInput(input.zahlungsdatum))) {
    errors.zahlungsdatum = "Das Zahlungsdatum darf nicht in der Zukunft liegen.";
  }

  if (input.referenz.trim().length > ZAHLUNG_REFERENZ_MAX) {
    errors.referenz = `Die Referenz darf höchstens ${ZAHLUNG_REFERENZ_MAX} Zeichen enthalten.`;
  }
  if (input.notiz.trim().length > ZAHLUNG_NOTIZ_MAX) {
    errors.notiz = `Die Notiz darf höchstens ${ZAHLUNG_NOTIZ_MAX} Zeichen enthalten.`;
  }

  return errors;
}

// --- F-010: Veranstaltungsänderungen und Stornierungen ---

export const AENDERUNG_GRUND_MAX = 1000;
export const STORNO_GRUND_MAX = 2000;
export const STORNO_POSITION_BESCHREIBUNG_MAX = 2000;
export const STORNO_NOTIZ_MAX = 2000;

export function validateAbsage(input: {
  abgesagtAm: string;
  grund: string;
  bestaetigung: string;
}): Errors {
  const errors: Errors = {};

  if (!input.abgesagtAm.trim() || !isValidDateInput(input.abgesagtAm)) {
    errors.abgesagtAm = "Bitte den tatsächlichen Absagezeitpunkt als gültiges Datum angeben.";
  } else if (istZukunftsDatum(parseDateInput(input.abgesagtAm))) {
    errors.abgesagtAm = "Der Absagezeitpunkt darf nicht in der Zukunft liegen.";
  }

  const grund = input.grund.trim();
  if (!grund) {
    errors.grund = "Bitte einen Absagegrund angeben.";
  } else if (grund.length > STORNO_GRUND_MAX) {
    errors.grund = `Der Absagegrund darf höchstens ${STORNO_GRUND_MAX} Zeichen enthalten.`;
  }

  if (input.bestaetigung !== "1") {
    errors.bestaetigung = "Bitte die Absage ausdrücklich bestätigen.";
  }

  return errors;
}

export function validateWiederaufnahme(input: {
  zielstatus: string;
  bestaetigung: string;
}): Errors {
  const errors: Errors = {};
  if (input.zielstatus !== "GEPLANT" && input.zielstatus !== "BESTAETIGT") {
    errors.zielstatus = "Bitte einen gültigen Zielstatus wählen.";
  }
  if (input.bestaetigung !== "1") {
    errors.bestaetigung = "Bitte die Wiederaufnahme ausdrücklich bestätigen.";
  }
  return errors;
}

export function validateAenderungBuchungStatus(input: { status: string }): Errors {
  const errors: Errors = {};
  if (!istGueltigerAenderungBuchungStatus(input.status)) {
    errors.status = "Bitte einen gültigen Bearbeitungsstand wählen.";
  }
  return errors;
}

export function validateStornoBuchung(input: {
  status: string;
  kontaktAm: string;
  geklaertAm: string;
}): Errors {
  const errors: Errors = {};
  if (!istGueltigerStornoBuchungStatus(input.status)) {
    errors.status = "Bitte einen gültigen Bearbeitungsstand wählen.";
  }
  if (input.kontaktAm.trim() && !isValidDateInput(input.kontaktAm)) {
    errors.kontaktAm = "Bitte ein gültiges Datum wählen.";
  } else if (input.kontaktAm.trim() && istZukunftsDatum(parseDateInput(input.kontaktAm))) {
    errors.kontaktAm = "Der Zeitpunkt der Kontaktaufnahme darf nicht in der Zukunft liegen.";
  }
  if (input.geklaertAm.trim() && !isValidDateInput(input.geklaertAm)) {
    errors.geklaertAm = "Bitte ein gültiges Datum wählen.";
  } else if (input.geklaertAm.trim() && istZukunftsDatum(parseDateInput(input.geklaertAm))) {
    errors.geklaertAm = "Der Klärungszeitpunkt darf nicht in der Zukunft liegen.";
  }
  return errors;
}

export function validateStornoPosition(input: {
  richtung: string;
  status: string;
  betrag: string;
  beschreibung: string;
}): Errors {
  const errors: Errors = {};

  if (!istGueltigeStornoPositionRichtung(input.richtung)) {
    errors.richtung = "Bitte eine gültige Art wählen.";
  }
  if (!istGueltigerStornoPositionStatus(input.status)) {
    errors.status = "Bitte einen gültigen Bearbeitungsstand wählen.";
  }

  const cents = parseEuroToCents(input.betrag);
  if (input.betrag.trim() === "" || cents === null || Number.isNaN(cents)) {
    errors.betrag = "Bitte einen gültigen Betrag angeben, z. B. 2000,00.";
  } else if (cents < 0) {
    errors.betrag = "Der Betrag darf nicht negativ sein.";
  }

  if (input.beschreibung.trim().length > STORNO_POSITION_BESCHREIBUNG_MAX) {
    errors.beschreibung = `Die Beschreibung darf höchstens ${STORNO_POSITION_BESCHREIBUNG_MAX} Zeichen enthalten.`;
  }

  return errors;
}

// --- F-011: Veranstaltungsvorlagen und Erfahrungsnotizen ---

export const VORLAGE_NAME_MAX = 200;
export const VORLAGE_BESCHREIBUNG_MAX = 2000;
export const ERFAHRUNGSNOTIZ_MAX = 4000;

export type VorlageInput = {
  name: string;
  art: string;
  typischeTeilnehmerzahl: string;
  budgetRichtwert: string;
};

/** Validiert die Kopfdaten einer Veranstaltungsvorlage. */
export function validateVorlage(input: VorlageInput): Errors {
  const errors: Errors = {};

  const name = input.name.trim();
  if (!name) {
    errors.name = "Bitte einen Vorlagennamen angeben.";
  } else if (name.length > VORLAGE_NAME_MAX) {
    errors.name = `Der Vorlagenname darf höchstens ${VORLAGE_NAME_MAX} Zeichen enthalten.`;
  }

  if (input.art && !VERANSTALTUNGSARTEN.some((option) => option.value === input.art)) {
    errors.art = "Bitte eine gültige Veranstaltungsart wählen.";
  }

  if (input.typischeTeilnehmerzahl.trim()) {
    const wert = Number(input.typischeTeilnehmerzahl);
    if (!Number.isInteger(wert) || wert <= 0) {
      errors.typischeTeilnehmerzahl = "Bitte eine ganze Zahl größer 0 angeben.";
    }
  }

  if (input.budgetRichtwert.trim()) {
    const cents = parseEuroToCents(input.budgetRichtwert);
    if (cents === null || Number.isNaN(cents)) {
      errors.budgetRichtwert = "Bitte einen gültigen Betrag angeben, z. B. 12500,00.";
    } else if (cents < 0) {
      errors.budgetRichtwert = "Der Budgetrichtwert darf nicht negativ sein.";
    }
  }

  return errors;
}

export type VeranstaltungAusVorlageInput = {
  vorlageId: string;
  kundeId: string;
  bezeichnung: string;
  datum: string;
  teilnehmerzahl: string;
  budget: string;
};

/** Validiert die Eingaben zum Erstellen einer Veranstaltung aus einer Vorlage. */
export function validateVeranstaltungAusVorlage(input: VeranstaltungAusVorlageInput): Errors {
  const errors: Errors = {};

  if (!input.vorlageId.trim()) {
    errors.vorlageId = "Bitte eine Vorlage auswählen.";
  }

  if (!input.kundeId.trim()) {
    errors.kundeId = "Bitte einen Kunden auswählen.";
  }

  if (!input.bezeichnung.trim()) {
    errors.bezeichnung = "Bitte eine Bezeichnung angeben.";
  }

  if (!input.datum.trim()) {
    errors.datum = "Bitte das neue Veranstaltungsdatum angeben.";
  } else if (!isValidDateInput(input.datum)) {
    errors.datum = "Bitte ein gültiges Datum wählen.";
  }

  if (input.teilnehmerzahl.trim()) {
    const wert = Number(input.teilnehmerzahl);
    if (!Number.isInteger(wert) || wert <= 0) {
      errors.teilnehmerzahl = "Bitte eine ganze Zahl größer 0 angeben.";
    }
  }

  if (input.budget.trim()) {
    const cents = parseEuroToCents(input.budget);
    if (cents === null || Number.isNaN(cents)) {
      errors.budget = "Bitte einen gültigen Betrag angeben, z. B. 12500,00.";
    } else if (cents < 0) {
      errors.budget = "Der Auftragswert darf nicht negativ sein.";
    }
  }

  return errors;
}

/** Validiert eine veranstaltungsbezogene Erfahrungsnotiz (kompakter Freitext). */
export function validateErfahrungsnotiz(input: { erfahrungsnotiz: string }): Errors {
  const errors: Errors = {};
  if (input.erfahrungsnotiz.trim().length > ERFAHRUNGSNOTIZ_MAX) {
    errors.erfahrungsnotiz = `Die Erfahrungsnotiz darf höchstens ${ERFAHRUNGSNOTIZ_MAX} Zeichen enthalten.`;
  }
  return errors;
}

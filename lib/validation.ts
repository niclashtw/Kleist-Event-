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
  VERANSTALTUNGSSTATUS,
} from "./options";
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

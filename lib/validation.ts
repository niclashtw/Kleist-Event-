import { parseEuroToCents } from "./money";
import { isValidDateInput, parseDateInput } from "./format";
import {
  ANGEBOTSSTATUS,
  ANZAHLUNGSSTATUS,
  KUNDENTYPEN,
  VERANSTALTUNGSSTATUS,
  istUnverbindlich,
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
  vendorCutoff: string;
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

  if (input.vendorCutoff.trim() && !isValidDateInput(input.vendorCutoff)) {
    errors.vendorCutoff = "Bitte ein gültiges Datum wählen.";
  }

  if (!errors.datum && !errors.vendorCutoff && input.datum.trim() && input.vendorCutoff.trim()) {
    const datum = parseDateInput(input.datum);
    const cutoff = parseDateInput(input.vendorCutoff);
    if (datum && cutoff && cutoff > datum) {
      errors.vendorCutoff = "Der Vendor-Cutoff muss vor dem Veranstaltungsdatum liegen.";
    }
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

  // BR01: Vor der Anzahlung sind nur unverbindliche Anfragen und Zusagen erlaubt.
  if (!istUnverbindlich(input.status)) {
    errors.status = "Verbindliche Buchungen sind erst nach der Anzahlung möglich (F-003).";
  }

  return errors;
}

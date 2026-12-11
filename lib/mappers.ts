import { centsToInput } from "./money";
import { toDateInput } from "./format";
import type { FormState } from "./forms";

export function kundeToFormState(kunde: {
  name: string;
  ansprechpartner: string | null;
  kundentyp: string;
  telefon: string | null;
  email: string | null;
  stammkunde: boolean;
  praeferenzen: string | null;
  erfahrungsnotizen: string | null;
}): FormState {
  return {
    errors: {},
    values: {
      name: kunde.name,
      ansprechpartner: kunde.ansprechpartner ?? "",
      kundentyp: kunde.kundentyp,
      telefon: kunde.telefon ?? "",
      email: kunde.email ?? "",
      stammkunde: kunde.stammkunde ? "on" : "",
      praeferenzen: kunde.praeferenzen ?? "",
      erfahrungsnotizen: kunde.erfahrungsnotizen ?? "",
    },
  };
}

export function veranstaltungToFormState(veranstaltung: {
  bezeichnung: string;
  art: string | null;
  datum: Date | null;
  ort: string | null;
  teilnehmerzahl: number | null;
  budgetCent: number | null;
  angebotsstatus: string;
  veranstaltungsstatus: string;
  anzahlungsstatus: string;
  vendorCutoff: Date | null;
  kundeId: string;
}): FormState {
  return {
    errors: {},
    values: {
      bezeichnung: veranstaltung.bezeichnung,
      art: veranstaltung.art ?? "",
      datum: toDateInput(veranstaltung.datum),
      ort: veranstaltung.ort ?? "",
      teilnehmerzahl: veranstaltung.teilnehmerzahl ? String(veranstaltung.teilnehmerzahl) : "",
      budget: centsToInput(veranstaltung.budgetCent),
      angebotsstatus: veranstaltung.angebotsstatus,
      veranstaltungsstatus: veranstaltung.veranstaltungsstatus,
      anzahlungsstatus: veranstaltung.anzahlungsstatus,
      vendorCutoff: toDateInput(veranstaltung.vendorCutoff),
      kundeId: veranstaltung.kundeId,
    },
  };
}

export function dienstleisterToFormState(dienstleister: {
  firma: string;
  ansprechpartner: string | null;
  telefon: string | null;
  email: string | null;
  zuverlaessigkeit: number | null;
  erfahrungsnotizen: string | null;
  gewerke: Array<{ id: string }>;
}): FormState {
  return {
    errors: {},
    values: {
      firma: dienstleister.firma,
      ansprechpartner: dienstleister.ansprechpartner ?? "",
      telefon: dienstleister.telefon ?? "",
      email: dienstleister.email ?? "",
      zuverlaessigkeit: dienstleister.zuverlaessigkeit ? String(dienstleister.zuverlaessigkeit) : "",
      erfahrungsnotizen: dienstleister.erfahrungsnotizen ?? "",
      gewerke: dienstleister.gewerke.map((gewerk) => gewerk.id).join(","),
    },
  };
}

export function buchungToFormState(buchung: {
  leistung: string;
  geplantCent: number | null;
  bestaetigtCent: number | null;
  bestaetigungsgrundlage: string | null;
  bestaetigenderVertragId?: string | null;
  status: string;
  dienstleisterId: string;
  veranstaltungId: string;
}): FormState {
  return {
    errors: {},
    values: {
      leistung: buchung.leistung,
      geplant: centsToInput(buchung.geplantCent),
      bestaetigt: centsToInput(buchung.bestaetigtCent),
      bestaetigungsgrundlage: buchung.bestaetigungsgrundlage ?? "",
      bestaetigenderVertragId: buchung.bestaetigenderVertragId ?? "",
      status: buchung.status,
      dienstleisterId: buchung.dienstleisterId,
      veranstaltungId: buchung.veranstaltungId,
    },
  };
}

export function anzahlungToFormState(anzahlung: {
  betragCent: number;
  eingangAm: Date;
  notiz: string | null;
}): FormState {
  return {
    errors: {},
    values: {
      betrag: centsToInput(anzahlung.betragCent),
      eingangAm: toDateInput(anzahlung.eingangAm),
      notiz: anzahlung.notiz ?? "",
    },
  };
}

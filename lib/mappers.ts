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

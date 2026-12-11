"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { aktualisiereStornoBuchung } from "@/app/veranstaltungen/storno-actions";
import { STORNO_BUCHUNG_STATUS } from "@/lib/options";
import { emptyFormState, type FormState } from "@/lib/forms";

export type StornoBuchungFormEintrag = {
  id: string;
  bearbeitungsstatus: string;
  kontaktAm: string;
  geklaertAm: string;
  vertragId: string;
  notiz: string;
};

export function StornoBuchungForm({
  eintrag,
  vertraege,
  zurueck,
}: {
  eintrag: StornoBuchungFormEintrag;
  vertraege: Array<{ id: string; bezeichnung: string; status: string }>;
  zurueck: string;
}) {
  const [state, formAction] = useActionState(
    aktualisiereStornoBuchung.bind(null, eintrag.id),
    emptyFormState as FormState,
  );
  const values = state.values;

  return (
    <form action={formAction} className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
      <input type="hidden" name="zurueck" value={zurueck} />
      <label className="flex flex-col text-xs font-medium uppercase tracking-wide text-muted">
        Bearbeitungsstand
        <select name="status" defaultValue={values.status ?? eintrag.bearbeitungsstatus} className="select mt-1">
          {STORNO_BUCHUNG_STATUS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col text-xs font-medium uppercase tracking-wide text-muted">
        Kontaktaufnahme
        <input type="date" name="kontaktAm" defaultValue={values.kontaktAm ?? eintrag.kontaktAm} className="input mt-1" />
      </label>
      <label className="flex flex-col text-xs font-medium uppercase tracking-wide text-muted">
        Stornierung geklärt am
        <input type="date" name="geklaertAm" defaultValue={values.geklaertAm ?? eintrag.geklaertAm} className="input mt-1" />
      </label>
      <label className="flex flex-col text-xs font-medium uppercase tracking-wide text-muted">
        Vertragsgrundlage
        <select name="vertragId" defaultValue={values.vertragId ?? eintrag.vertragId} className="select mt-1">
          <option value="">Keine Zuordnung</option>
          {vertraege.map((vertrag) => (
            <option key={vertrag.id} value={vertrag.id}>
              {vertrag.bezeichnung}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-col text-xs font-medium uppercase tracking-wide text-muted sm:col-span-2 lg:col-span-3">
        Notiz (optional)
        <input name="notiz" defaultValue={values.notiz ?? eintrag.notiz} className="input mt-1" autoComplete="off" />
      </label>
      <div className="flex items-end">
        <SubmitButton className="btn btn-secondary px-3 py-1.5 text-xs" pendingLabel="…">
          Speichern
        </SubmitButton>
      </div>
      {state.errors.status ? (
        <p className="text-xs font-medium text-danger-ink sm:col-span-2 lg:col-span-4" role="alert">
          {state.errors.status}
        </p>
      ) : null}
      {state.errors.vertragId ? (
        <p className="text-xs font-medium text-danger-ink sm:col-span-2 lg:col-span-4" role="alert">
          {state.errors.vertragId}
        </p>
      ) : null}
    </form>
  );
}

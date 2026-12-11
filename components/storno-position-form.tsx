"use client";

import { useActionState } from "react";
import { SubmitButton } from "@/components/submit-button";
import { createStornoPosition, updateStornoPosition } from "@/app/veranstaltungen/storno-actions";
import { STORNO_POSITION_RICHTUNG, STORNO_POSITION_STATUS } from "@/lib/options";
import { emptyFormState, type FormState } from "@/lib/forms";

export type StornoPositionFormWerte = {
  id?: string;
  richtung: string;
  status: string;
  betrag: string;
  beschreibung: string;
  buchungId: string;
  rechnungId: string;
};

export function StornoPositionForm({
  vorgangId,
  veranstaltungId,
  buchungen,
  rechnungen,
  initial,
  zurueck,
}: {
  vorgangId: string;
  veranstaltungId: string;
  buchungen: Array<{ id: string; label: string }>;
  rechnungen: Array<{ id: string; label: string }>;
  initial?: StornoPositionFormWerte;
  zurueck: string;
}) {
  const action = initial?.id
    ? updateStornoPosition.bind(null, initial.id)
    : createStornoPosition;
  const [state, formAction] = useActionState(action, emptyFormState as FormState);
  const values = state.values;
  const basis = initial;

  function wert(feld: keyof StornoPositionFormWerte): string {
    const ausState = values[feld as string];
    if (ausState !== undefined && ausState !== "") return ausState;
    return (basis?.[feld] as string) ?? "";
  }

  return (
    <form action={formAction} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
      <input type="hidden" name="vorgangId" value={vorgangId} />
      <input type="hidden" name="veranstaltungId" value={veranstaltungId} />
      <input type="hidden" name="zurueck" value={zurueck} />

      <label className="flex flex-col text-xs font-medium uppercase tracking-wide text-muted">
        Art
        <select name="richtung" defaultValue={wert("richtung") || "STORNOGEBUEHR_DIENSTLEISTER"} className="select mt-1">
          {STORNO_POSITION_RICHTUNG.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        {state.errors.richtung ? <span className="mt-1 text-xs text-danger-ink">{state.errors.richtung}</span> : null}
      </label>

      <label className="flex flex-col text-xs font-medium uppercase tracking-wide text-muted">
        Stand
        <select name="status" defaultValue={wert("status") || "UNGEPRUEFT"} className="select mt-1">
          {STORNO_POSITION_STATUS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
        {state.errors.status ? <span className="mt-1 text-xs text-danger-ink">{state.errors.status}</span> : null}
      </label>

      <label className="flex flex-col text-xs font-medium uppercase tracking-wide text-muted">
        Betrag (€)
        <input name="betrag" inputMode="decimal" defaultValue={wert("betrag")} className="input mt-1 tabular-nums" placeholder="z. B. 2000,00" />
        {state.errors.betrag ? <span className="mt-1 text-xs text-danger-ink">{state.errors.betrag}</span> : null}
      </label>

      <label className="flex flex-col text-xs font-medium uppercase tracking-wide text-muted">
        Dienstleisterbuchung (optional)
        <select name="buchungId" defaultValue={wert("buchungId")} className="select mt-1">
          <option value="">Keine Zuordnung</option>
          {buchungen.map((buchung) => (
            <option key={buchung.id} value={buchung.id}>
              {buchung.label}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col text-xs font-medium uppercase tracking-wide text-muted">
        Rechnung als Verweis (optional)
        <select name="rechnungId" defaultValue={wert("rechnungId")} className="select mt-1">
          <option value="">Kein Verweis</option>
          {rechnungen.map((rechnung) => (
            <option key={rechnung.id} value={rechnung.id}>
              {rechnung.label}
            </option>
          ))}
        </select>
      </label>

      <label className="flex flex-col text-xs font-medium uppercase tracking-wide text-muted sm:col-span-2 lg:col-span-3">
        Beschreibung (optional)
        <input name="beschreibung" defaultValue={wert("beschreibung")} className="input mt-1" autoComplete="off" />
        {state.errors.beschreibung ? <span className="mt-1 text-xs text-danger-ink">{state.errors.beschreibung}</span> : null}
      </label>

      <div className="flex items-end">
        <SubmitButton className="btn btn-secondary px-3 py-1.5 text-xs" pendingLabel="…">
          {initial?.id ? "Position speichern" : "Position erfassen"}
        </SubmitButton>
      </div>
    </form>
  );
}

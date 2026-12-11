"use client";

import { useActionState } from "react";
import { Field } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { wiederaufnehmen } from "@/app/veranstaltungen/storno-actions";
import { emptyFormState, type FormState } from "@/lib/forms";

export function WiederaufnahmeForm({
  veranstaltungId,
  zurueck,
}: {
  veranstaltungId: string;
  zurueck: string;
}) {
  const [state, formAction] = useActionState(wiederaufnehmen, emptyFormState as FormState);
  const values = state.values;

  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="veranstaltungId" value={veranstaltungId} />
      <input type="hidden" name="zurueck" value={zurueck} />

      <Field
        label="Zielstatus"
        htmlFor="zielstatus"
        required
        error={state.errors.zielstatus}
        hint="„Bestätigt“ setzt weiterhin die erforderliche Anzahlung voraus."
      >
        <select id="zielstatus" name="zielstatus" className="select" defaultValue={values.zielstatus ?? "GEPLANT"}>
          <option value="GEPLANT">Geplant</option>
          <option value="BESTAETIGT">Bestätigt</option>
        </select>
      </Field>

      <label className="flex items-start gap-3 rounded-xl border border-line bg-surface-inset px-4 py-3 text-sm text-ink-soft">
        <input type="checkbox" name="bestaetigung" value="1" className="mt-0.5 h-4 w-4" defaultChecked={values.bestaetigung === "1"} />
        <span>
          Ich bestätige die Wiederaufnahme ausdrücklich. Die Absagehistorie, erledigte Checklistenpunkte und
          dokumentierte Stornierungen bleiben erhalten und werden nicht rückgängig gemacht.
        </span>
      </label>
      {state.errors.bestaetigung ? (
        <p className="text-xs font-medium text-danger-ink" role="alert">
          {state.errors.bestaetigung}
        </p>
      ) : null}

      {state.errors.veranstaltungId ? (
        <p className="text-sm font-medium text-danger-ink" role="alert">
          {state.errors.veranstaltungId}
        </p>
      ) : null}

      <div>
        <SubmitButton pendingLabel="Wird wiederaufgenommen…">Veranstaltung wiederaufnehmen</SubmitButton>
      </div>
    </form>
  );
}

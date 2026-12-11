"use client";

import { useActionState } from "react";
import { AlertTriangle } from "lucide-react";
import { Field } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { absagen } from "@/app/veranstaltungen/storno-actions";
import { emptyFormState, type FormState } from "@/lib/forms";

export function AbsageForm({
  veranstaltungId,
  standardDatum,
  zurueck,
  istNachtraeglich,
}: {
  veranstaltungId: string;
  standardDatum: string;
  zurueck: string;
  istNachtraeglich: boolean;
}) {
  const [state, formAction] = useActionState(absagen, emptyFormState as FormState);
  const values = state.values;

  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="veranstaltungId" value={veranstaltungId} />
      <input type="hidden" name="zurueck" value={zurueck} />

      <Field
        label="Tatsächlicher Absagezeitpunkt"
        htmlFor="abgesagtAm"
        required
        error={state.errors.abgesagtAm}
        hint="Darf nicht in der Zukunft liegen. Der Erfassungszeitpunkt im System wird automatisch festgehalten."
      >
        <input
          id="abgesagtAm"
          name="abgesagtAm"
          type="date"
          className="input"
          defaultValue={values.abgesagtAm ?? standardDatum}
        />
      </Field>

      <Field label="Absagegrund" htmlFor="grund" required error={state.errors.grund}>
        <textarea
          id="grund"
          name="grund"
          className="input min-h-24"
          defaultValue={values.grund ?? ""}
          placeholder="z. B. Kunde hat die Veranstaltung abgesagt"
        />
      </Field>

      <label className="flex items-start gap-3 rounded-xl border border-line bg-surface-inset px-4 py-3 text-sm text-ink-soft">
        <input type="checkbox" name="bestaetigung" value="1" className="mt-0.5 h-4 w-4" defaultChecked={values.bestaetigung === "1"} />
        <span>
          Ich bestätige die Absage ausdrücklich. Eine Absage kündigt keine Dienstleisterverträge automatisch, löscht
          keine Rechnungen oder Zahlungen und hebt keine finanziellen Verpflichtungen auf.
        </span>
      </label>
      {state.errors.bestaetigung ? (
        <p className="text-xs font-medium text-danger-ink" role="alert">
          {state.errors.bestaetigung}
        </p>
      ) : null}

      {state.errors.veranstaltungId ? (
        <p className="flex items-center gap-2 text-sm font-medium text-danger-ink" role="alert">
          <AlertTriangle className="h-4 w-4" />
          {state.errors.veranstaltungId}
        </p>
      ) : null}

      <div>
        <SubmitButton pendingLabel="Wird abgesagt…">
          {istNachtraeglich ? "Absage nachträglich dokumentieren" : "Veranstaltung absagen"}
        </SubmitButton>
      </div>
    </form>
  );
}

"use client";

import { useActionState } from "react";
import { Field } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { markiereRechnungVersendet } from "@/app/rechnungen/actions";
import { emptyFormState, type FormState } from "@/lib/forms";

export function RechnungVersandForm({ rechnungId }: { rechnungId: string }) {
  const aktion = markiereRechnungVersendet.bind(null, rechnungId);
  const [state, formAction] = useActionState(aktion, emptyFormState as FormState);
  return (
    <form action={formAction} className="flex flex-col gap-3">
      <Field label="Tatsächliches Versanddatum" htmlFor="versandAm" error={state.errors.versandAm}>
        <input id="versandAm" name="versandAm" type="date" className="input" />
      </Field>
      <div>
        <SubmitButton pendingLabel="Wird gespeichert…">Versand dokumentieren</SubmitButton>
      </div>
    </form>
  );
}

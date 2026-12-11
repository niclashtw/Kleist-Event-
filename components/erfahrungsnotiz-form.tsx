"use client";

import { useActionState, useState } from "react";
import { Field } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import type { FormState } from "@/lib/forms";

type NotizAction = (state: FormState, formData: FormData) => Promise<FormState>;

/** Kompakte veranstaltungsbezogene Erfahrungsnotiz (Freitext). */
export function ErfahrungsnotizForm({ action, initial }: { action: NotizAction; initial: FormState }) {
  const [state, formAction] = useActionState(action, initial);
  const [prevState, setPrevState] = useState(state);
  const [formVersion, setFormVersion] = useState(0);

  if (prevState !== state) {
    setPrevState(state);
    setFormVersion(formVersion + 1);
  }

  const values = state.values;

  return (
    <form key={formVersion} action={formAction} className="flex flex-col gap-4" noValidate>
      <Field
        label="Erfahrungen aus dieser Veranstaltung"
        htmlFor="erfahrungsnotiz"
        error={state.errors.erfahrungsnotiz}
        hint="Was lief gut? Welche Schwierigkeiten gab es? Was sollte beim nächsten Mal beachtet werden?"
      >
        <textarea
          id="erfahrungsnotiz"
          name="erfahrungsnotiz"
          rows={4}
          className="input"
          defaultValue={values.erfahrungsnotiz ?? ""}
          placeholder="z. B. Catering war pünktlich; Technikaufbau brauchte mehr Vorlauf."
        />
      </Field>
      <div className="flex items-center gap-3">
        <SubmitButton>Notiz speichern</SubmitButton>
        {values.gespeichert === "1" ? <span className="text-sm font-medium text-emerald-700">Gespeichert.</span> : null}
      </div>
    </form>
  );
}

"use client";

import { useActionState } from "react";
import { Field } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { KUNDENTYPEN } from "@/lib/options";
import type { FormState } from "@/lib/forms";

type KundeAction = (state: FormState, formData: FormData) => Promise<FormState>;

export function KundeForm({
  action,
  initial,
  submitLabel = "Kunde speichern",
}: {
  action: KundeAction;
  initial: FormState;
  submitLabel?: string;
}) {
  const [state, formAction] = useActionState(action, initial);
  const values = state.values;

  return (
    <form action={formAction} className="flex flex-col gap-6" noValidate>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Name / Firma" htmlFor="name" required error={state.errors.name} className="sm:col-span-2">
          <input id="name" name="name" className="input" defaultValue={values.name ?? ""} autoComplete="off" />
        </Field>

        <Field label="Ansprechpartner" htmlFor="ansprechpartner">
          <input
            id="ansprechpartner"
            name="ansprechpartner"
            className="input"
            defaultValue={values.ansprechpartner ?? ""}
            autoComplete="off"
          />
        </Field>

        <Field label="Kundentyp" htmlFor="kundentyp" error={state.errors.kundentyp}>
          <select id="kundentyp" name="kundentyp" className="select" defaultValue={values.kundentyp ?? "Firma"}>
            {KUNDENTYPEN.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Telefon" htmlFor="telefon">
          <input id="telefon" name="telefon" className="input" defaultValue={values.telefon ?? ""} autoComplete="off" />
        </Field>

        <Field label="E-Mail" htmlFor="email" error={state.errors.email}>
          <input id="email" name="email" type="email" className="input" defaultValue={values.email ?? ""} autoComplete="off" />
        </Field>
      </div>

      <label className="flex w-fit items-center gap-3 text-sm text-ink-soft">
        <input
          type="checkbox"
          name="stammkunde"
          defaultChecked={values.stammkunde === "on"}
          className="h-4 w-4 rounded border-line text-accent focus:ring-2 focus:ring-accent/30"
        />
        Stammkunde
      </label>

      <Field label="Präferenzen" htmlFor="praeferenzen" hint="Wünsche und wiederkehrende Anforderungen.">
        <textarea id="praeferenzen" name="praeferenzen" rows={3} className="input" defaultValue={values.praeferenzen ?? ""} />
      </Field>

      <Field label="Erfahrungsnotizen" htmlFor="erfahrungsnotizen" hint="Was lief gut, was ist zu beachten?">
        <textarea
          id="erfahrungsnotizen"
          name="erfahrungsnotizen"
          rows={3}
          className="input"
          defaultValue={values.erfahrungsnotizen ?? ""}
        />
      </Field>

      <div className="flex items-center gap-3">
        <SubmitButton>{submitLabel}</SubmitButton>
      </div>
    </form>
  );
}

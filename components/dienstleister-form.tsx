"use client";

import { useActionState } from "react";
import { Field } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { ZUVERLAESSIGKEIT_STUFEN } from "@/lib/options";
import type { FormState } from "@/lib/forms";

type DienstleisterAction = (state: FormState, formData: FormData) => Promise<FormState>;

export function DienstleisterForm({
  action,
  initial,
  gewerke,
  submitLabel = "Dienstleister speichern",
}: {
  action: DienstleisterAction;
  initial: FormState;
  gewerke: Array<{ id: string; name: string }>;
  submitLabel?: string;
}) {
  const [state, formAction] = useActionState(action, initial);
  const values = state.values;
  const ausgewaehlt = new Set((values.gewerke ?? "").split(",").filter(Boolean));

  return (
    <form action={formAction} className="flex flex-col gap-6" noValidate>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Firma" htmlFor="firma" required error={state.errors.firma} className="sm:col-span-2">
          <input id="firma" name="firma" className="input" defaultValue={values.firma ?? ""} autoComplete="off" />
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

        <Field label="Telefon" htmlFor="telefon">
          <input id="telefon" name="telefon" className="input" defaultValue={values.telefon ?? ""} autoComplete="off" />
        </Field>

        <Field label="E-Mail" htmlFor="email" error={state.errors.email}>
          <input id="email" name="email" type="email" className="input" defaultValue={values.email ?? ""} autoComplete="off" />
        </Field>

        <Field
          label="Zuverlässigkeit"
          htmlFor="zuverlaessigkeit"
          error={state.errors.zuverlaessigkeit}
          hint="Optional, 1 = selten zuverlässig, 5 = sehr zuverlässig."
        >
          <select
            id="zuverlaessigkeit"
            name="zuverlaessigkeit"
            className="select"
            defaultValue={values.zuverlaessigkeit ?? ""}
          >
            <option value="">Nicht bewertet</option>
            {ZUVERLAESSIGKEIT_STUFEN.map((stufe) => (
              <option key={stufe} value={stufe}>
                {stufe} von 5
              </option>
            ))}
          </select>
        </Field>
      </div>

      <div>
        <p className="label">Gewerke</p>
        {gewerke.length === 0 ? (
          <p className="rounded-xl border border-dashed border-line bg-surface-muted/40 px-4 py-3 text-sm text-ink-soft">
            Es sind noch keine Gewerke hinterlegt. Bitte laden Sie die Seite neu.
          </p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {gewerke.map((gewerk) => (
              <label
                key={gewerk.id}
                className="flex cursor-pointer items-center gap-2.5 rounded-lg border border-line bg-surface px-3 py-2 text-sm text-ink-soft transition hover:bg-surface-muted has-[:checked]:border-accent has-[:checked]:bg-accent-soft has-[:checked]:font-medium has-[:checked]:text-accent-strong"
              >
                <input
                  type="checkbox"
                  name="gewerkIds"
                  value={gewerk.id}
                  defaultChecked={ausgewaehlt.has(gewerk.id)}
                  className="h-4 w-4 rounded border-line text-accent focus:ring-2 focus:ring-accent/30"
                />
                {gewerk.name}
              </label>
            ))}
          </div>
        )}
        <p className="mt-1.5 text-xs text-muted">
          Mehrfachauswahl möglich – einfach die zutreffenden Gewerke anklicken. Ein Dienstleister kann mehrere Gewerke
          anbieten.
        </p>
      </div>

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

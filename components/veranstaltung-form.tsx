"use client";

import { useActionState } from "react";
import { Field } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { ANGEBOTSSTATUS, ANZAHLUNGSSTATUS, VERANSTALTUNGSARTEN, VERANSTALTUNGSSTATUS } from "@/lib/options";
import type { FormState } from "@/lib/forms";

type VeranstaltungAction = (state: FormState, formData: FormData) => Promise<FormState>;

export function VeranstaltungForm({
  action,
  initial,
  kunden,
  submitLabel = "Veranstaltung speichern",
}: {
  action: VeranstaltungAction;
  initial: FormState;
  kunden: Array<{ id: string; name: string }>;
  submitLabel?: string;
}) {
  const [state, formAction] = useActionState(action, initial);
  const values = state.values;

  return (
    <form action={formAction} className="flex flex-col gap-6" noValidate>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Bezeichnung" htmlFor="bezeichnung" required error={state.errors.bezeichnung} className="sm:col-span-2">
          <input id="bezeichnung" name="bezeichnung" className="input" defaultValue={values.bezeichnung ?? ""} autoComplete="off" />
        </Field>

        <Field label="Kunde" htmlFor="kundeId" required error={state.errors.kundeId}>
          <select id="kundeId" name="kundeId" className="select" defaultValue={values.kundeId ?? ""}>
            <option value="">Bitte wählen…</option>
            {kunden.map((kunde) => (
              <option key={kunde.id} value={kunde.id}>
                {kunde.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Art" htmlFor="art">
          <select id="art" name="art" className="select" defaultValue={values.art ?? ""}>
            <option value="">Keine Angabe</option>
            {VERANSTALTUNGSARTEN.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Datum" htmlFor="datum" error={state.errors.datum}>
          <input id="datum" name="datum" type="date" className="input" defaultValue={values.datum ?? ""} />
        </Field>

        <Field label="Ort" htmlFor="ort">
          <input id="ort" name="ort" className="input" defaultValue={values.ort ?? ""} autoComplete="off" />
        </Field>

        <Field label="Teilnehmerzahl" htmlFor="teilnehmerzahl" error={state.errors.teilnehmerzahl}>
          <input
            id="teilnehmerzahl"
            name="teilnehmerzahl"
            type="number"
            min={1}
            step={1}
            className="input tabular-nums"
            defaultValue={values.teilnehmerzahl ?? ""}
          />
        </Field>

        <Field
          label="Budget (€)"
          htmlFor="budget"
          error={state.errors.budget}
          hint="Beträge werden centgenau gespeichert, z. B. 12500,00."
        >
          <input id="budget" name="budget" inputMode="decimal" className="input tabular-nums" defaultValue={values.budget ?? ""} />
        </Field>

        <Field label="Vendor-Cutoff" htmlFor="vendorCutoff" error={state.errors.vendorCutoff} hint="Leer lassen: 21 Tage vor dem Datum.">
          <input id="vendorCutoff" name="vendorCutoff" type="date" className="input" defaultValue={values.vendorCutoff ?? ""} />
        </Field>

        <Field label="Angebotsstatus" htmlFor="angebotsstatus" error={state.errors.angebotsstatus}>
          <select id="angebotsstatus" name="angebotsstatus" className="select" defaultValue={values.angebotsstatus ?? "OFFEN"}>
            {ANGEBOTSSTATUS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Veranstaltungsstatus" htmlFor="veranstaltungsstatus" error={state.errors.veranstaltungsstatus}>
          <select
            id="veranstaltungsstatus"
            name="veranstaltungsstatus"
            className="select"
            defaultValue={values.veranstaltungsstatus ?? "GEPLANT"}
          >
            {VERANSTALTUNGSSTATUS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Anzahlungsstatus" htmlFor="anzahlungsstatus" error={state.errors.anzahlungsstatus}>
          <select
            id="anzahlungsstatus"
            name="anzahlungsstatus"
            className="select"
            defaultValue={values.anzahlungsstatus ?? "OFFEN"}
          >
            {ANZAHLUNGSSTATUS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>
      </div>

      <p className="rounded-xl border border-line bg-surface-muted/60 px-4 py-3 text-xs leading-relaxed text-ink-soft">
        <span className="font-medium text-ink">Hinweis zu den Statusfeldern:</span> In F-001 sind Angebots-,
        Veranstaltungs- und Anzahlungsstatus frei editierbar. Die automatische Prüfung der Geschäftsregeln
        (Anzahlung, Budgetgrenze, Vendor-Cutoff) folgt in F-003 bis F-005.
      </p>

      <div className="flex items-center gap-3">
        <SubmitButton>{submitLabel}</SubmitButton>
      </div>
    </form>
  );
}

"use client";

import { useActionState } from "react";
import Link from "next/link";
import { Field } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { VERTRAGSSTATUS } from "@/lib/options";
import type { FormState } from "@/lib/forms";

type VertragAction = (state: FormState, formData: FormData) => Promise<FormState>;

export function VertragForm({
  action,
  initial,
  buchungId,
  buchungen,
  zurueck,
  ersetztVertragId,
  submitLabel = "Vertrag speichern",
  abbrechenHref,
}: {
  action: VertragAction;
  initial: FormState;
  buchungId?: string;
  buchungen?: Array<{ id: string; label: string }>;
  zurueck: string;
  ersetztVertragId?: string;
  submitLabel?: string;
  abbrechenHref: string;
}) {
  const [state, formAction] = useActionState(action, initial);
  const values = state.values;

  return (
    <form action={formAction} className="flex flex-col gap-6" noValidate>
      <input type="hidden" name="zurueck" value={zurueck} />
      {ersetztVertragId ? <input type="hidden" name="ersetztVertragId" value={ersetztVertragId} /> : null}

      <div className="grid gap-5 sm:grid-cols-2">
        {buchungen && buchungen.length > 0 ? (
          <Field label="Dienstleisterbuchung" htmlFor="buchungId" required error={state.errors.buchungId} className="sm:col-span-2">
            <select id="buchungId" name="buchungId" className="select" defaultValue={values.buchungId ?? buchungId ?? ""}>
              <option value="">Bitte wählen…</option>
              {buchungen.map((buchung) => (
                <option key={buchung.id} value={buchung.id}>
                  {buchung.label}
                </option>
              ))}
            </select>
          </Field>
        ) : (
          <input type="hidden" name="buchungId" value={buchungId ?? ""} />
        )}

        <Field label="Bezeichnung" htmlFor="bezeichnung" required error={state.errors.bezeichnung} className="sm:col-span-2">
          <input
            id="bezeichnung"
            name="bezeichnung"
            className="input"
            placeholder="z. B. Catering-Vertrag Gala 2027"
            defaultValue={values.bezeichnung ?? ""}
            autoComplete="off"
          />
        </Field>

        <Field label="Vertragsreferenz" htmlFor="referenz" error={state.errors.referenz} hint="Optional, z. B. eine Vertragsnummer.">
          <input id="referenz" name="referenz" className="input" defaultValue={values.referenz ?? ""} autoComplete="off" />
        </Field>

        <Field label="Status" htmlFor="status" required error={state.errors.status}>
          <select id="status" name="status" className="select" defaultValue={values.status ?? "ENTWURF"}>
            {VERTRAGSSTATUS.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Vertragsdatum" htmlFor="vertragsdatum" error={state.errors.vertragsdatum}>
          <input
            id="vertragsdatum"
            name="vertragsdatum"
            type="date"
            className="input tabular-nums"
            defaultValue={values.vertragsdatum ?? ""}
          />
        </Field>

        <Field
          label="Unterzeichnungsdatum"
          htmlFor="unterzeichnungsdatum"
          error={state.errors.unterzeichnungsdatum}
          hint="Erforderlich, sobald der Status „Unterzeichnet“ ist."
        >
          <input
            id="unterzeichnungsdatum"
            name="unterzeichnungsdatum"
            type="date"
            className="input tabular-nums"
            defaultValue={values.unterzeichnungsdatum ?? ""}
          />
        </Field>

        <Field
          label="Ursprünglicher Vertragswert (€)"
          htmlFor="urspruenglich"
          error={state.errors.urspruenglich}
          hint="Informativ. Maßgeblich für das Budget bleiben die bestätigten Buchungskosten."
          className="sm:col-span-2"
        >
          <input
            id="urspruenglich"
            name="urspruenglich"
            inputMode="decimal"
            className="input tabular-nums"
            placeholder="z. B. 5000,00"
            defaultValue={values.urspruenglich ?? ""}
          />
        </Field>

        <Field label="Beschreibung" htmlFor="beschreibung" error={state.errors.beschreibung} className="sm:col-span-2">
          <textarea
            id="beschreibung"
            name="beschreibung"
            rows={3}
            className="input"
            placeholder="Leistungsumfang, Besonderheiten …"
            defaultValue={values.beschreibung ?? ""}
          />
        </Field>

        <Field
          label="Stornobedingungen (Freitext)"
          htmlFor="stornobedingungen"
          error={state.errors.stornobedingungen}
          className="sm:col-span-2"
          hint="Ergänzend zu strukturierten Stornostufen. Keine rechtliche Bewertung."
        >
          <textarea
            id="stornobedingungen"
            name="stornobedingungen"
            rows={3}
            className="input"
            placeholder="z. B. Sonderregelungen, Ansprechpartner …"
            defaultValue={values.stornobedingungen ?? ""}
          />
        </Field>
      </div>

      <div className="flex items-center gap-3">
        <SubmitButton>{submitLabel}</SubmitButton>
        <Link href={abbrechenHref} className="btn btn-ghost">
          Abbrechen
        </Link>
      </div>
    </form>
  );
}

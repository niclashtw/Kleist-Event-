"use client";

import { useActionState } from "react";
import { Field } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import type { FormState } from "@/lib/forms";

type AnzahlungAction = (state: FormState, formData: FormData) => Promise<FormState>;

export function AnzahlungForm({
  action,
  initial,
  veranstaltungId,
  maxEingangAm,
  formToken,
  submitLabel = "Zahlungseingang speichern",
}: {
  action: AnzahlungAction;
  initial: FormState;
  veranstaltungId: string;
  maxEingangAm?: string;
  formToken?: string;
  submitLabel?: string;
}) {
  const [state, formAction] = useActionState(action, initial);
  const values = state.values;

  return (
    <form action={formAction} className="flex flex-col gap-6" noValidate>
      <input type="hidden" name="veranstaltungId" value={veranstaltungId} />
      {formToken ? <input type="hidden" name="formToken" value={formToken} /> : null}

      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label="Eingegangener Betrag (€)"
          htmlFor="betrag"
          required
          error={state.errors.betrag}
          hint="Nur tatsächlich eingegangenes Geld, z. B. 3750,00. Mehrere Teilzahlungen werden addiert."
        >
          <input
            id="betrag"
            name="betrag"
            inputMode="decimal"
            className="input tabular-nums"
            defaultValue={values.betrag ?? ""}
          />
        </Field>

        <Field
          label="Datum des Zahlungseingangs"
          htmlFor="eingangAm"
          required
          error={state.errors.eingangAm}
          hint="Heute oder früher, Format TT.MM.JJJJ."
        >
          <input
            id="eingangAm"
            name="eingangAm"
            type="date"
            max={maxEingangAm}
            className="input"
            defaultValue={values.eingangAm ?? ""}
          />
        </Field>

        <Field label="Zahlungsreferenz (optional)" htmlFor="notiz" className="sm:col-span-2">
          <input
            id="notiz"
            name="notiz"
            className="input"
            placeholder="z. B. Überweisungsreferenz 1042"
            defaultValue={values.notiz ?? ""}
            autoComplete="off"
          />
        </Field>
      </div>

      <p className="rounded-xl border border-line bg-surface-muted/60 px-4 py-3 text-xs leading-relaxed text-ink-soft">
        <span className="font-medium text-ink">Nur echte Zahlungseingänge:</span> Eine Kundenzusage oder eine
        ausgestellte Anzahlungsrechnung ist noch kein Zahlungseingang.
      </p>

      <div className="flex items-center gap-3">
        <SubmitButton>{submitLabel}</SubmitButton>
      </div>
    </form>
  );
}

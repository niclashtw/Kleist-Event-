"use client";

import { useActionState } from "react";
import { Field } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import type { FormState } from "@/lib/forms";

type AufgabeAction = (state: FormState, formData: FormData) => Promise<FormState>;

export type VeranstaltungOption = { id: string; bezeichnung: string };

/**
 * Wiederverwendbares Formular fuer das Erstellen und Bearbeiten einer Aufgabe.
 * Auf der Veranstaltungsdetailseite ist die Veranstaltung fest vorausgewaehlt (hidden);
 * in der zentralen Uebersicht wird sie ueber eine Auswahlliste gewaehlt.
 */
export function AufgabeForm({
  action,
  initial,
  zurueck,
  fixedVeranstaltung,
  veranstaltungen,
  defaultVeranstaltungId,
  submitLabel = "Aufgabe speichern",
}: {
  action: AufgabeAction;
  initial: FormState;
  zurueck: string;
  fixedVeranstaltung?: VeranstaltungOption;
  veranstaltungen?: VeranstaltungOption[];
  defaultVeranstaltungId?: string;
  submitLabel?: string;
}) {
  const [state, formAction] = useActionState(action, initial);
  const values = state.values;

  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="zurueck" value={zurueck} />

      {fixedVeranstaltung ? (
        <input type="hidden" name="veranstaltungId" value={fixedVeranstaltung.id} />
      ) : null}

      <Field
        label="Aufgabe"
        htmlFor="bezeichnung"
        required
        error={state.errors.bezeichnung}
        hint="Kurz und konkret, z. B. „Menü mit Catering abstimmen“."
      >
        <input
          id="bezeichnung"
          name="bezeichnung"
          className="input"
          maxLength={200}
          defaultValue={values.bezeichnung ?? ""}
          autoComplete="off"
        />
      </Field>

      {!fixedVeranstaltung && veranstaltungen ? (
        <Field label="Veranstaltung" htmlFor="veranstaltungId" required error={state.errors.veranstaltungId}>
          <select
            id="veranstaltungId"
            name="veranstaltungId"
            className="select"
            defaultValue={values.veranstaltungId ?? defaultVeranstaltungId ?? ""}
          >
            <option value="">Bitte auswählen</option>
            {veranstaltungen.map((veranstaltung) => (
              <option key={veranstaltung.id} value={veranstaltung.id}>
                {veranstaltung.bezeichnung}
              </option>
            ))}
          </select>
        </Field>
      ) : null}

      <Field
        label="Fälligkeit (optional)"
        htmlFor="faelligkeit"
        error={state.errors.faelligkeit}
        hint="Ein Datum, bis zu dem die Aufgabe erledigt sein soll. Auch nach dem Veranstaltungsdatum möglich."
      >
        <input
          id="faelligkeit"
          name="faelligkeit"
          type="date"
          className="input"
          defaultValue={values.faelligkeit ?? ""}
        />
      </Field>

      <Field label="Beschreibung (optional)" htmlFor="beschreibung" error={state.errors.beschreibung}>
        <textarea
          id="beschreibung"
          name="beschreibung"
          className="input min-h-[96px] resize-y"
          maxLength={2000}
          defaultValue={values.beschreibung ?? ""}
          placeholder="Notizen, Ansprechpartner oder Details zur Aufgabe"
        />
      </Field>

      <div className="flex items-center gap-3">
        <SubmitButton>{submitLabel}</SubmitButton>
      </div>
    </form>
  );
}

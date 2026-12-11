"use client";

import { useActionState } from "react";
import { Field } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import type { FormState } from "@/lib/forms";

type TerminAction = (state: FormState, formData: FormData) => Promise<FormState>;

export type VeranstaltungOption = { id: string; bezeichnung: string };

/**
 * Wiederverwendbares Formular fuer das Erstellen und Bearbeiten eines Termins.
 * Auf der Veranstaltungsdetailseite ist die Veranstaltung fest vorausgewaehlt (hidden);
 * in der zentralen Uebersicht wird sie ueber eine Auswahlliste gewaehlt.
 */
export function TerminForm({
  action,
  initial,
  zurueck,
  fixedVeranstaltung,
  veranstaltungen,
  defaultVeranstaltungId,
  defaultDatum,
  submitLabel = "Termin speichern",
}: {
  action: TerminAction;
  initial: FormState;
  zurueck: string;
  fixedVeranstaltung?: VeranstaltungOption;
  veranstaltungen?: VeranstaltungOption[];
  defaultVeranstaltungId?: string;
  defaultDatum?: string;
  submitLabel?: string;
}) {
  const [state, formAction] = useActionState(action, initial);
  const values = state.values;

  return (
    <form action={formAction} className="flex flex-col gap-5" noValidate>
      <input type="hidden" name="zurueck" value={zurueck} />

      {fixedVeranstaltung ? <input type="hidden" name="veranstaltungId" value={fixedVeranstaltung.id} /> : null}

      <Field
        label="Art / Bezeichnung"
        htmlFor="termin-bezeichnung"
        required
        error={state.errors.bezeichnung}
        hint="Art des Termins, kurz und konkret, z. B. „Kundenbriefing“ oder „Locationbesichtigung“."
      >
        <input
          id="termin-bezeichnung"
          name="bezeichnung"
          className="input"
          maxLength={200}
          defaultValue={values.bezeichnung ?? ""}
          autoComplete="off"
        />
      </Field>

      {!fixedVeranstaltung && veranstaltungen ? (
        <Field label="Veranstaltung" htmlFor="termin-veranstaltung" required error={state.errors.veranstaltungId}>
          <select
            id="termin-veranstaltung"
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

      <div className="grid gap-5 sm:grid-cols-3">
        <Field label="Datum" htmlFor="termin-datum" required error={state.errors.datum}>
          <input
            id="termin-datum"
            name="datum"
            type="date"
            className="input"
            defaultValue={values.datum ?? defaultDatum ?? ""}
          />
        </Field>
        <Field label="Beginn" htmlFor="termin-beginn" required error={state.errors.beginn}>
          <input
            id="termin-beginn"
            name="beginn"
            type="time"
            className="input"
            defaultValue={values.beginn ?? ""}
          />
        </Field>
        <Field label="Ende (optional)" htmlFor="termin-ende" error={state.errors.ende}>
          <input id="termin-ende" name="ende" type="time" className="input" defaultValue={values.ende ?? ""} />
        </Field>
      </div>

      <label className="flex items-start gap-3 text-sm text-ink-soft">
        <input
          type="checkbox"
          name="ueberMitternacht"
          className="mt-0.5 h-4 w-4 rounded border-line text-accent focus:ring-accent"
          defaultChecked={values.ueberMitternacht === "on" || values.ueberMitternacht === "1"}
        />
        <span>
          Endet am nächsten Tag
          <span className="mt-0.5 block text-xs text-muted">
            Nur nötig, wenn die Endzeit vor der Beginnzeit liegt, z. B. 22:00 bis 02:00 Uhr.
          </span>
        </span>
      </label>

      <Field label="Ort (optional)" htmlFor="termin-ort" error={state.errors.ort}>
        <input id="termin-ort" name="ort" className="input" maxLength={200} defaultValue={values.ort ?? ""} autoComplete="off" />
      </Field>

      <Field label="Beschreibung (optional)" htmlFor="termin-beschreibung" error={state.errors.beschreibung}>
        <textarea
          id="termin-beschreibung"
          name="beschreibung"
          className="input min-h-[96px] resize-y"
          maxLength={2000}
          defaultValue={values.beschreibung ?? ""}
          placeholder="Notizen, Ansprechpartner oder Details zum Termin"
        />
      </Field>

      <div className="flex items-center gap-3">
        <SubmitButton>{submitLabel}</SubmitButton>
      </div>
    </form>
  );
}

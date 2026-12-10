"use client";

import { useActionState } from "react";
import { Field } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { unverbindlicheBuchungsstatus } from "@/lib/options";
import type { FormState } from "@/lib/forms";

type BuchungAction = (state: FormState, formData: FormData) => Promise<FormState>;

export function BuchungForm({
  action,
  initial,
  dienstleister,
  veranstaltungId,
  zeigeStatus = false,
  submitLabel = "Anfrage speichern",
}: {
  action: BuchungAction;
  initial: FormState;
  dienstleister: Array<{ id: string; firma: string }>;
  veranstaltungId: string;
  zeigeStatus?: boolean;
  submitLabel?: string;
}) {
  const [state, formAction] = useActionState(action, initial);
  const values = state.values;

  return (
    <form action={formAction} className="flex flex-col gap-6" noValidate>
      <input type="hidden" name="veranstaltungId" value={veranstaltungId} />

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Dienstleister" htmlFor="dienstleisterId" required error={state.errors.dienstleisterId} className="sm:col-span-2">
          <select
            id="dienstleisterId"
            name="dienstleisterId"
            className="select"
            defaultValue={values.dienstleisterId ?? ""}
          >
            <option value="">Bitte wählen…</option>
            {dienstleister.map((eintrag) => (
              <option key={eintrag.id} value={eintrag.id}>
                {eintrag.firma}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Leistung" htmlFor="leistung" required error={state.errors.leistung} className="sm:col-span-2">
          <input
            id="leistung"
            name="leistung"
            className="input"
            placeholder="z. B. Abendbuffet für 120 Personen"
            defaultValue={values.leistung ?? ""}
            autoComplete="off"
          />
        </Field>

        <Field
          label="Geplante Kosten (€)"
          htmlFor="geplant"
          error={state.errors.geplant}
          hint="Unverbindliche Prognose. Beträge werden centgenau gespeichert, z. B. 12500,00."
        >
          <input
            id="geplant"
            name="geplant"
            inputMode="decimal"
            className="input tabular-nums"
            defaultValue={values.geplant ?? ""}
          />
        </Field>

        {zeigeStatus ? (
          <Field label="Status" htmlFor="status" error={state.errors.status}>
            <select id="status" name="status" className="select" defaultValue={values.status ?? "ANGEFRAGT"}>
              {unverbindlicheBuchungsstatus().map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </Field>
        ) : (
          <>
            <input type="hidden" name="status" value="ANGEFRAGT" />
            <div className="flex items-end">
              <p className="w-full rounded-lg border border-line bg-surface-muted/60 px-3 py-2 text-xs leading-relaxed text-ink-soft">
                Neue Anfragen starten unverbindlich als <span className="font-medium text-ink">Angefragt</span>. Eine
                Zusage ist keine verbindliche Buchung.
              </p>
            </div>
          </>
        )}
      </div>

      <p className="rounded-xl border border-line bg-surface-muted/60 px-4 py-3 text-xs leading-relaxed text-ink-soft">
        <span className="font-medium text-ink">Unverbindliche Anfrage:</span> Die geplanten Kosten sind eine Prognose.
        Verbindliche Buchungen und Anzahlungen folgen erst mit der Anzahlung (F-003).
      </p>

      <div className="flex items-center gap-3">
        <SubmitButton>{submitLabel}</SubmitButton>
      </div>
    </form>
  );
}

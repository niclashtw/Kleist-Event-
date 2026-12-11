"use client";

import { useActionState, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Field } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { ANGEBOTSSTATUS, VERANSTALTUNGSARTEN, VERANSTALTUNGSSTATUS } from "@/lib/options";
import { formatCents, parseEuroToCents } from "@/lib/money";
import type { FormState } from "@/lib/forms";

type VeranstaltungAction = (state: FormState, formData: FormData) => Promise<FormState>;

export function VeranstaltungForm({
  action,
  initial,
  kunden,
  verbindlicheKostenCent = 0,
  bisherigesBudgetCent = null,
  submitLabel = "Veranstaltung speichern",
}: {
  action: VeranstaltungAction;
  initial: FormState;
  kunden: Array<{ id: string; name: string }>;
  /** B-8: bereits verbindliche Dienstleisterkosten (ohne die Veranstaltung selbst). */
  verbindlicheKostenCent?: number;
  /** B-8: bisheriges Budget der Veranstaltung (null = kein Budget hinterlegt). */
  bisherigesBudgetCent?: number | null;
  submitLabel?: string;
}) {
  const [state, formAction] = useActionState(action, initial);
  const values = state.values;

  // B-8: Live-Prüfung, ob eine Budgetsenkung bestehende verbindliche Kosten überschreitet.
  const [budget, setBudget] = useState(values.budget ?? initial.values.budget ?? "");
  const neuesBudgetCents = parseEuroToCents(budget);
  const neuesBudget = neuesBudgetCents !== null && !Number.isNaN(neuesBudgetCents) ? neuesBudgetCents : null;
  const senktBudget = neuesBudget !== null && (bisherigesBudgetCent === null || neuesBudget < bisherigesBudgetCent);
  const ueberschreitungCent =
    neuesBudget !== null && verbindlicheKostenCent > 0 ? Math.max(0, verbindlicheKostenCent - neuesBudget) : 0;
  const zeigeBudgetKonflikt = senktBudget && ueberschreitungCent > 0;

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

        <Field
          label="Datum"
          htmlFor="datum"
          error={state.errors.datum}
          hint="Die Dienstleister-Buchungsfrist wird automatisch 21 Tage vor das Datum gesetzt."
        >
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
          <input
            id="budget"
            name="budget"
            inputMode="decimal"
            className="input tabular-nums"
            value={budget}
            onChange={(event) => setBudget(event.target.value)}
          />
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

      </div>

      {zeigeBudgetKonflikt || state.errors.budgetSenkungBestaetigt ? (
        <div className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50/70 p-4">
          <p className="flex items-start gap-2 text-sm leading-relaxed text-red-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>
              <span className="font-semibold">Budgetsenkung unter die verbindlichen Kosten.</span> Bestehende Buchungen,
              Verträge, Zahlungen und Freigaben werden nicht verändert.
            </span>
          </p>
          <dl className="grid gap-x-6 gap-y-1 text-sm sm:grid-cols-2">
            <div className="flex items-center justify-between gap-2 sm:block">
              <dt className="text-ink-soft">Bisheriges Budget</dt>
              <dd className="tabular-nums text-ink">
                {bisherigesBudgetCent !== null ? formatCents(bisherigesBudgetCent) : "Kein Budget"}
              </dd>
            </div>
            <div className="flex items-center justify-between gap-2 sm:block">
              <dt className="text-ink-soft">Neues Budget</dt>
              <dd className="tabular-nums text-ink">{neuesBudget !== null ? formatCents(neuesBudget) : "—"}</dd>
            </div>
            <div className="flex items-center justify-between gap-2 sm:block">
              <dt className="text-ink-soft">Bestehende verbindliche Kosten</dt>
              <dd className="tabular-nums text-ink">{formatCents(verbindlicheKostenCent)}</dd>
            </div>
            <div className="flex items-center justify-between gap-2 sm:block">
              <dt className="text-ink-soft">Resultierende Überschreitung</dt>
              <dd className="font-semibold tabular-nums text-red-800">{formatCents(ueberschreitungCent)}</dd>
            </div>
          </dl>
          <label className="flex items-start gap-2 text-sm font-medium text-red-900">
            <input type="checkbox" name="budgetSenkungBestaetigt" className="mt-0.5 h-4 w-4" />
            <span>Budgetüberschreitung ausdrücklich bestätigen und dokumentieren</span>
          </label>
          {state.errors.budgetSenkungBestaetigt ? (
            <p className="text-xs font-medium text-red-600" role="alert">
              {state.errors.budgetSenkungBestaetigt}
            </p>
          ) : null}
        </div>
      ) : null}

      <Field
        label="Änderungsgrund (optional)"
        htmlFor="aenderungsgrund"
        hint="Wird bei wesentlichen Änderungen (Teilnehmerzahl, Datum, Ort, Auftragswert) im Änderungsverlauf dokumentiert."
      >
        <input
          id="aenderungsgrund"
          name="aenderungsgrund"
          className="input"
          placeholder="z. B. Kunde hat Teilnehmerzahl erhöht"
          defaultValue={values.aenderungsgrund ?? ""}
          autoComplete="off"
        />
      </Field>

      <p className="rounded-xl border border-line bg-surface-muted/60 px-4 py-3 text-xs leading-relaxed text-ink-soft">
        <span className="font-medium text-ink">Hinweis zum Status:</span> Angebots- und Veranstaltungsstatus sind frei
        wählbar. Der Status <span className="font-medium text-ink">Bestätigt</span> setzt voraus, dass die erforderliche
        Anzahlung eingegangen ist. Der <span className="font-medium text-ink">Anzahlungsstatus</span> und die
        <span className="font-medium text-ink"> Dienstleister-Buchungsfrist</span> werden automatisch berechnet und sind
        daher hier nicht editierbar.
      </p>

      <div className="flex items-center gap-3">
        <SubmitButton>{submitLabel}</SubmitButton>
      </div>
    </form>
  );
}

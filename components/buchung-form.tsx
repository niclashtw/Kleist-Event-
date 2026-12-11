"use client";

import { useActionState, useState } from "react";
import { AlertTriangle } from "lucide-react";
import { Field } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { BESTAETIGUNGSGRUNDLAGEN, BUCHUNGSSTATUS, optionLabel, unverbindlicheBuchungsstatus } from "@/lib/options";
import { formatCents, parseEuroToCents } from "@/lib/money";
import type { FormState } from "@/lib/forms";

type BuchungAction = (state: FormState, formData: FormData) => Promise<FormState>;

const BESTAETIGT_OPTION = BUCHUNGSSTATUS.find((option) => option.value === "BESTAETIGT");

export type BudgetKontext = {
  budgetCent: number | null;
  /** Bisherige verbindliche Kostensumme (ohne die bearbeitete Buchung). */
  verbindlichCent: number;
};

export function BuchungForm({
  action,
  initial,
  dienstleister,
  veranstaltungId,
  zeigeStatus = false,
  darfBestaetigen = false,
  sperrgrund,
  budget,
  vertraege = [],
  buchungId,
  submitLabel = "Anfrage speichern",
}: {
  action: BuchungAction;
  initial: FormState;
  dienstleister: Array<{ id: string; firma: string }>;
  veranstaltungId: string;
  zeigeStatus?: boolean;
  darfBestaetigen?: boolean;
  sperrgrund?: string | null;
  budget?: BudgetKontext;
  vertraege?: Array<{ id: string; bezeichnung: string; status: string }>;
  buchungId?: string;
  submitLabel?: string;
}) {
  const [state, formAction] = useActionState(action, initial);
  const values = state.values;
  const warBestaetigt = initial.values.status === "BESTAETIGT";
  const [status, setStatus] = useState(values.status ?? "ANGEFRAGT");
  const [bestaetigt, setBestaetigt] = useState(values.bestaetigt || values.geplan || "");
  const [prevState, setPrevState] = useState(state);
  const [formVersion, setFormVersion] = useState(0);

  // Nach jeder Server-Action setzt React das Formular zurück. Damit die Felder dabei nicht
  // auf veraltete Werte zurückspringen (z. B. der Status auf "Angefragt"), wird das Formular
  // bei jedem neuen Ergebnis neu aufgebaut und aus den zurückgegebenen Werten initialisiert.
  if (prevState !== state) {
    setPrevState(state);
    setFormVersion(formVersion + 1);
    setStatus(state.values.status ?? "ANGEFRAGT");
    setBestaetigt(state.values.bestaetigt || state.values.geplan || "");
  }

  const statusOptionen = unverbindlicheBuchungsstatus();
  if ((darfBestaetigen || warBestaetigt) && BESTAETIGT_OPTION) statusOptionen.push(BESTAETIGT_OPTION);

  const zeigtBestaetigung = status === "BESTAETIGT" && !warBestaetigt;
  const unterzeichneteVertraege = vertraege.filter((vertrag) => vertrag.status === "UNTERSCHRIEBEN");

  // Live-Vorschau der Budgetauswirkung einer verbindlichen Bestätigung.
  const bestaetigtCents = parseEuroToCents(bestaetigt);
  const zusatzCent = bestaetigtCents !== null && !Number.isNaN(bestaetigtCents) && bestaetigtCents > 0 ? bestaetigtCents : 0;
  const budgetCent = budget?.budgetCent ?? null;
  const verbindlichBisherCent = budget?.verbindlichCent ?? 0;
  const neueSummeCent = verbindlichBisherCent + zusatzCent;
  const ueberschreitungCent =
    budgetCent != null && budgetCent > 0 ? Math.max(0, neueSummeCent - budgetCent) : 0;
  const ueberschreitetBudget = ueberschreitungCent > 0;
  const zeigeFreigabe = ueberschreitetBudget || Boolean(state.errors.freigabe);

  return (
    <form key={formVersion} action={formAction} className="flex flex-col gap-6" noValidate>
      <input type="hidden" name="veranstaltungId" value={veranstaltungId} />

      <div className="grid gap-5 sm:grid-cols-2">
        <Field
          label="Dienstleister"
          htmlFor="dienstleisterId"
          required
          error={state.errors.dienstleisterId}
          hint="Beim Wechsel des Dienstleisters startet die Buchung wieder als „Angefragt“."
          className="sm:col-span-2"
        >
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
            <select
              id="status"
              name="status"
              className="select"
              defaultValue={values.status ?? "ANGEFRAGT"}
              onChange={(event) => setStatus(event.target.value)}
            >
              {statusOptionen.map((option) => (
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

      {zeigeStatus && zeigtBestaetigung ? (
        <div className="grid gap-5 rounded-xl border border-accent/30 bg-accent-soft/40 p-5 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <p className="text-sm font-semibold text-ink">Verbindliche Bestätigung</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-soft">
              Erfasst die tatsächlich vereinbarten Kosten und die Bestätigungsgrundlage. Eine mündliche Zusage genügt
              nicht.
            </p>
          </div>

          <Field
            label="Bestätigte Kosten (€)"
            htmlFor="bestaetigt"
            required
            error={state.errors.bestaetigt}
            hint="Die tatsächlich mit dem Dienstleister vereinbarten Kosten."
          >
            <input
              id="bestaetigt"
              name="bestaetigt"
              inputMode="decimal"
              className="input tabular-nums"
              value={bestaetigt}
              onChange={(event) => setBestaetigt(event.target.value)}
            />
          </Field>

          <Field label="Bestätigungsgrundlage" htmlFor="bestaetigungsgrundlage" required error={state.errors.bestaetigungsgrundlage}>
            <select
              id="bestaetigungsgrundlage"
              name="bestaetigungsgrundlage"
              className="select"
              defaultValue={values.bestaetigungsgrundlage ?? ""}
            >
              <option value="">Bitte wählen…</option>
              {BESTAETIGUNGSGRUNDLAGEN.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </Field>

          {vertraege.length > 0 ? (
            <Field
              label="Unterzeichneter Vertrag als Grundlage"
              htmlFor="bestaetigenderVertragId"
              required
              error={state.errors.bestaetigenderVertragId}
              className="sm:col-span-2"
              hint="Für diese Buchung sind Verträge hinterlegt. Wählen Sie den beidseitig unterzeichneten Vertrag mit hinterlegter Unterlage."
            >
              <select
                id="bestaetigenderVertragId"
                name="bestaetigenderVertragId"
                className="select"
                defaultValue={values.bestaetigenderVertragId ?? ""}
              >
                <option value="">Bitte wählen…</option>
                {unterzeichneteVertraege.map((vertrag) => (
                  <option key={vertrag.id} value={vertrag.id}>
                    {vertrag.bezeichnung}
                  </option>
                ))}
              </select>
              {unterzeichneteVertraege.length === 0 ? (
                <p className="mt-2 text-xs text-warn-ink">
                  Es ist noch kein unterzeichneter Vertrag mit Unterlage hinterlegt.{" "}
                  <a href={`/vertraege/neu?buchungId=${buchungId ?? ""}`} className="font-medium underline">
                    Vertrag hinterlegen
                  </a>
                </p>
              ) : null}
            </Field>
          ) : null}

          {budget ? (
            <div className="rounded-lg border border-line bg-surface/70 p-4 sm:col-span-2">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Auswirkung auf das Budget</p>
              <dl className="mt-2 grid gap-x-6 gap-y-1 text-sm sm:grid-cols-3">
                <div className="flex items-center justify-between gap-2 sm:block">
                  <dt className="text-ink-soft">Bisher verbindlich</dt>
                  <dd className="tabular-nums text-ink">{formatCents(verbindlichBisherCent)}</dd>
                </div>
                <div className="flex items-center justify-between gap-2 sm:block">
                  <dt className="text-ink-soft">Diese Buchung</dt>
                  <dd className="tabular-nums text-ink">{formatCents(zusatzCent)}</dd>
                </div>
                <div className="flex items-center justify-between gap-2 sm:block">
                  <dt className="text-ink-soft">Neue verbindliche Summe</dt>
                  <dd className="font-semibold tabular-nums text-ink">{formatCents(neueSummeCent)}</dd>
                </div>
              </dl>
              {ueberschreitetBudget ? (
                <p className="mt-3 flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs leading-relaxed text-red-800">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
                  <span>
                    <span className="font-semibold">Budgetüberschreitung: {formatCents(ueberschreitungCent)}.</span>{" "}
                    Diese Buchung überschreitet das Budget. Ohne ausdrückliche Freigabe kann sie nicht verbindlich
                    gespeichert werden.
                  </span>
                </p>
              ) : null}
            </div>
          ) : null}

          {zeigeFreigabe ? (
            <div className="flex flex-col gap-3 rounded-xl border border-red-200 bg-red-50/70 p-4 sm:col-span-2">
              <label className="flex items-start gap-2 text-sm font-medium text-red-900">
                <input type="checkbox" name="freigabe" className="mt-0.5 h-4 w-4" />
                <span>Budgetüberschreitung ausdrücklich freigeben</span>
              </label>
              {state.errors.freigabe ? (
                <p className="text-xs font-medium text-red-600" role="alert">
                  {state.errors.freigabe}
                </p>
              ) : null}
              <div className="flex flex-col">
                <label htmlFor="freigabeBegruendung" className="label">
                  Begründung (optional)
                </label>
                <textarea
                  id="freigabeBegruendung"
                  name="freigabeBegruendung"
                  rows={2}
                  className="input"
                  placeholder="z. B. kurzfristig benötigte Zusatzleistung"
                />
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {zeigeStatus && warBestaetigt ? (
        <p className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs leading-relaxed text-emerald-900">
          <span className="font-medium">Bereits verbindlich bestätigt.</span> Bestätigte Kosten:{" "}
          {formatCents(parseEuroToCents(initial.values.bestaetigt))} · Grundlage:{" "}
          {optionLabel(BESTAETIGUNGSGRUNDLAGEN, initial.values.bestaetigungsgrundlage)}
        </p>
      ) : null}

      {zeigeStatus && !darfBestaetigen && !warBestaetigt ? (
        <p className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs leading-relaxed text-amber-900">
          <span className="font-medium">Verbindliche Bestätigung gesperrt:</span>{" "}
          {sperrgrund ?? "Die erforderliche Anzahlung ist noch nicht vollständig eingegangen."}
        </p>
      ) : null}

      {!zeigeStatus ? (
        <p className="rounded-xl border border-line bg-surface-muted/60 px-4 py-3 text-xs leading-relaxed text-ink-soft">
          <span className="font-medium text-ink">Unverbindliche Anfrage:</span> Die geplanten Kosten sind eine Prognose.
          Verbindliche Buchungen sind erst nach Eingang der erforderlichen Anzahlung möglich.
        </p>
      ) : null}

      <div className="flex items-center gap-3">
        <SubmitButton>{submitLabel}</SubmitButton>
      </div>
    </form>
  );
}

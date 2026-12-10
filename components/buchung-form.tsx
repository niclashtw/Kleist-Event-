"use client";

import { useActionState, useState } from "react";
import { Field } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { BESTAETIGUNGSGRUNDLAGEN, BUCHUNGSSTATUS, optionLabel, unverbindlicheBuchungsstatus } from "@/lib/options";
import { formatCents, parseEuroToCents } from "@/lib/money";
import type { FormState } from "@/lib/forms";

type BuchungAction = (state: FormState, formData: FormData) => Promise<FormState>;

const BESTAETIGT_OPTION = BUCHUNGSSTATUS.find((option) => option.value === "BESTAETIGT");

export function BuchungForm({
  action,
  initial,
  dienstleister,
  veranstaltungId,
  zeigeStatus = false,
  darfBestaetigen = false,
  sperrgrund,
  submitLabel = "Anfrage speichern",
}: {
  action: BuchungAction;
  initial: FormState;
  dienstleister: Array<{ id: string; firma: string }>;
  veranstaltungId: string;
  zeigeStatus?: boolean;
  darfBestaetigen?: boolean;
  sperrgrund?: string | null;
  submitLabel?: string;
}) {
  const [state, formAction] = useActionState(action, initial);
  const values = state.values;
  const warBestaetigt = initial.values.status === "BESTAETIGT";
  const [status, setStatus] = useState(values.status ?? "ANGEFRAGT");
  const [prevState, setPrevState] = useState(state);
  const [formVersion, setFormVersion] = useState(0);

  // Nach jeder Server-Action setzt React das Formular zurück. Damit die Felder dabei nicht
  // auf veraltete Werte zurückspringen (z. B. der Status auf "Angefragt"), wird das Formular
  // bei jedem neuen Ergebnis neu aufgebaut und aus den zurückgegebenen Werten initialisiert.
  if (prevState !== state) {
    setPrevState(state);
    setFormVersion(formVersion + 1);
    setStatus(state.values.status ?? "ANGEFRAGT");
  }

  const statusOptionen = unverbindlicheBuchungsstatus();
  if ((darfBestaetigen || warBestaetigt) && BESTAETIGT_OPTION) statusOptionen.push(BESTAETIGT_OPTION);

  const zeigtBestaetigung = status === "BESTAETIGT" && !warBestaetigt;

  return (
    <form key={formVersion} action={formAction} className="flex flex-col gap-6" noValidate>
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
              defaultValue={values.bestaetigt ?? values.geplant ?? ""}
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

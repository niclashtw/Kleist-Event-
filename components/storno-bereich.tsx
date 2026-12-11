"use client";

import { useActionState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { SubmitButton } from "@/components/submit-button";
import { createStornoStufe, deleteStornoStufe } from "@/app/vertraege/actions";
import { emptyFormState, type FormState } from "@/lib/forms";
import { formatCents } from "@/lib/money";

export type StornoStufeEintrag = {
  id: string;
  bezeichnung: string | null;
  fristTage: number | null;
  gebuehrProzent: number | null;
  gebuehrCent: number | null;
  bezugsgroesse: string | null;
  beschreibung: string | null;
};

export function StornoBereich({
  vertragId,
  stufen,
  zurueck,
  darfBearbeiten,
}: {
  vertragId: string;
  stufen: StornoStufeEintrag[];
  zurueck: string;
  darfBearbeiten: boolean;
}) {
  const [state, formAction] = useActionState(createStornoStufe, emptyFormState as FormState);

  return (
    <div className="flex flex-col gap-4">
      {stufen.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line bg-surface-inset px-4 py-3 text-sm text-muted">
          Keine strukturierten Stornostufen hinterlegt.
        </p>
      ) : (
        <ol className="divide-y divide-line overflow-hidden rounded-xl border border-line">
          {stufen.map((stufe) => (
            <li key={stufe.id} className="flex items-start justify-between gap-3 bg-surface px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-medium text-ink">
                  {stufe.bezeichnung?.trim() ||
                    (stufe.fristTage !== null ? `Bis ${stufe.fristTage} Tage vor der Veranstaltung` : "Stornostufe")}
                </p>
                <p className="mt-0.5 flex flex-wrap gap-x-3 gap-y-0.5 text-xs text-ink-soft">
                  {stufe.fristTage !== null ? <span className="tabular-nums">{stufe.fristTage} Tage vorher</span> : null}
                  {stufe.gebuehrProzent !== null ? <span className="tabular-nums">{stufe.gebuehrProzent} %</span> : null}
                  {stufe.gebuehrCent !== null ? <span className="tabular-nums">{formatCents(stufe.gebuehrCent)}</span> : null}
                  {stufe.bezugsgroesse ? <span>Bezug: {stufe.bezugsgroesse}</span> : null}
                </p>
                {stufe.beschreibung ? <p className="mt-1 text-xs text-muted">{stufe.beschreibung}</p> : null}
              </div>
              {darfBearbeiten ? (
                <form action={deleteStornoStufe}>
                  <input type="hidden" name="id" value={stufe.id} />
                  <input type="hidden" name="zurueck" value={zurueck} />
                  <button type="submit" className="btn btn-ghost px-2 py-1 text-xs text-danger-ink" aria-label="Stornostufe löschen">
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </form>
              ) : null}
            </li>
          ))}
        </ol>
      )}

      {darfBearbeiten ? (
        <form action={formAction} className="grid gap-4 rounded-xl border border-line bg-surface-inset p-4 sm:grid-cols-2">
          <input type="hidden" name="vertragId" value={vertragId} />
          <input type="hidden" name="zurueck" value={zurueck} />
          <div className="sm:col-span-2">
            <label htmlFor="storno-bezeichnung" className="label">
              Bezeichnung
            </label>
            <input id="storno-bezeichnung" name="bezeichnung" className="input" placeholder="z. B. Bis 30 Tage vorher" defaultValue={state.values.bezeichnung ?? ""} />
          </div>
          <div>
            <label htmlFor="storno-frist" className="label">
              Frist (Tage vor Veranstaltung)
            </label>
            <input id="storno-frist" name="fristTage" inputMode="numeric" className="input tabular-nums" placeholder="z. B. 30" defaultValue={state.values.fristTage ?? ""} />
            {state.errors.fristTage ? <p className="mt-1 text-xs text-danger-ink">{state.errors.fristTage}</p> : null}
          </div>
          <div>
            <label htmlFor="storno-prozent" className="label">
              Gebühr (%)
            </label>
            <input id="storno-prozent" name="gebuehrProzent" inputMode="numeric" className="input tabular-nums" placeholder="z. B. 50" defaultValue={state.values.gebuehrProzent ?? ""} />
            {state.errors.gebuehrProzent ? <p className="mt-1 text-xs text-danger-ink">{state.errors.gebuehrProzent}</p> : null}
          </div>
          <div>
            <label htmlFor="storno-gebuehr" className="label">
              Feste Gebühr (€)
            </label>
            <input id="storno-gebuehr" name="gebuehr" inputMode="decimal" className="input tabular-nums" placeholder="z. B. 250,00" defaultValue={state.values.gebuehr ?? ""} />
            {state.errors.gebuehr ? <p className="mt-1 text-xs text-danger-ink">{state.errors.gebuehr}</p> : null}
          </div>
          <div>
            <label htmlFor="storno-bezug" className="label">
              Bezugsgröße
            </label>
            <input id="storno-bezug" name="bezugsgroesse" className="input" placeholder="z. B. Auftragswert" defaultValue={state.values.bezugsgroesse ?? ""} />
          </div>
          <div className="sm:col-span-2">
            <label htmlFor="storno-beschreibung" className="label">
              Ergänzende Beschreibung
            </label>
            <textarea id="storno-beschreibung" name="beschreibung" rows={2} className="input" defaultValue={state.values.beschreibung ?? ""} />
          </div>
          <div className="sm:col-span-2">
            <SubmitButton pendingLabel="Wird gespeichert…">
              <Plus className="h-4 w-4" />
              Stornostufe hinzufügen
            </SubmitButton>
          </div>
        </form>
      ) : (
        <p className="rounded-xl border border-line bg-surface-muted/60 px-4 py-3 text-xs text-ink-soft">
          Unterzeichnete Verträge sind unveränderlich. Änderungen der Stornobedingungen dokumentieren Sie über einen
          Nachtrag.
        </p>
      )}
    </div>
  );
}

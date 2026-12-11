"use client";

import { useActionState } from "react";
import { CheckCircle2, Plus, ShieldCheck, Trash2 } from "lucide-react";
import { Badge } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { VertragDokumente, type DokumentEintrag } from "@/components/vertrag-dokumente";
import { confirmNachtrag, createNachtrag, deleteNachtrag } from "@/app/vertraege/actions";
import { emptyFormState, type FormState } from "@/lib/forms";
import { NACHTRAG_GRUNDLAGEN, NACHTRAGSTATUS, optionLabel, optionTone } from "@/lib/options";
import { formatCents } from "@/lib/money";
import { formatDate } from "@/lib/format";

export type NachtragEintrag = {
  id: string;
  bezeichnung: string;
  beschreibung: string | null;
  datum: Date | string | null;
  aenderungCent: number;
  status: string;
  bestaetigungsgrundlage: string | null;
  bestaetigtAm: Date | string | null;
  stornobedingungen: string | null;
  dokumente: DokumentEintrag[];
};

function deltaText(cent: number): string {
  if (cent === 0) return "Keine finanzielle Änderung";
  return `${cent > 0 ? "+" : "−"}${formatCents(Math.abs(cent))}`;
}

function NachtragZeile({
  nachtrag,
  zurueck,
  buchungVerbindlich,
}: {
  nachtrag: NachtragEintrag;
  zurueck: string;
  buchungVerbindlich: boolean;
}) {
  const [state, formAction] = useActionState(confirmNachtrag.bind(null, nachtrag.id), emptyFormState as FormState);
  const verbindlich = nachtrag.status === "VERBINDLICH";

  return (
    <li className="bg-surface px-4 py-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-medium text-ink">{nachtrag.bezeichnung}</p>
          <p className="mt-0.5 text-xs text-muted">
            {nachtrag.datum ? `Nachtragsdatum: ${formatDate(nachtrag.datum)}` : "Kein Nachtragsdatum"}
          </p>
          {nachtrag.beschreibung ? <p className="mt-1 text-sm text-ink-soft">{nachtrag.beschreibung}</p> : null}
          {nachtrag.stornobedingungen ? (
            <p className="mt-1 text-xs text-ink-soft">Stornobedingungen: {nachtrag.stornobedingungen}</p>
          ) : null}
        </div>
        <div className="flex flex-col items-end gap-1.5">
          <Badge tone={optionTone(NACHTRAGSTATUS, nachtrag.status)}>{optionLabel(NACHTRAGSTATUS, nachtrag.status)}</Badge>
          <span
            className={`text-sm font-semibold tabular-nums ${nachtrag.aenderungCent > 0 ? "text-danger-ink" : nachtrag.aenderungCent < 0 ? "text-ok-ink" : "text-muted"}`}
          >
            {deltaText(nachtrag.aenderungCent)}
          </span>
        </div>
      </div>

      {verbindlich ? (
        <div className="mt-3 rounded-xl border border-ok-line bg-ok-soft/50 px-3 py-2.5 text-xs text-ok-ink">
          <p className="flex items-center gap-2 font-medium">
            <CheckCircle2 className="h-3.5 w-3.5" />
            Verbindlich bestätigt am {formatDate(nachtrag.bestaetigtAm)} · Grundlage:{" "}
            {optionLabel(NACHTRAG_GRUNDLAGEN, nachtrag.bestaetigungsgrundlage)}
          </p>
          {nachtrag.dokumente.length > 0 ? (
            <div className="mt-2">
              <VertragDokumente dokumente={nachtrag.dokumente} nachtragId={nachtrag.id} zurueck={zurueck} darfLoeschen={false} />
            </div>
          ) : null}
        </div>
      ) : (
        <div className="mt-3 flex flex-col gap-3">
          <form action={formAction} className="grid gap-3 rounded-xl border border-line bg-surface-inset p-3 sm:grid-cols-2">
            <input type="hidden" name="zurueck" value={zurueck} />
            <div>
              <label htmlFor={`grundlage-${nachtrag.id}`} className="label">
                Bestätigungsgrundlage
              </label>
              <select id={`grundlage-${nachtrag.id}`} name="bestaetigungsgrundlage" className="select" defaultValue={state.values.bestaetigungsgrundlage ?? ""}>
                <option value="">Bitte wählen…</option>
                {NACHTRAG_GRUNDLAGEN.map((option) => (
                  <option key={option.value} value={option.value}>
                    {option.label}
                  </option>
                ))}
              </select>
              {state.errors.bestaetigungsgrundlage ? (
                <p className="mt-1 text-xs font-medium text-danger-ink">{state.errors.bestaetigungsgrundlage}</p>
              ) : null}
            </div>
            <div>
              <label className="flex items-start gap-2 pt-6 text-xs font-medium text-ink">
                <input type="checkbox" name="freigabe" className="mt-0.5 h-4 w-4" />
                <span>Budgetüberschreitung ausdrücklich freigeben (falls erforderlich)</span>
              </label>
              {state.errors.freigabe ? <p className="mt-1 text-xs font-medium text-danger-ink">{state.errors.freigabe}</p> : null}
            </div>
            {state.errors.freigabe ? (
              <div className="sm:col-span-2">
                <label htmlFor={`begr-${nachtrag.id}`} className="label">
                  Begründung (optional)
                </label>
                <input id={`begr-${nachtrag.id}`} name="freigabeBegruendung" className="input" />
              </div>
            ) : null}
            <div className="flex items-center gap-2 sm:col-span-2">
              <SubmitButton pendingLabel="Wird bestätigt…" className="btn btn-primary">
                <ShieldCheck className="h-4 w-4" />
                Verbindlich bestätigen
              </SubmitButton>
              <span className="text-xs text-muted">
                {buchungVerbindlich ? "Nur mit dokumentierter Grundlage." : "Buchung ist noch nicht verbindlich."}
              </span>
            </div>
          </form>
          <div className="flex items-center justify-between gap-3">
            <p className="text-xs text-muted">
              Ursprüngliche bestätigte Buchungskosten bleiben erhalten; dieser Nachtrag wirkt nur als Delta.
            </p>
            <form action={deleteNachtrag}>
              <input type="hidden" name="id" value={nachtrag.id} />
              <input type="hidden" name="zurueck" value={zurueck} />
              <button type="submit" className="btn btn-ghost px-2 py-1 text-xs text-danger-ink" aria-label="Nachtrag löschen">
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        </div>
      )}
    </li>
  );
}

export function NachtragBereich({
  vertragId,
  nachtraege,
  zurueck,
  buchungVerbindlich,
  vertragUnterzeichnet,
}: {
  vertragId: string;
  nachtraege: NachtragEintrag[];
  zurueck: string;
  buchungVerbindlich: boolean;
  vertragUnterzeichnet: boolean;
}) {
  const [state, formAction] = useActionState(createNachtrag, emptyFormState as FormState);

  return (
    <div className="flex flex-col gap-4">
      <form action={formAction} className="grid gap-4 rounded-xl border border-line bg-surface-inset p-4 sm:grid-cols-2">
        <input type="hidden" name="vertragId" value={vertragId} />
        <input type="hidden" name="zurueck" value={zurueck} />
        <div className="sm:col-span-2">
          <label htmlFor="nachtrag-bezeichnung" className="label">
            Bezeichnung
          </label>
          <input
            id="nachtrag-bezeichnung"
            name="bezeichnung"
            className="input"
            placeholder="z. B. Zusätzliche Catering-Leistungen"
            defaultValue={state.values.bezeichnung ?? ""}
          />
          {state.errors.bezeichnung ? <p className="mt-1 text-xs text-danger-ink">{state.errors.bezeichnung}</p> : null}
        </div>
        <div>
          <label htmlFor="nachtrag-aenderung" className="label">
            Finanzielle Änderung (€)
          </label>
          <input
            id="nachtrag-aenderung"
            name="aenderung"
            inputMode="decimal"
            className="input tabular-nums"
            placeholder="z. B. 500,00 oder -250,00"
            defaultValue={state.values.aenderung ?? ""}
          />
          {state.errors.aenderung ? <p className="mt-1 text-xs text-danger-ink">{state.errors.aenderung}</p> : null}
        </div>
        <div>
          <label htmlFor="nachtrag-datum" className="label">
            Nachtragsdatum
          </label>
          <input id="nachtrag-datum" name="datum" type="date" className="input tabular-nums" defaultValue={state.values.datum ?? ""} />
          {state.errors.datum ? <p className="mt-1 text-xs text-danger-ink">{state.errors.datum}</p> : null}
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="nachtrag-beschreibung" className="label">
            Beschreibung
          </label>
          <textarea id="nachtrag-beschreibung" name="beschreibung" rows={2} className="input" defaultValue={state.values.beschreibung ?? ""} />
        </div>
        <div className="sm:col-span-2">
          <label htmlFor="nachtrag-storno" className="label">
            Änderung der Stornobedingungen (optional)
          </label>
          <textarea id="nachtrag-storno" name="stornobedingungen" rows={2} className="input" defaultValue={state.values.stornobedingungen ?? ""} />
        </div>
        <div className="sm:col-span-2">
          <SubmitButton pendingLabel="Wird gespeichert…">
            <Plus className="h-4 w-4" />
            Nachtrag anlegen
          </SubmitButton>
        </div>
      </form>

      {!vertragUnterzeichnet ? (
        <p className="rounded-xl border border-warn-line bg-warn-soft px-4 py-3 text-xs text-warn-ink">
          Nachträge können erst verbindlich bestätigt werden, wenn der Vertrag beidseitig unterzeichnet ist.
        </p>
      ) : null}

      {nachtraege.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line bg-surface-inset px-4 py-3 text-sm text-muted">
          Noch keine Nachträge erfasst.
        </p>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">
          {nachtraege.map((nachtrag) => (
            <NachtragZeile key={nachtrag.id} nachtrag={nachtrag} zurueck={zurueck} buchungVerbindlich={buchungVerbindlich} />
          ))}
        </ul>
      )}
    </div>
  );
}

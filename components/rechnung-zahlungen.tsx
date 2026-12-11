"use client";

import { useActionState } from "react";
import { Link2, Link2Off, Plus, Receipt, Trash2 } from "lucide-react";
import { Field } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { emptyFormState, type FormState } from "@/lib/forms";
import {
  createZahlung,
  deleteZahlung,
  hebeAnzahlungZuordnungAuf,
  korrigiereZahlung,
  ordneAnzahlungZu,
} from "@/app/rechnungen/actions";
import { formatCents } from "@/lib/money";
import { formatDate, toDateInput } from "@/lib/format";

export type ZahlungEintrag = {
  id: string;
  betragCent: number;
  zahlungsdatum: Date | string;
  referenz: string | null;
  notiz: string | null;
};

export type AnzahlungEintrag = {
  id: string;
  betragCent: number;
  eingangAm: Date | string;
  notiz: string | null;
};

export function RechnungZahlungen({
  rechnungId,
  zahlungen,
  formToken,
  zurueck,
}: {
  rechnungId: string;
  zahlungen: ZahlungEintrag[];
  formToken: string;
  zurueck: string;
}) {
  const [state, formAction] = useActionState(createZahlung, emptyFormState as FormState);

  return (
    <div className="flex flex-col gap-4">
      {zahlungen.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line bg-surface-inset px-4 py-3 text-sm text-muted">
          Noch keine Zahlungen erfasst.
        </p>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">
          {zahlungen.map((zahlung) => (
            <li key={zahlung.id} className="bg-surface px-4 py-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <Receipt className="h-4 w-4 shrink-0 text-brand-strong" />
                  <div className="min-w-0">
                    <p className="text-sm font-semibold tabular-nums text-ink">{formatCents(zahlung.betragCent)}</p>
                    <p className="text-xs text-muted">
                      {formatDate(zahlung.zahlungsdatum)}
                      {zahlung.referenz ? ` · ${zahlung.referenz}` : ""}
                    </p>
                  </div>
                </div>
                <form action={deleteZahlung}>
                  <input type="hidden" name="id" value={zahlung.id} />
                  <button
                    type="submit"
                    className="btn btn-ghost px-2 py-1 text-xs text-danger-ink"
                    aria-label="Zahlung löschen"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </form>
              </div>
              <details className="mt-2">
                <summary className="cursor-pointer text-xs font-medium text-brand-strong">Zahlung korrigieren</summary>
                <KorrekturForm zahlung={zahlung} />
              </details>
            </li>
          ))}
        </ul>
      )}

      <form action={formAction} className="rounded-xl border border-line bg-surface-inset p-4">
        <input type="hidden" name="rechnungId" value={rechnungId} />
        <input type="hidden" name="formToken" value={formToken} />
        <p className="mb-3 flex items-center gap-2 text-sm font-semibold text-ink">
          <Plus className="h-4 w-4" />
          Zahlung erfassen
        </p>
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Betrag (€)" htmlFor="zahlung-betrag" required error={state.errors.betrag}>
            <input id="zahlung-betrag" name="betrag" className="input" inputMode="decimal" />
          </Field>
          <Field label="Zahlungsdatum" htmlFor="zahlung-datum" required error={state.errors.zahlungsdatum}>
            <input id="zahlung-datum" name="zahlungsdatum" type="date" className="input" />
          </Field>
          <Field label="Referenz" htmlFor="zahlung-referenz" error={state.errors.referenz} hint="Optional">
            <input id="zahlung-referenz" name="referenz" className="input" />
          </Field>
          <Field label="Notiz" htmlFor="zahlung-notiz" error={state.errors.notiz} hint="Optional">
            <input id="zahlung-notiz" name="notiz" className="input" />
          </Field>
        </div>
        {state.errors.rechnungId ? (
          <p className="mt-2 text-xs font-medium text-danger-ink" role="alert">
            {state.errors.rechnungId}
          </p>
        ) : null}
        <div className="mt-3">
          <SubmitButton pendingLabel="Wird erfasst…">Zahlung speichern</SubmitButton>
        </div>
      </form>
    </div>
  );
}

function KorrekturForm({ zahlung }: { zahlung: ZahlungEintrag }) {
  const aktion = korrigiereZahlung.bind(null, zahlung.id);
  const [state, formAction] = useActionState(aktion, emptyFormState as FormState);
  return (
    <form action={formAction} className="mt-3 grid gap-3 sm:grid-cols-3">
      <Field label="Betrag (€)" htmlFor={`k-betrag-${zahlung.id}`} required error={state.errors.betrag}>
        <input
          id={`k-betrag-${zahlung.id}`}
          name="betrag"
          className="input"
          inputMode="decimal"
          defaultValue={(zahlung.betragCent / 100).toFixed(2).replace(".", ",")}
        />
      </Field>
      <Field label="Zahlungsdatum" htmlFor={`k-datum-${zahlung.id}`} required error={state.errors.zahlungsdatum}>
        <input
          id={`k-datum-${zahlung.id}`}
          name="zahlungsdatum"
          type="date"
          className="input"
          defaultValue={toDateInput(zahlung.zahlungsdatum)}
        />
      </Field>
      <Field label="Referenz" htmlFor={`k-ref-${zahlung.id}`} error={state.errors.referenz} hint="Optional">
        <input id={`k-ref-${zahlung.id}`} name="referenz" className="input" defaultValue={zahlung.referenz ?? ""} />
      </Field>
      <div className="sm:col-span-3">
        <SubmitButton pendingLabel="Wird gespeichert…">Korrektur speichern</SubmitButton>
      </div>
    </form>
  );
}

export function RechnungAnzahlungen({
  rechnungId,
  verknuepfte,
  offene,
  zurueck,
}: {
  rechnungId: string;
  verknuepfte: AnzahlungEintrag[];
  offene: AnzahlungEintrag[];
  zurueck: string;
}) {
  const [state, formAction] = useActionState(ordneAnzahlungZu, emptyFormState as FormState);

  return (
    <div className="flex flex-col gap-4">
      <div className="rounded-xl border border-info-line bg-info-soft px-4 py-3 text-sm text-info-ink">
        Anzahlungsrechnungen werden über die tatsächlichen Zahlungseingänge der Veranstaltung beglichen. Eine
        Zuordnung erzeugt keine neue Geldbewegung und verändert BR01 nicht.
      </div>

      {verknuepfte.length === 0 ? (
        <p className="rounded-xl border border-dashed border-line bg-surface-inset px-4 py-3 text-sm text-muted">
          Noch keine Anzahlung zugeordnet.
        </p>
      ) : (
        <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">
          {verknuepfte.map((anzahlung) => (
            <li key={anzahlung.id} className="flex items-center justify-between gap-3 bg-surface px-4 py-3">
              <div className="flex min-w-0 items-center gap-2.5">
                <Link2 className="h-4 w-4 shrink-0 text-ok-ink" />
                <div>
                  <p className="text-sm font-semibold tabular-nums text-ink">{formatCents(anzahlung.betragCent)}</p>
                  <p className="text-xs text-muted">{formatDate(anzahlung.eingangAm)}</p>
                </div>
              </div>
              <form action={hebeAnzahlungZuordnungAuf}>
                <input type="hidden" name="anzahlungId" value={anzahlung.id} />
                <button type="submit" className="btn btn-ghost px-2 py-1 text-xs text-ink-soft">
                  <Link2Off className="h-3.5 w-3.5" />
                  Zuordnung aufheben
                </button>
              </form>
            </li>
          ))}
        </ul>
      )}

      <form action={formAction} className="rounded-xl border border-line bg-surface-inset p-4">
        <input type="hidden" name="rechnungId" value={rechnungId} />
        <p className="mb-3 text-sm font-semibold text-ink">Bestehende Anzahlung zuordnen</p>
        {offene.length === 0 ? (
          <p className="text-sm text-muted">Keine nicht zugeordneten Anzahlungen dieser Veranstaltung vorhanden.</p>
        ) : (
          <>
            <Field label="Anzahlung" htmlFor="anzahlungId" required error={state.errors.anzahlungId ?? state.errors.rechnungId}>
              <select id="anzahlungId" name="anzahlungId" className="select">
                <option value="">Bitte wählen…</option>
                {offene.map((anzahlung) => (
                  <option key={anzahlung.id} value={anzahlung.id}>
                    {formatCents(anzahlung.betragCent)} · {formatDate(anzahlung.eingangAm)}
                  </option>
                ))}
              </select>
            </Field>
            <div className="mt-3">
              <SubmitButton pendingLabel="Wird zugeordnet…">Zuordnen</SubmitButton>
            </div>
          </>
        )}
      </form>
    </div>
  );
}

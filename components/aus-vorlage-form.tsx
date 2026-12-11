"use client";

import { useActionState, useState } from "react";
import { CalendarClock, Info } from "lucide-react";
import { Field } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { formatDate, addDays, parseDateInput } from "@/lib/format";
import { formatCents } from "@/lib/money";
import type { FormState } from "@/lib/forms";

type AusVorlageAction = (state: FormState, formData: FormData) => Promise<FormState>;

export type VorlageZurAuswahl = {
  id: string;
  name: string;
  kundeId: string | null;
  art: string | null;
  typischeTeilnehmerzahl: number | null;
  typischerOrt: string | null;
  budgetRichtwertCent: number | null;
  dienstleister: Array<{ id: string; leistung: string; richtwertCent: number | null; dienstleisterId: string | null; dienstleisterFirma: string | null }>;
  aufgaben: Array<{ id: string; bezeichnung: string; faelligkeitVersatzTage: number | null }>;
  termine: Array<{ id: string; bezeichnung: string; datumVersatzTage: number }>;
};

export function AusVorlageForm({
  action,
  initial,
  kunden,
  dienstleister,
  vorlage,
  formToken,
}: {
  action: AusVorlageAction;
  initial: FormState;
  kunden: Array<{ id: string; name: string }>;
  dienstleister: Array<{ id: string; firma: string }>;
  vorlage: VorlageZurAuswahl;
  formToken: string;
}) {
  const [state, formAction] = useActionState(action, initial);
  const [prevState, setPrevState] = useState(state);
  const [formVersion, setFormVersion] = useState(0);

  const vorhandeneDienstleisterIds = new Set(dienstleister.map((eintrag) => eintrag.id));

  const [datum, setDatum] = useState(state.values.datum ?? initial.values.datum ?? "");
  const [kundeId, setKundeId] = useState(
    state.values.kundeId ?? initial.values.kundeId ?? vorlage.kundeId ?? "",
  );
  const [auswahl, setAuswahl] = useState<Record<string, string>>(() => {
    const start: Record<string, string> = {};
    for (const position of vorlage.dienstleister) {
      start[position.id] = position.dienstleisterId && vorhandeneDienstleisterIds.has(position.dienstleisterId) ? position.dienstleisterId : "";
    }
    return start;
  });

  if (prevState !== state) {
    setPrevState(state);
    setFormVersion(formVersion + 1);
    setDatum(state.values.datum ?? "");
    setKundeId(state.values.kundeId ?? "");
  }

  const values = state.values;
  const datumDate = parseDateInput(datum);

  return (
    <form key={formVersion} action={formAction} className="flex flex-col gap-6" noValidate>
      <input type="hidden" name="vorlageId" value={vorlage.id} />
      <input type="hidden" name="formToken" value={formToken} />

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Veranstaltungsname" htmlFor="bezeichnung" required error={state.errors.bezeichnung} className="sm:col-span-2">
          <input id="bezeichnung" name="bezeichnung" className="input" defaultValue={values.bezeichnung ?? vorlage.name} autoComplete="off" />
        </Field>

        <Field label="Kunde" htmlFor="kundeId" required error={state.errors.kundeId}>
          <select id="kundeId" name="kundeId" className="select" value={kundeId} onChange={(event) => setKundeId(event.target.value)}>
            <option value="">Bitte wählen…</option>
            {kunden.map((kunde) => (
              <option key={kunde.id} value={kunde.id}>
                {kunde.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Neues Veranstaltungsdatum" htmlFor="datum" required error={state.errors.datum} hint="Fristen und Termine werden aus diesem Datum neu berechnet.">
          <input id="datum" name="datum" type="date" className="input" value={datum} onChange={(event) => setDatum(event.target.value)} />
        </Field>

        <Field label="Teilnehmerzahl" htmlFor="teilnehmerzahl" error={state.errors.teilnehmerzahl}>
          <input id="teilnehmerzahl" name="teilnehmerzahl" type="number" min={1} step={1} className="input tabular-nums" defaultValue={values.teilnehmerzahl ?? vorlage.typischeTeilnehmerzahl ?? ""} />
        </Field>

        <Field label="Ort" htmlFor="ort">
          <input id="ort" name="ort" className="input" defaultValue={values.ort ?? vorlage.typischerOrt ?? ""} autoComplete="off" />
        </Field>

        <Field label="Auftragswert (€)" htmlFor="budget" error={state.errors.budget} hint="Historischer Budgetwert ist nur ein unverbindlicher Richtwert.">
          <input id="budget" name="budget" inputMode="decimal" className="input tabular-nums" defaultValue={values.budget ?? (vorlage.budgetRichtwertCent != null ? (vorlage.budgetRichtwertCent / 100).toFixed(2).replace(".", ",") : "")} />
        </Field>
      </div>

      {vorlage.dienstleister.length > 0 ? (
        <section className="rounded-xl border border-line bg-surface/60 p-4">
          <h3 className="font-display text-sm font-semibold tracking-tight text-ink">Dienstleisterpositionen (unverbindlich)</h3>
          <p className="mt-0.5 text-xs text-muted">
            Übernommene Positionen starten als „Geplant – noch nicht angefragt“. Fehlende Dienstleister bitte ersetzen
            oder überspringen.
          </p>
          <div className="mt-3 flex flex-col gap-2">
            {vorlage.dienstleister.map((position) => {
              const fehlt = !position.dienstleisterId || !vorhandeneDienstleisterIds.has(position.dienstleisterId);
              const wert = auswahl[position.id] ?? "";
              return (
                <div key={position.id} className="grid items-center gap-3 rounded-lg border border-line/70 bg-surface-muted/40 p-3 sm:grid-cols-[1fr_1fr_auto]">
                  <div>
                    <p className="text-sm font-medium text-ink">{position.leistung}</p>
                    <p className="text-xs text-muted">
                      {position.dienstleisterFirma ?? "Kein Dienstleister hinterlegt"}
                      {position.richtwertCent != null ? ` · Richtwert ${formatCents(position.richtwertCent)}` : ""}
                    </p>
                  </div>
                  <select className="select" value={wert} onChange={(event) => setAuswahl((alt) => ({ ...alt, [position.id]: event.target.value }))}>
                    <option value="">Überspringen</option>
                    {dienstleister.map((eintrag) => (
                      <option key={eintrag.id} value={eintrag.id}>
                        {eintrag.firma}
                      </option>
                    ))}
                  </select>
                  <span className="text-xs text-muted sm:text-right">{fehlt ? "Ersatz wählen oder überspringen" : ""}</span>
                  {wert ? <input type="hidden" name="dienstleisterPosition" value={`${position.id}|${wert}`} /> : null}
                </div>
              );
            })}
          </div>
        </section>
      ) : null}

      {vorlage.aufgaben.length > 0 ? (
        <section className="rounded-xl border border-line bg-surface/60 p-4">
          <h3 className="font-display text-sm font-semibold tracking-tight text-ink">Aufgaben (unfertig, Fristen neu berechnet)</h3>
          <ul className="mt-3 flex flex-col gap-2">
            {vorlage.aufgaben.map((aufgabe) => (
              <li key={aufgabe.id} className="flex items-center justify-between gap-3 rounded-lg border border-line/70 bg-surface-muted/40 px-3 py-2">
                <label className="flex items-center gap-2 text-sm text-ink">
                  <input type="checkbox" name="aufgabeId" value={aufgabe.id} defaultChecked className="h-4 w-4" />
                  {aufgabe.bezeichnung}
                </label>
                <span className="text-xs tabular-nums text-muted">
                  Frist: {aufgabe.faelligkeitVersatzTage == null || !datumDate ? "ohne" : formatDate(addDays(datumDate, aufgabe.faelligkeitVersatzTage))}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      {vorlage.termine.length > 0 ? (
        <section className="rounded-xl border border-line bg-surface/60 p-4">
          <h3 className="flex items-center gap-2 font-display text-sm font-semibold tracking-tight text-ink">
            <CalendarClock className="h-4 w-4" />
            Terminvorschläge (vorläufig)
          </h3>
          <p className="mt-0.5 text-xs text-muted">Übernommene Termine sind nur vorläufige Planungsvorschläge und keine vereinbarten Besprechungen.</p>
          <ul className="mt-3 flex flex-col gap-2">
            {vorlage.termine.map((termin) => (
              <li key={termin.id} className="flex items-center justify-between gap-3 rounded-lg border border-line/70 bg-surface-muted/40 px-3 py-2">
                <label className="flex items-center gap-2 text-sm text-ink">
                  <input type="checkbox" name="terminId" value={termin.id} defaultChecked className="h-4 w-4" />
                  {termin.bezeichnung}
                </label>
                <span className="text-xs tabular-nums text-muted">
                  {datumDate ? formatDate(addDays(datumDate, termin.datumVersatzTage)) : "Datum wählen"}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <p className="flex items-start gap-2 rounded-xl border border-line bg-surface-muted/60 px-4 py-3 text-xs leading-relaxed text-ink-soft">
        <Info className="mt-0.5 h-4 w-4 shrink-0" />
        <span>
          Die neue Veranstaltung beginnt unverbindlich (Status „Geplant“). Verträge, Rechnungen, Zahlungen, Anzahlungen,
          Budgetfreigaben und Risikoakzeptanzen werden nicht übernommen.
        </span>
      </p>

      <div className="flex items-center gap-3">
        <SubmitButton>Veranstaltung erstellen</SubmitButton>
      </div>
    </form>
  );
}

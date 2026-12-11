"use client";

import { useActionState, useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Field } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { VERANSTALTUNGSARTEN } from "@/lib/options";
import type { FormState } from "@/lib/forms";

type VorlageAction = (state: FormState, formData: FormData) => Promise<FormState>;

export type VorlagePositionDienstleister = { leistung: string; dienstleisterId: string; richtwert: string; gewerk: string };
export type VorlagePositionAufgabe = { bezeichnung: string; beschreibung: string; faelligkeitVersatzTage: string };
export type VorlagePositionTermin = {
  bezeichnung: string;
  beschreibung: string;
  datumVersatzTage: string;
  beginn: string;
  ende: string;
  ort: string;
};
export type VorlagePositionen = {
  dienstleister: VorlagePositionDienstleister[];
  aufgaben: VorlagePositionAufgabe[];
  termine: VorlagePositionTermin[];
};

export const LEERE_VORLAGE_POSITIONEN: VorlagePositionen = { dienstleister: [], aufgaben: [], termine: [] };

const LEERE_DIENSTLEISTER: VorlagePositionDienstleister = { leistung: "", dienstleisterId: "", richtwert: "", gewerk: "" };
const LEERE_AUFGABE: VorlagePositionAufgabe = { bezeichnung: "", beschreibung: "", faelligkeitVersatzTage: "" };
const LEERE_TERMIN: VorlagePositionTermin = {
  bezeichnung: "",
  beschreibung: "",
  datumVersatzTage: "0",
  beginn: "09:00",
  ende: "",
  ort: "",
};

export function VorlageForm({
  action,
  initial,
  kunden,
  dienstleister,
  initialPositionen = LEERE_VORLAGE_POSITIONEN,
  submitLabel = "Vorlage speichern",
}: {
  action: VorlageAction;
  initial: FormState;
  kunden: Array<{ id: string; name: string }>;
  dienstleister: Array<{ id: string; firma: string }>;
  initialPositionen?: VorlagePositionen;
  submitLabel?: string;
}) {
  const [state, formAction] = useActionState(action, initial);
  const [prevState, setPrevState] = useState(state);
  const [formVersion, setFormVersion] = useState(0);
  const [kundeId, setKundeId] = useState(state.values.kundeId ?? initial.values.kundeId ?? "");
  const [positionen, setPositionen] = useState<VorlagePositionen>(initialPositionen);

  if (prevState !== state) {
    setPrevState(state);
    setFormVersion(formVersion + 1);
    setKundeId(state.values.kundeId ?? "");
  }

  const values = state.values;

  function updateDienstleister(index: number, patch: Partial<VorlagePositionDienstleister>) {
    setPositionen((alt) => ({ ...alt, dienstleister: alt.dienstleister.map((row, i) => (i === index ? { ...row, ...patch } : row)) }));
  }
  function updateAufgabe(index: number, patch: Partial<VorlagePositionAufgabe>) {
    setPositionen((alt) => ({ ...alt, aufgaben: alt.aufgaben.map((row, i) => (i === index ? { ...row, ...patch } : row)) }));
  }
  function updateTermin(index: number, patch: Partial<VorlagePositionTermin>) {
    setPositionen((alt) => ({ ...alt, termine: alt.termine.map((row, i) => (i === index ? { ...row, ...patch } : row)) }));
  }

  return (
    <form key={formVersion} action={formAction} className="flex flex-col gap-6" noValidate>
      <input type="hidden" name="positionen" value={JSON.stringify(positionen)} />

      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Vorlagenname" htmlFor="name" required error={state.errors.name} className="sm:col-span-2">
          <input id="name" name="name" className="input" defaultValue={values.name ?? ""} placeholder="z. B. Firmen-Weihnachtsfeier" autoComplete="off" />
        </Field>

        <Field label="Zuordnung" htmlFor="kundeId" error={state.errors.kundeId} hint="Allgemeine Vorlagen sind für alle Kunden nutzbar; kundenbezogene nur für den gewählten Kunden.">
          <select id="kundeId" name="kundeId" className="select" value={kundeId} onChange={(event) => setKundeId(event.target.value)}>
            <option value="">Allgemein (kein Kunde)</option>
            {kunden.map((kunde) => (
              <option key={kunde.id} value={kunde.id}>
                {kunde.name}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Veranstaltungsart" htmlFor="art" error={state.errors.art}>
          <select id="art" name="art" className="select" defaultValue={values.art ?? ""}>
            <option value="">Keine Angabe</option>
            {VERANSTALTUNGSARTEN.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
        </Field>

        <Field label="Typische Teilnehmerzahl" htmlFor="typischeTeilnehmerzahl" error={state.errors.typischeTeilnehmerzahl}>
          <input id="typischeTeilnehmerzahl" name="typischeTeilnehmerzahl" type="number" min={1} step={1} className="input tabular-nums" defaultValue={values.typischeTeilnehmerzahl ?? ""} />
        </Field>

        <Field label="Typischer Ort" htmlFor="typischerOrt">
          <input id="typischerOrt" name="typischerOrt" className="input" defaultValue={values.typischerOrt ?? ""} autoComplete="off" />
        </Field>

        <Field label="Budgetrichtwert (€)" htmlFor="budgetRichtwert" error={state.errors.budgetRichtwert} hint="Unverbindlicher Richtwert, kein verbindliches Budget.">
          <input id="budgetRichtwert" name="budgetRichtwert" inputMode="decimal" className="input tabular-nums" defaultValue={values.budgetRichtwert ?? ""} />
        </Field>

        <Field label="Beschreibung" htmlFor="beschreibung" className="sm:col-span-2">
          <textarea id="beschreibung" name="beschreibung" rows={2} className="input" defaultValue={values.beschreibung ?? ""} placeholder="Ablauf, Besonderheiten, wiederkehrende Hinweise" />
        </Field>
      </div>

      {kundeId === "" ? (
        <p className="rounded-xl border border-line bg-surface-muted/60 px-4 py-3 text-xs leading-relaxed text-ink-soft">
          <span className="font-medium text-ink">Allgemeine Vorlage:</span> Bitte keine kundenspezifischen Notizen,
          Besonderheiten oder vertraulichen Informationen aufnehmen. Kundenspezifische Vorlagen sind nur für den
          zugeordneten Kunden nutzbar.
        </p>
      ) : null}

      <PositionenDienstleister
        rows={positionen.dienstleister}
        dienstleister={dienstleister}
        onChange={updateDienstleister}
        onAdd={() => setPositionen((alt) => ({ ...alt, dienstleister: [...alt.dienstleister, { ...LEERE_DIENSTLEISTER }] }))}
        onRemove={(index) => setPositionen((alt) => ({ ...alt, dienstleister: alt.dienstleister.filter((_, i) => i !== index) }))}
      />

      <PositionenAufgaben
        rows={positionen.aufgaben}
        onChange={updateAufgabe}
        onAdd={() => setPositionen((alt) => ({ ...alt, aufgaben: [...alt.aufgaben, { ...LEERE_AUFGABE }] }))}
        onRemove={(index) => setPositionen((alt) => ({ ...alt, aufgaben: alt.aufgaben.filter((_, i) => i !== index) }))}
      />

      <PositionenTermine
        rows={positionen.termine}
        onChange={updateTermin}
        onAdd={() => setPositionen((alt) => ({ ...alt, termine: [...alt.termine, { ...LEERE_TERMIN }] }))}
        onRemove={(index) => setPositionen((alt) => ({ ...alt, termine: alt.termine.filter((_, i) => i !== index) }))}
      />

      <div className="flex items-center gap-3">
        <SubmitButton>{submitLabel}</SubmitButton>
      </div>
    </form>
  );
}

function Bereich({ titel, hinweis, children }: { titel: string; hinweis: string; children: React.ReactNode }) {
  return (
    <section className="rounded-xl border border-line bg-surface/60 p-4">
      <h3 className="font-display text-sm font-semibold tracking-tight text-ink">{titel}</h3>
      <p className="mt-0.5 text-xs text-muted">{hinweis}</p>
      <div className="mt-3 flex flex-col gap-3">{children}</div>
    </section>
  );
}

function Zeile({ children, onRemove }: { children: React.ReactNode; onRemove: () => void }) {
  return (
    <div className="grid items-start gap-3 rounded-lg border border-line/70 bg-surface-muted/40 p-3 sm:grid-cols-[1fr_1fr_1fr_1fr_auto]">
      {children}
      <button type="button" onClick={onRemove} className="btn btn-ghost justify-self-start px-2 py-1 text-xs text-red-700 sm:justify-self-end" aria-label="Position entfernen">
        <Trash2 className="h-3.5 w-3.5" />
      </button>
    </div>
  );
}

function PositionenDienstleister({
  rows,
  dienstleister,
  onChange,
  onAdd,
  onRemove,
}: {
  rows: VorlagePositionDienstleister[];
  dienstleister: Array<{ id: string; firma: string }>;
  onChange: (index: number, patch: Partial<VorlagePositionDienstleister>) => void;
  onAdd: () => void;
  onRemove: (index: number) => void;
}) {
  return (
    <Bereich titel="Typische Dienstleisterleistungen" hinweis="Unverbindliche Planungspositionen mit Preisrichtwert.">
      {rows.map((row, index) => (
        <Zeile key={index} onRemove={() => onRemove(index)}>
          <input className="input" placeholder="Leistung" value={row.leistung} onChange={(event) => onChange(index, { leistung: event.target.value })} />
          <select className="select" value={row.dienstleisterId} onChange={(event) => onChange(index, { dienstleisterId: event.target.value })}>
            <option value="">Bevorzugter Dienstleister (optional)</option>
            {dienstleister.map((eintrag) => (
              <option key={eintrag.id} value={eintrag.id}>
                {eintrag.firma}
              </option>
            ))}
          </select>
          <input className="input tabular-nums" placeholder="Richtwert (€)" inputMode="decimal" value={row.richtwert} onChange={(event) => onChange(index, { richtwert: event.target.value })} />
          <input className="input" placeholder="Gewerk (optional)" value={row.gewerk} onChange={(event) => onChange(index, { gewerk: event.target.value })} />
        </Zeile>
      ))}
      <button type="button" onClick={onAdd} className="btn btn-secondary self-start">
        <Plus className="h-4 w-4" />
        Dienstleisterleistung
      </button>
    </Bereich>
  );
}

function PositionenAufgaben({
  rows,
  onChange,
  onAdd,
  onRemove,
}: {
  rows: VorlagePositionAufgabe[];
  onChange: (index: number, patch: Partial<VorlagePositionAufgabe>) => void;
  onAdd: () => void;
  onRemove: (index: number) => void;
}) {
  return (
    <Bereich titel="Gewöhnliche Aufgaben" hinweis="Frist relativ zum Veranstaltungsdatum (negativ = davor, leer = ohne Frist).">
      {rows.map((row, index) => (
        <Zeile key={index} onRemove={() => onRemove(index)}>
          <input className="input" placeholder="Aufgabe" value={row.bezeichnung} onChange={(event) => onChange(index, { bezeichnung: event.target.value })} />
          <input className="input" placeholder="Beschreibung (optional)" value={row.beschreibung} onChange={(event) => onChange(index, { beschreibung: event.target.value })} />
          <input className="input tabular-nums" type="number" step={1} placeholder="Frist (Tage)" value={row.faelligkeitVersatzTage} onChange={(event) => onChange(index, { faelligkeitVersatzTage: event.target.value })} />
        </Zeile>
      ))}
      <button type="button" onClick={onAdd} className="btn btn-secondary self-start">
        <Plus className="h-4 w-4" />
        Aufgabe
      </button>
    </Bereich>
  );
}

function PositionenTermine({
  rows,
  onChange,
  onAdd,
  onRemove,
}: {
  rows: VorlagePositionTermin[];
  onChange: (index: number, patch: Partial<VorlagePositionTermin>) => void;
  onAdd: () => void;
  onRemove: (index: number) => void;
}) {
  return (
    <Bereich titel="Optionale Terminvorschläge" hinweis="Relative Tage zum Veranstaltungsdatum. Übernommene Termine sind nur vorläufige Vorschläge.">
      {rows.map((row, index) => (
        <div key={index} className="grid items-start gap-3 rounded-lg border border-line/70 bg-surface-muted/40 p-3 sm:grid-cols-[1fr_auto_auto_auto_auto]">
          <input className="input" placeholder="Termin" value={row.bezeichnung} onChange={(event) => onChange(index, { bezeichnung: event.target.value })} />
          <input className="input tabular-nums" type="number" step={1} placeholder="Tage" title="Versatz in Tagen" value={row.datumVersatzTage} onChange={(event) => onChange(index, { datumVersatzTage: event.target.value })} />
          <input className="input tabular-nums" type="time" value={row.beginn} onChange={(event) => onChange(index, { beginn: event.target.value })} />
          <input className="input tabular-nums" type="time" value={row.ende} onChange={(event) => onChange(index, { ende: event.target.value })} />
          <button type="button" onClick={() => onRemove(index)} className="btn btn-ghost justify-self-start px-2 py-1 text-xs text-red-700" aria-label="Termin entfernen">
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      ))}
      <button type="button" onClick={onAdd} className="btn btn-secondary self-start">
        <Plus className="h-4 w-4" />
        Terminvorschlag
      </button>
    </Bereich>
  );
}

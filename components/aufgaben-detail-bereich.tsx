import { ListChecks, Plus } from "lucide-react";
import { Badge, Card, CardHeader, EmptyState } from "@/components/ui";
import { AufgabenListe } from "@/components/aufgaben-liste";
import { AufgabeForm } from "@/components/aufgabe-form";
import { createAufgabe } from "@/app/aufgaben/actions";
import {
  aufgabenHeute,
  berechneAufgabenKennzahlen,
  sortiereAufgaben,
  type AufgabeKurz,
} from "@/lib/aufgaben";
import { emptyFormState } from "@/lib/forms";

function Kennzahl({ label, wert, betont = false }: { label: string; wert: number; betont?: boolean }) {
  return (
    <div className="rounded-xl border border-line bg-surface-muted/40 px-4 py-3">
      <p className="text-xs font-medium uppercase tracking-wide text-muted">{label}</p>
      <p className={cnWert(betont)}>{wert}</p>
    </div>
  );
}

function cnWert(betont: boolean): string {
  return `mt-1 font-display text-2xl font-semibold tabular-nums ${betont ? "text-red-700" : "text-ink"}`;
}

/**
 * Aufgabenbereich auf der Veranstaltungsdetailseite. Zeigt Kennzahlen, eine kompakte
 * Fortschrittsanzeige (ausschliesslich ueber erfasste Aufgaben) sowie die offenen und
 * (einklappbar) erledigten Aufgaben. Neue Aufgaben sind hier automatisch der Veranstaltung
 * zugeordnet.
 */
export function AufgabenDetailBereich({
  veranstaltungId,
  veranstaltungBezeichnung,
  aufgaben,
}: {
  veranstaltungId: string;
  veranstaltungBezeichnung: string;
  aufgaben: AufgabeKurz[];
}) {
  const heute = aufgabenHeute();
  const zurueck = `/veranstaltungen/${veranstaltungId}?tab=aufgaben`;
  const kennzahlen = berechneAufgabenKennzahlen(aufgaben, heute);
  const sortiert = sortiereAufgaben(aufgaben, heute);
  const offen = sortiert.filter((aufgabe) => !aufgabe.erledigt);
  const erledigt = sortiert.filter((aufgabe) => aufgabe.erledigt);

  return (
    <Card className="mt-6 overflow-hidden" testId="aufgaben-bereich">
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            <ListChecks className="h-4 w-4 text-muted" />
            Aufgaben
          </span>
        }
        description="Organisatorische Tätigkeiten zu dieser Veranstaltung."
        actions={
          <Badge tone={kennzahlen.offen > 0 ? "accent" : "neutral"}>
            {kennzahlen.offen} offen
          </Badge>
        }
      />

      {kennzahlen.gesamt === 0 ? (
        <div className="p-5">
          <EmptyState
            title="Noch keine Aufgaben erfasst"
            description="Erfassen Sie die nächsten Schritte, damit nichts vergessen wird. Aufgaben sind reine Organisation und verändern keine Buchungen oder Zahlungen."
            action={<AufgabeHinzufuegen veranstaltungId={veranstaltungId} veranstaltungBezeichnung={veranstaltungBezeichnung} zurueck={zurueck} />}
          />
        </div>
      ) : (
        <>
          <div className="grid gap-3 border-b border-line p-5 sm:grid-cols-3">
            <Kennzahl label="Offen" wert={kennzahlen.offen} />
            <Kennzahl label="Erledigt" wert={kennzahlen.erledigt} />
            <Kennzahl label="Überfällig" wert={kennzahlen.ueberfaellig} betont={kennzahlen.ueberfaellig > 0} />
          </div>

          <div className="border-b border-line px-5 py-4">
            <div className="h-2 w-full overflow-hidden rounded-full bg-surface-muted">
              <div
                className="h-full rounded-full bg-accent transition-all"
                style={{ width: `${kennzahlen.fortschrittProzent ?? 0}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-muted">
              {kennzahlen.erledigt} von {kennzahlen.gesamt} Aufgaben erledigt ({kennzahlen.fortschrittProzent} %).
              Dies beschreibt nur die erfassten Aufgaben, nicht den Gesamtfortschritt der Veranstaltung.
            </p>
          </div>

          <div className="border-b border-line px-5 py-4">
            <AufgabeHinzufuegen veranstaltungId={veranstaltungId} veranstaltungBezeichnung={veranstaltungBezeichnung} zurueck={zurueck} />
          </div>

          <div>
            <p className="border-b border-line bg-surface-muted/30 px-5 py-2.5 text-xs font-semibold uppercase tracking-wide text-muted">
              Offene Aufgaben
            </p>
            {offen.length === 0 ? (
              <p className="px-5 py-4 text-sm text-ink-soft">Alle erfassten Aufgaben sind erledigt.</p>
            ) : (
              <AufgabenListe aufgaben={offen} zurueck={zurueck} heute={heute} />
            )}
          </div>

          {erledigt.length > 0 ? (
            <details className="border-t border-line">
              <summary className="flex cursor-pointer items-center justify-between px-5 py-3 text-xs font-semibold uppercase tracking-wide text-muted hover:bg-surface-muted/40">
                <span>Erledigte Aufgaben ({erledigt.length})</span>
                <span aria-hidden className="text-muted">ein-/ausblenden</span>
              </summary>
              <AufgabenListe aufgaben={erledigt} zurueck={zurueck} heute={heute} />
            </details>
          ) : null}
        </>
      )}
    </Card>
  );
}

function AufgabeHinzufuegen({
  veranstaltungId,
  veranstaltungBezeichnung,
  zurueck,
}: {
  veranstaltungId: string;
  veranstaltungBezeichnung: string;
  zurueck: string;
}) {
  return (
    <details className="group">
      <summary className="btn btn-primary w-fit list-none">
        <Plus className="h-4 w-4" />
        Aufgabe hinzufügen
      </summary>
      <div className="mt-4">
        <AufgabeForm
          action={createAufgabe}
          initial={emptyFormState}
          zurueck={zurueck}
          fixedVeranstaltung={{ id: veranstaltungId, bezeichnung: veranstaltungBezeichnung }}
          submitLabel="Aufgabe speichern"
        />
      </div>
    </details>
  );
}

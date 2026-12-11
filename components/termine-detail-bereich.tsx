import { CalendarClock, Plus } from "lucide-react";
import { Badge, Card, CardHeader, EmptyState } from "@/components/ui";
import { TermineListe, type TerminAnzeige } from "@/components/termine-liste";
import { TerminForm } from "@/components/termin-form";
import { createTermin } from "@/app/termine/actions";
import { emptyFormState } from "@/lib/forms";
import { sortiereTermine, terminTagKategorie, type TerminKurz } from "@/lib/termine";

/**
 * Terminbereich auf der Veranstaltungsdetailseite. Zeigt die anstehenden Termine und
 * (einklappbar) die vergangenen Termine. Neue Termine sind hier automatisch der
 * Veranstaltung zugeordnet. Vergangene Termine bleiben sichtbar und bearbeitbar.
 */
export function TermineDetailBereich({
  veranstaltungId,
  veranstaltungBezeichnung,
  termine,
  ueberschneidungen,
}: {
  veranstaltungId: string;
  veranstaltungBezeichnung: string;
  termine: TerminKurz[];
  ueberschneidungen?: Map<string, TerminAnzeige[]>;
}) {
  const zurueck = `/veranstaltungen/${veranstaltungId}?tab=termine`;
  const heute = new Date();
  const sortiert = sortiereTermine(termine, "asc");
  const anstehend = sortiert.filter((termin) => terminTagKategorie(termin, heute) !== "VERGANGEN");
  const vergangen = sortiereTermine(
    sortiert.filter((termin) => terminTagKategorie(termin, heute) === "VERGANGEN"),
    "desc",
  );

  return (
    <Card className="mt-6 overflow-hidden" testId="termine-bereich">
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-muted" />
            Termine
          </span>
        }
        description="Besprechungen, Briefings und Vorbereitungstermine zu dieser Veranstaltung."
        actions={<Badge tone={anstehend.length > 0 ? "accent" : "neutral"}>{anstehend.length} anstehend</Badge>}
      />

      {termine.length === 0 ? (
        <div className="p-5">
          <EmptyState
            title="Noch keine Termine erfasst"
            description="Erfassen Sie die nächsten Besprechungen und Vorbereitungstermine, damit nichts vergessen wird. Termine verändern keine Buchungen oder Zahlungen."
            action={
              <TerminHinzufuegen
                veranstaltungId={veranstaltungId}
                veranstaltungBezeichnung={veranstaltungBezeichnung}
                zurueck={zurueck}
              />
            }
          />
        </div>
      ) : (
        <>
          <div className="border-b border-line px-5 py-4">
            <TerminHinzufuegen
              veranstaltungId={veranstaltungId}
              veranstaltungBezeichnung={veranstaltungBezeichnung}
              zurueck={zurueck}
            />
          </div>

          <div>
            <p className="border-b border-line bg-surface-muted/30 px-5 py-2.5 text-xs font-semibold uppercase tracking-wide text-muted">
              Anstehende Termine
            </p>
            {anstehend.length === 0 ? (
              <p className="px-5 py-4 text-sm text-ink-soft">Keine anstehenden Termine. Vergangene Termine finden Sie unten.</p>
            ) : (
              <TermineListe termine={anstehend} zurueck={zurueck} ueberschneidungen={ueberschneidungen} testId="termine-anstehend" />
            )}
          </div>

          {vergangen.length > 0 ? (
            <details className="border-t border-line">
              <summary className="flex cursor-pointer items-center justify-between px-5 py-3 text-xs font-semibold uppercase tracking-wide text-muted hover:bg-surface-muted/40">
                <span>Vergangene Termine ({vergangen.length})</span>
                <span aria-hidden className="text-muted">
                  ein-/ausblenden
                </span>
              </summary>
              <TermineListe termine={vergangen} zurueck={zurueck} ueberschneidungen={ueberschneidungen} />
            </details>
          ) : null}
        </>
      )}
    </Card>
  );
}

function TerminHinzufuegen({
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
        Termin hinzufügen
      </summary>
      <div className="mt-4">
        <TerminForm
          action={createTermin}
          initial={emptyFormState}
          zurueck={zurueck}
          fixedVeranstaltung={{ id: veranstaltungId, bezeichnung: veranstaltungBezeichnung }}
          submitLabel="Termin speichern"
        />
      </div>
    </details>
  );
}

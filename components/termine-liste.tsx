import Link from "next/link";
import { CalendarClock, Pencil, TriangleAlert } from "lucide-react";
import { Badge, cn } from "@/components/ui";
import { DeleteButton } from "@/components/delete-button";
import { deleteTermin } from "@/app/termine/actions";
import { formatTerminZeitpunkt } from "@/lib/format";
import { istLaufend, istTerminVergangen, type TerminKurz } from "@/lib/termine";

export type TerminAnzeige = TerminKurz & {
  veranstaltung?: { id: string; bezeichnung: string };
};

/**
 * Gemeinsame Terminliste fuer die Veranstaltungsdetailseite und die zentrale Uebersicht.
 * Zeigt Datum und Uhrzeit, Bezeichnung, optionalen Ort und die zugehoerige Veranstaltung,
 * dazu Bearbeiten und Loeschen (mit Bestaetigung) sowie einen informativen
 * Ueberschneidungshinweis (blockiert die Speicherung nicht).
 */
export function TermineListe({
  termine,
  zurueck,
  zeigeVeranstaltung = false,
  ueberschneidungen,
  now = new Date(),
  testId,
}: {
  termine: TerminAnzeige[];
  zurueck: string;
  zeigeVeranstaltung?: boolean;
  ueberschneidungen?: Map<string, TerminAnzeige[]>;
  now?: Date;
  testId?: string;
}) {
  return (
    <ul className="divide-y divide-line" data-testid={testId}>
      {termine.map((termin) => {
        const konflikte = ueberschneidungen?.get(termin.id) ?? [];
        const laufend = istLaufend(termin, now);
        const vergangen = istTerminVergangen(termin, now);
        const bearbeitenHref = `/termine/${termin.id}/bearbeiten?zurueck=${encodeURIComponent(zurueck)}`;

        return (
          <li key={termin.id} className="flex items-start gap-3 px-5 py-4">
            <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-accent-soft text-accent-strong">
              <CalendarClock className="h-4 w-4" />
            </span>

            <div className="min-w-0 flex-1">
              <p className={cn("text-sm font-medium", vergangen && !laufend ? "text-muted" : "text-ink")}>
                {termin.bezeichnung}
              </p>

              <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted">
                <span className="tabular-nums text-ink-soft">
                  {formatTerminZeitpunkt(termin.datum, termin.beginnMinuten, termin.endeMinuten, termin.endeTagesversatz)}
                </span>
                {termin.ort ? <span>{termin.ort}</span> : null}
                {laufend ? <Badge tone="accent">Läuft gerade</Badge> : null}
                {vergangen && !laufend ? <Badge tone="neutral">Vergangen</Badge> : null}
                {zeigeVeranstaltung && termin.veranstaltung ? (
                  <Link
                    href={`/veranstaltungen/${termin.veranstaltung.id}`}
                    className="font-medium text-accent-strong hover:underline"
                  >
                    {termin.veranstaltung.bezeichnung}
                  </Link>
                ) : null}
              </div>

              {termin.beschreibung ? (
                <p className="mt-1.5 whitespace-pre-line text-sm text-ink-soft">{termin.beschreibung}</p>
              ) : null}

              {konflikte.length > 0 ? (
                <div className="mt-2 flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-900">
                  <TriangleAlert className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                  <div className="space-y-0.5">
                    <p className="font-medium">Zeitliche Überschneidung</p>
                    {konflikte.map((konflikt) => (
                      <p key={konflikt.id}>
                        {konflikt.bezeichnung}
                        {konflikt.veranstaltung ? ` (${konflikt.veranstaltung.bezeichnung})` : ""}:{" "}
                        <span className="tabular-nums">
                          {formatTerminZeitpunkt(
                            konflikt.datum,
                            konflikt.beginnMinuten,
                            konflikt.endeMinuten,
                            konflikt.endeTagesversatz,
                          )}
                        </span>
                      </p>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <Link
                href={bearbeitenHref}
                className="btn btn-ghost px-2 py-1 text-xs"
                aria-label={`Termin „${termin.bezeichnung}“ bearbeiten`}
              >
                <Pencil className="h-3.5 w-3.5" />
                Bearbeiten
              </Link>
              <DeleteButton
                action={deleteTermin}
                id={termin.id}
                message={`Termin „${termin.bezeichnung}“ wirklich löschen?`}
                label="Löschen"
                extraFelder={{ zurueck }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

import Link from "next/link";
import { CalendarDays, CalendarClock, ChevronLeft, ChevronRight, TriangleAlert } from "lucide-react";
import { Badge, Card, CardHeader, EmptyState, cn } from "@/components/ui";
import { formatDate, formatUhrzeit, toDateInput } from "@/lib/format";
import { optionLabel, optionTone, VERANSTALTUNGSSTATUS } from "@/lib/options";
import { monatLabel, monatsRaster, verschiebeMonat } from "@/lib/termine";
import type { TerminAnzeige } from "@/components/termine-liste";

export type KalenderVeranstaltung = {
  id: string;
  bezeichnung: string;
  datum: Date;
  veranstaltungsstatus: string;
};

const WOCHENTAGE = ["Mo", "Di", "Mi", "Do", "Fr", "Sa", "So"];

function tagKey(datum: Date): string {
  return toDateInput(datum);
}

/**
 * Einfache Monatskalenderansicht (Montag als Wochenbeginn). Zeigt Termine und – optisch
 * getrennt – die Veranstaltungsdaten als schreibgeschuetzte Kalendereintraege (keine
 * eigenen Termindatensaetze). Ein Klick auf einen Tag oeffnet die Tagesuebersicht; ein Klick
 * auf eine Veranstaltung fuehrt zu deren Detailseite.
 */
export function Monatskalender({
  jahr,
  monat,
  termine,
  veranstaltungen,
  ausgewaehlterTag,
  heute,
  ueberschneidungen,
  baueHref,
}: {
  jahr: number;
  monat: number;
  termine: TerminAnzeige[];
  veranstaltungen: KalenderVeranstaltung[];
  ausgewaehlterTag: string | null;
  heute: Date;
  ueberschneidungen: Map<string, TerminAnzeige[]>;
  baueHref: (overrides: Record<string, string>) => string;
}) {
  const raster = monatsRaster(jahr, monat);
  const heuteKey = tagKey(heute);
  const vorher = verschiebeMonat(jahr, monat, -1);
  const nachher = verschiebeMonat(jahr, monat, 1);

  const termineProTag = new Map<string, TerminAnzeige[]>();
  for (const termin of termine) {
    const key = tagKey(termin.datum);
    termineProTag.set(key, [...(termineProTag.get(key) ?? []), termin]);
  }
  const veranstaltungenProTag = new Map<string, KalenderVeranstaltung[]>();
  for (const veranstaltung of veranstaltungen) {
    const key = tagKey(veranstaltung.datum);
    veranstaltungenProTag.set(key, [...(veranstaltungenProTag.get(key) ?? []), veranstaltung]);
  }
  for (const liste of termineProTag.values()) {
    liste.sort((a, b) => a.beginnMinuten - b.beginnMinuten);
  }

  const tagTermine = ausgewaehlterTag ? (termineProTag.get(ausgewaehlterTag) ?? []) : [];
  const tagVeranstaltungen = ausgewaehlterTag ? (veranstaltungenProTag.get(ausgewaehlterTag) ?? []) : [];

  return (
    <Card className="overflow-hidden">
      <CardHeader
        title={monatLabel(jahr, monat)}
        description="Termine und Veranstaltungen im Monatsüberblick."
        actions={
          <div className="flex items-center gap-1">
            <Link
              href={baueHref({ monat: `${vorher.jahr}-${String(vorher.monat).padStart(2, "0")}`, tag: "" })}
              className="btn btn-secondary px-2.5 py-2"
              aria-label="Vorheriger Monat"
            >
              <ChevronLeft className="h-4 w-4" />
            </Link>
            <Link
              href={baueHref({
                monat: `${heute.getUTCFullYear()}-${String(heute.getUTCMonth() + 1).padStart(2, "0")}`,
                tag: heuteKey,
              })}
              className="btn btn-secondary px-3 py-2"
            >
              Heute
            </Link>
            <Link
              href={baueHref({ monat: `${nachher.jahr}-${String(nachher.monat).padStart(2, "0")}`, tag: "" })}
              className="btn btn-secondary px-2.5 py-2"
              aria-label="Nächster Monat"
            >
              <ChevronRight className="h-4 w-4" />
            </Link>
          </div>
        }
      />

      <div className="overflow-x-auto">
        <div className="min-w-[640px]">
          <div className="grid grid-cols-7 border-b border-line bg-surface-muted/30 text-center text-xs font-semibold uppercase tracking-wide text-muted">
            {WOCHENTAGE.map((tag) => (
              <div key={tag} className="px-2 py-2">
                {tag}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7">
            {raster.flat().map((tag) => {
              const key = tagKey(tag);
              const imMonat = tag.getUTCMonth() + 1 === monat;
              const istHeute = key === heuteKey;
              const istAusgewaehlt = key === ausgewaehlterTag;
              const tagTerminListe = termineProTag.get(key) ?? [];
              const tagVeranstaltungListe = veranstaltungenProTag.get(key) ?? [];
              const eintraege = [
                ...tagVeranstaltungListe.map((veranstaltung) => ({ art: "veranstaltung" as const, veranstaltung })),
                ...tagTerminListe.map((termin) => ({ art: "termin" as const, termin })),
              ];
              const sichtbar = eintraege.slice(0, 3);
              const weitere = eintraege.length - sichtbar.length;

              return (
                <Link
                  key={key}
                  href={baueHref({ tag: key, monat: `${tag.getUTCFullYear()}-${String(tag.getUTCMonth() + 1).padStart(2, "0")}` })}
                  className={cn(
                    "min-h-[112px] border-b border-r border-line p-1.5 align-top transition hover:bg-surface-muted/50",
                    !imMonat && "bg-surface-muted/30 text-muted",
                    istAusgewaehlt && "ring-2 ring-inset ring-accent",
                  )}
                >
                  <span
                    className={cn(
                      "inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-medium tabular-nums",
                      istHeute ? "bg-accent text-white" : imMonat ? "text-ink" : "text-muted",
                    )}
                  >
                    {tag.getUTCDate()}
                  </span>

                  <div className="mt-1 space-y-1">
                    {sichtbar.map((eintrag) =>
                      eintrag.art === "veranstaltung" ? (
                        <span
                          key={`v-${eintrag.veranstaltung.id}`}
                          className="flex items-center gap-1 truncate rounded-md border border-dashed border-line bg-surface px-1.5 py-0.5 text-[11px] font-medium text-ink-soft"
                          title={`Veranstaltung: ${eintrag.veranstaltung.bezeichnung}`}
                        >
                          <CalendarDays className="h-3 w-3 shrink-0 text-accent" />
                          <span className="truncate">{eintrag.veranstaltung.bezeichnung}</span>
                        </span>
                      ) : (
                        <span
                          key={`t-${eintrag.termin.id}`}
                          className="flex items-center gap-1 truncate rounded-md bg-accent-soft px-1.5 py-0.5 text-[11px] font-medium text-accent-strong"
                          title={`Termin: ${eintrag.termin.bezeichnung}`}
                        >
                          {(ueberschneidungen.get(eintrag.termin.id) ?? []).length > 0 ? (
                            <TriangleAlert className="h-3 w-3 shrink-0 text-amber-600" />
                          ) : (
                            <CalendarClock className="h-3 w-3 shrink-0" />
                          )}
                          <span className="tabular-nums">{formatUhrzeit(eintrag.termin.beginnMinuten)}</span>
                          <span className="truncate">{eintrag.termin.bezeichnung}</span>
                        </span>
                      ),
                    )}
                    {weitere > 0 ? <span className="block px-1 text-[11px] text-muted">+{weitere} weitere</span> : null}
                  </div>
                </Link>
              );
            })}
          </div>
        </div>
      </div>

      <div className="border-t border-line p-5">
        {!ausgewaehlterTag ? (
          <p className="text-sm text-ink-soft">Wählen Sie einen Tag im Kalender, um die Tagesübersicht zu sehen.</p>
        ) : tagTermine.length === 0 && tagVeranstaltungen.length === 0 ? (
          <EmptyState
            title={`Keine Einträge am ${formatDate(new Date(`${ausgewaehlterTag}T00:00:00Z`))}`}
            description="An diesem Tag sind weder Termine noch Veranstaltungen erfasst."
          />
        ) : (
          <div>
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <h3 className="font-display text-base font-semibold text-ink">
                {formatDate(new Date(`${ausgewaehlterTag}T00:00:00Z`))}
              </h3>
              <Link href={baueHref({ tag: ausgewaehlterTag, neu: ausgewaehlterTag })} className="btn btn-secondary">
                Termin an diesem Tag
              </Link>
            </div>

            {tagVeranstaltungen.length > 0 ? (
              <ul className="mb-3 space-y-2">
                {tagVeranstaltungen.map((veranstaltung) => (
                  <li key={veranstaltung.id}>
                    <Link
                      href={`/veranstaltungen/${veranstaltung.id}`}
                      className="flex items-center justify-between gap-2 rounded-lg border border-dashed border-line bg-surface px-3 py-2 text-sm hover:bg-surface-muted/50"
                    >
                      <span className="flex items-center gap-2 font-medium text-ink">
                        <CalendarDays className="h-4 w-4 text-accent" />
                        {veranstaltung.bezeichnung}
                      </span>
                      <Badge tone={optionTone(VERANSTALTUNGSSTATUS, veranstaltung.veranstaltungsstatus)}>
                        Veranstaltung: {optionLabel(VERANSTALTUNGSSTATUS, veranstaltung.veranstaltungsstatus)}
                      </Badge>
                    </Link>
                  </li>
                ))}
              </ul>
            ) : null}

            {tagTermine.length > 0 ? (
              <ul className="divide-y divide-line rounded-xl border border-line">
                {tagTermine.map((termin) => (
                  <li key={termin.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                    <span className="flex items-center gap-2 text-sm text-ink">
                      <CalendarClock className="h-4 w-4 text-accent-strong" />
                      <span className="tabular-nums text-ink-soft">{formatUhrzeit(termin.beginnMinuten)}</span>
                      <span className="font-medium">{termin.bezeichnung}</span>
                      {termin.ort ? <span className="text-muted">· {termin.ort}</span> : null}
                    </span>
                    <span className="flex items-center gap-1">
                      {termin.veranstaltung ? (
                        <Link
                          href={`/veranstaltungen/${termin.veranstaltung.id}`}
                          className="text-xs font-medium text-accent-strong hover:underline"
                        >
                          {termin.veranstaltung.bezeichnung}
                        </Link>
                      ) : null}
                      <Link
                        href={`/termine/${termin.id}/bearbeiten?zurueck=${encodeURIComponent(baueHref({}))}`}
                        className="btn btn-ghost px-2 py-1 text-xs"
                      >
                        Bearbeiten
                      </Link>
                    </span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        )}
      </div>
    </Card>
  );
}

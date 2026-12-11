import Link from "next/link";
import { CalendarClock, CalendarDays, ChevronLeft, ChevronRight, TriangleAlert } from "lucide-react";
import { cn } from "@/components/ui";
import { formatDate, formatUhrzeit, toDateInput } from "@/lib/format";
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
 * Kompakter Monatskalender fuer das Dashboard. Baut auf derselben Kalenderlogik wie die
 * zentrale Terminuebersicht auf (monatsRaster, verschiebeMonat, monatLabel). Termine und
 * Veranstaltungsdaten bleiben optisch getrennt; Veranstaltungen sind abgeleitete,
 * schreibgeschuetzte Eintraege (keine eigenen Termindatensaetze).
 */
export function MiniKalender({
  jahr,
  monat,
  termine,
  veranstaltungen,
  ausgewaehlterTag,
  heute,
  baueHref,
  ueberschneidungen,
}: {
  jahr: number;
  monat: number;
  termine: TerminAnzeige[];
  veranstaltungen: KalenderVeranstaltung[];
  ausgewaehlterTag: string | null;
  heute: Date;
  baueHref: (overrides: Record<string, string>) => string;
  ueberschneidungen?: Map<string, TerminAnzeige[]>;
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
  for (const liste of termineProTag.values()) liste.sort((a, b) => a.beginnMinuten - b.beginnMinuten);
  const veranstaltungenProTag = new Map<string, KalenderVeranstaltung[]>();
  for (const veranstaltung of veranstaltungen) {
    const key = tagKey(veranstaltung.datum);
    veranstaltungenProTag.set(key, [...(veranstaltungenProTag.get(key) ?? []), veranstaltung]);
  }

  const tagTermine = ausgewaehlterTag ? (termineProTag.get(ausgewaehlterTag) ?? []) : [];
  const tagVeranstaltungen = ausgewaehlterTag ? (veranstaltungenProTag.get(ausgewaehlterTag) ?? []) : [];

  const monatKey = (wert: { jahr: number; monat: number }) =>
    `${wert.jahr}-${String(wert.monat).padStart(2, "0")}`;

  return (
    <div className="overflow-hidden rounded-[var(--radius-card)] border border-line bg-surface">
      <div className="flex items-center justify-between gap-2 border-b border-line px-4 py-3">
        <h2 className="font-display text-base font-semibold tracking-tight text-ink">{monatLabel(jahr, monat)}</h2>
        <div className="flex items-center gap-1">
          <Link
            href={baueHref({ monat: monatKey(vorher), tag: "" })}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-soft transition hover:bg-surface-muted"
            aria-label="Vorheriger Monat"
          >
            <ChevronLeft className="h-4 w-4" />
          </Link>
          <Link
            href={baueHref({ monat: monatKey({ jahr: heute.getUTCFullYear(), monat: heute.getUTCMonth() + 1 }), tag: heuteKey })}
            className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-ink-soft transition hover:bg-surface-muted"
          >
            Heute
          </Link>
          <Link
            href={baueHref({ monat: monatKey(nachher), tag: "" })}
            className="flex h-8 w-8 items-center justify-center rounded-lg text-ink-soft transition hover:bg-surface-muted"
            aria-label="Nächster Monat"
          >
            <ChevronRight className="h-4 w-4" />
          </Link>
        </div>
      </div>

      <div className="px-3 pt-2">
        <div className="grid grid-cols-7 text-center text-[10px] font-semibold uppercase tracking-wide text-muted">
          {WOCHENTAGE.map((tag) => (
            <div key={tag} className="py-1">
              {tag}
            </div>
          ))}
        </div>
        <div className="grid grid-cols-7 gap-0.5 pb-3">
          {raster.flat().map((tag) => {
            const key = tagKey(tag);
            const imMonat = tag.getUTCMonth() + 1 === monat;
            const istHeute = key === heuteKey;
            const istAusgewaehlt = key === ausgewaehlterTag;
            const tagTermineListe = termineProTag.get(key) ?? [];
            const tagVeranstaltungListe = veranstaltungenProTag.get(key) ?? [];
            const anzahl = tagTermineListe.length + tagVeranstaltungListe.length;
            return (
              <Link
                key={key}
                href={baueHref({ tag: key })}
                className={cn(
                  "flex min-h-[40px] flex-col items-stretch gap-0.5 rounded-lg border p-1 text-left transition",
                  istAusgewaehlt
                    ? "border-brand bg-brand-soft"
                    : "border-transparent hover:border-line hover:bg-surface-muted/60",
                  !imMonat && "opacity-40",
                )}
              >
                <span
                  className={cn(
                    "text-xs tabular-nums",
                    istHeute
                      ? "flex h-5 w-5 items-center justify-center rounded-full bg-accent font-semibold text-ink-invert"
                      : "px-0.5 font-medium text-ink-soft",
                  )}
                >
                  {tag.getUTCDate()}
                </span>
                <span className="flex flex-col gap-0.5">
                  {tagVeranstaltungListe.slice(0, 1).map((veranstaltung) => (
                    <span
                      key={veranstaltung.id}
                      className="truncate rounded bg-accent/85 px-1 py-px text-[9px] font-medium text-ink-invert"
                      title={`Veranstaltung: ${veranstaltung.bezeichnung}`}
                    >
                      {veranstaltung.bezeichnung}
                    </span>
                  ))}
                  {tagTermineListe.slice(0, tagVeranstaltungListe.length > 0 ? 1 : 2).map((termin) => (
                    <span
                      key={termin.id}
                      className="truncate rounded bg-brand-soft px-1 py-px text-[9px] font-medium text-brand-strong"
                      title={`Termin: ${termin.bezeichnung}`}
                    >
                      {formatUhrzeit(termin.beginnMinuten)} {termin.bezeichnung}
                    </span>
                  ))}
                  {anzahl > 2 ? <span className="px-1 text-[9px] text-muted">+{anzahl - 2}</span> : null}
                </span>
              </Link>
            );
          })}
        </div>
      </div>

      <div className="border-t border-line p-3.5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <h3 className="text-xs font-semibold uppercase tracking-wide text-muted">
            {ausgewaehlterTag ? formatDate(new Date(`${ausgewaehlterTag}T00:00:00Z`)) : "Tagesagenda"}
          </h3>
          <Link href="/termine" className="text-xs font-semibold text-brand-strong hover:underline">
            Alle Termine
          </Link>
        </div>

        {!ausgewaehlterTag ? (
          <p className="text-sm text-ink-soft">Wählen Sie einen Tag, um die Termine zu sehen.</p>
        ) : tagTermine.length === 0 && tagVeranstaltungen.length === 0 ? (
          <p className="text-sm text-ink-soft">Keine Termine oder Veranstaltungen an diesem Tag.</p>
        ) : (
          <ul className="flex flex-col gap-1.5">
            {tagVeranstaltungen.map((veranstaltung) => (
              <li key={veranstaltung.id}>
                <Link
                  href={`/veranstaltungen/${veranstaltung.id}`}
                  className="flex items-center gap-2 rounded-lg border border-dashed border-line px-2.5 py-1.5 text-sm transition hover:bg-surface-muted/60"
                >
                  <CalendarDays className="h-3.5 w-3.5 shrink-0 text-ink-soft" />
                  <span className="truncate font-medium text-ink">{veranstaltung.bezeichnung}</span>
                  <span className="ml-auto shrink-0 text-[10px] font-semibold uppercase tracking-wide text-muted">
                    Veranstaltung
                  </span>
                </Link>
              </li>
            ))}
            {tagTermine.map((termin) => (
              <li key={termin.id}>
                <Link
                  href={termin.veranstaltung ? `/veranstaltungen/${termin.veranstaltung.id}` : "/termine"}
                  className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-sm transition hover:bg-surface-muted/60"
                >
                  {(ueberschneidungen?.get(termin.id)?.length ?? 0) > 0 ? (
                    <TriangleAlert className="h-3.5 w-3.5 shrink-0 text-warn-ink" />
                  ) : (
                    <CalendarClock className="h-3.5 w-3.5 shrink-0 text-brand-strong" />
                  )}
                  <span className="shrink-0 tabular-nums text-xs text-ink-soft">{formatUhrzeit(termin.beginnMinuten)}</span>
                  <span className="truncate font-medium text-ink">{termin.bezeichnung}</span>
                  {termin.veranstaltung ? (
                    <span className="ml-auto max-w-[7rem] shrink-0 truncate text-[10px] text-muted">
                      {termin.veranstaltung.bezeichnung}
                    </span>
                  ) : null}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

import Link from "next/link";
import { AlertTriangle, CalendarClock, ListChecks, Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Badge, Card, CardHeader, EmptyState, PageHeader, StatCard, cn } from "@/components/ui";
import { AufgabeForm } from "@/components/aufgabe-form";
import { AufgabenListe } from "@/components/aufgaben-liste";
import { createAufgabe } from "@/app/aufgaben/actions";
import { emptyFormState } from "@/lib/forms";
import {
  aufgabenHeute,
  berechneAufgabenKennzahlen,
  istAktiveAufgabenVeranstaltung,
  istUeberfaellig,
  kategorisiereFaelligkeit,
  ladeAlleAufgaben,
  sortiereAufgaben,
} from "@/lib/aufgaben";

export const dynamic = "force-dynamic";

const SICHTEN = [
  { value: "offen", label: "Offen" },
  { value: "ueberfaellig", label: "Überfällig" },
  { value: "heute", label: "Heute fällig" },
  { value: "erledigt", label: "Erledigt" },
  { value: "alle", label: "Alle" },
] as const;

export default async function AufgabenPage({
  searchParams,
}: {
  searchParams: Promise<{ sicht?: string; veranstaltung?: string; q?: string; inaktiv?: string }>;
}) {
  const params = await searchParams;
  const sicht = SICHTEN.some((eintrag) => eintrag.value === params.sicht) ? params.sicht! : "offen";
  const veranstaltungFilter = params.veranstaltung?.trim() ?? "";
  const suche = params.q?.trim() ?? "";
  const inklusiveInaktiv = params.inaktiv === "1";

  const heute = aufgabenHeute();
  const [alle, veranstaltungen] = await Promise.all([
    ladeAlleAufgaben(),
    prisma.veranstaltung.findMany({
      select: { id: true, bezeichnung: true },
      orderBy: { bezeichnung: "asc" },
    }),
  ]);

  const aktiveAufgaben = alle.filter((aufgabe) => istAktiveAufgabenVeranstaltung(aufgabe.veranstaltung));
  const kennzahlen = berechneAufgabenKennzahlen(aktiveAufgaben, heute);
  const offeneInaktive = alle.filter(
    (aufgabe) => !aufgabe.erledigt && !istAktiveAufgabenVeranstaltung(aufgabe.veranstaltung),
  );

  function ziel(overrides: Partial<{ sicht: string; veranstaltung: string; q: string; inaktiv: string }>): string {
    const werte = {
      sicht,
      veranstaltung: veranstaltungFilter,
      q: suche,
      inaktiv: inklusiveInaktiv ? "1" : "",
      ...overrides,
    };
    const p = new URLSearchParams();
    if (werte.sicht && werte.sicht !== "offen") p.set("sicht", werte.sicht);
    if (werte.veranstaltung) p.set("veranstaltung", werte.veranstaltung);
    if (werte.q) p.set("q", werte.q);
    if (werte.inaktiv === "1") p.set("inaktiv", "1");
    const query = p.toString();
    return query ? `/aufgaben?${query}` : "/aufgaben";
  }

  let gefiltert = inklusiveInaktiv
    ? alle
    : alle.filter((aufgabe) => istAktiveAufgabenVeranstaltung(aufgabe.veranstaltung));
  if (veranstaltungFilter) {
    gefiltert = gefiltert.filter((aufgabe) => aufgabe.veranstaltungId === veranstaltungFilter);
  }
  if (suche) {
    const nadel = suche.toLowerCase();
    gefiltert = gefiltert.filter((aufgabe) => aufgabe.bezeichnung.toLowerCase().includes(nadel));
  }
  switch (sicht) {
    case "ueberfaellig":
      gefiltert = gefiltert.filter((aufgabe) => istUeberfaellig(aufgabe, heute));
      break;
    case "heute":
      gefiltert = gefiltert.filter(
        (aufgabe) => !aufgabe.erledigt && kategorisiereFaelligkeit(aufgabe, heute) === "HEUTE",
      );
      break;
    case "erledigt":
      gefiltert = gefiltert.filter((aufgabe) => aufgabe.erledigt);
      break;
    case "alle":
      break;
    default:
      gefiltert = gefiltert.filter((aufgabe) => !aufgabe.erledigt);
  }

  const sortiert = sortiereAufgaben(gefiltert, heute);
  const zurueck = ziel({});

  return (
    <div>
      <PageHeader
        eyebrow="Aufgaben"
        title="Aufgaben"
        description="Alle offenen organisatorischen Tätigkeiten über Ihre Veranstaltungen hinweg – dringlichstes zuerst."
      />

      {offeneInaktive.length > 0 ? (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-medium">
              {offeneInaktive.length} offene {offeneInaktive.length === 1 ? "Aufgabe" : "Aufgaben"} zu abgesagten oder
              abgelehnten Veranstaltungen
            </p>
            <p className="mt-1 leading-relaxed">
              Diese Aufgaben sind in der Standardansicht ausgeblendet, damit die tägliche Übersicht übersichtlich bleibt.
              Bitte prüfen Sie, ob noch Nachbereitung nötig ist.
            </p>
            <Link href={ziel({ inaktiv: "1", sicht: "offen" })} className="mt-2 inline-block font-medium underline">
              Aufgaben dieser Veranstaltungen anzeigen
            </Link>
          </div>
        </div>
      ) : null}

      <div className="mb-4 grid gap-4 sm:grid-cols-3">
        <StatCard testId="aufgaben-kennzahl-offen" tone="hellblau" icon={ListChecks} label="Offene Aufgaben" value={kennzahlen.offen} hint="aktive Veranstaltungen" />
        <StatCard
          testId="aufgaben-kennzahl-ueberfaellig"
          tone="rose"
          icon={AlertTriangle}
          label="Überfällig"
          value={kennzahlen.ueberfaellig}
          hint="aktive Veranstaltungen"
        />
        <StatCard
          testId="aufgaben-kennzahl-heute"
          tone="gelb"
          icon={CalendarClock}
          label="Heute fällig"
          value={kennzahlen.heute}
          hint="aktive Veranstaltungen"
        />
      </div>
      <p className="mb-6 text-xs text-muted">
        Die Kennzahlen oben beschreiben den gesamten aktiven Aufgabenbestand (geplante, bestätigte und durchgeführte
        Veranstaltungen), nicht die gefilterte Liste darunter.
      </p>

      <Card className="overflow-hidden">
        <CardHeader
          title={
            <span className="flex items-center gap-2">
              <ListChecks className="h-4 w-4 text-muted" />
              Aufgabenliste
            </span>
          }
          description={`${sortiert.length} ${sortiert.length === 1 ? "Aufgabe" : "Aufgaben"} in dieser Ansicht`}
        />

        <div className="flex flex-wrap gap-2 border-b border-line px-5 py-3">
          {SICHTEN.map((eintrag) => (
            <Link
              key={eintrag.value}
              href={ziel({ sicht: eintrag.value })}
              className={cn(
                "rounded-full border px-3 py-1 text-xs font-medium transition",
                sicht === eintrag.value
                  ? "border-accent bg-accent-soft text-accent-strong"
                  : "border-line bg-surface text-ink-soft hover:bg-surface-muted",
              )}
            >
              {eintrag.label}
            </Link>
          ))}
          {inklusiveInaktiv ? <Badge tone="warning">inkl. abgesagter/abgelehnter</Badge> : null}
        </div>

        <form method="get" action="/aufgaben" className="flex flex-wrap items-end gap-3 border-b border-line px-5 py-4">
          {sicht !== "offen" ? <input type="hidden" name="sicht" value={sicht} /> : null}
          {inklusiveInaktiv ? <input type="hidden" name="inaktiv" value="1" /> : null}
          <label className="flex flex-col text-xs font-medium uppercase tracking-wide text-muted">
            Nach Veranstaltung filtern
            <select name="veranstaltung" defaultValue={veranstaltungFilter} className="select mt-1.5 min-w-[14rem]">
              <option value="">Alle Veranstaltungen</option>
              {veranstaltungen.map((veranstaltung) => (
                <option key={veranstaltung.id} value={veranstaltung.id}>
                  {veranstaltung.bezeichnung}
                </option>
              ))}
            </select>
          </label>
          <label className="flex flex-col text-xs font-medium uppercase tracking-wide text-muted">
            Suche
            <input
              type="search"
              name="q"
              defaultValue={suche}
              placeholder="Aufgabenbezeichnung"
              className="input mt-1.5 min-w-[14rem]"
            />
          </label>
          <label className="flex items-center gap-2 pb-2 text-sm text-ink-soft">
            <input type="checkbox" name="inaktiv" value="1" defaultChecked={inklusiveInaktiv} className="h-4 w-4" />
            Auch abgesagte/abgelehnte
          </label>
          <button type="submit" className="btn btn-secondary">
            Anwenden
          </button>
          <Link href="/aufgaben" className="btn btn-ghost">
            Zurücksetzen
          </Link>
        </form>

        <div className="border-b border-line px-5 py-4">
          <details>
            <summary className="btn btn-primary w-fit list-none">
              <Plus className="h-4 w-4" />
              Aufgabe hinzufügen
            </summary>
            <div className="mt-4 max-w-xl">
              <AufgabeForm
                action={createAufgabe}
                initial={emptyFormState}
                zurueck={zurueck}
                veranstaltungen={veranstaltungen}
                defaultVeranstaltungId={veranstaltungFilter || undefined}
                submitLabel="Aufgabe speichern"
              />
            </div>
          </details>
        </div>

        {sortiert.length === 0 ? (
          <div className="p-5">
            <EmptyState
              title="Keine Aufgaben in dieser Ansicht"
              description="Passen Sie den Filter an oder erfassen Sie eine neue Aufgabe."
            />
          </div>
        ) : (
          <AufgabenListe aufgaben={sortiert} zurueck={zurueck} zeigeVeranstaltung heute={heute} />
        )}
      </Card>
    </div>
  );
}

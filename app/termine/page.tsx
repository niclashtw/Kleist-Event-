import Link from "next/link";
import { AlertTriangle, LayoutGrid, List, Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Badge, Card, CardHeader, EmptyState, PageHeader, StatCard } from "@/components/ui";
import { TerminForm } from "@/components/termin-form";
import { TermineListe, type TerminAnzeige } from "@/components/termine-liste";
import { Monatskalender, type KalenderVeranstaltung } from "@/components/monatskalender";
import { createTermin } from "@/app/termine/actions";
import { emptyFormState } from "@/lib/forms";
import { istAktiveAufgabenVeranstaltung } from "@/lib/aufgaben";
import { germanToday, kalenderTageZwischen } from "@/lib/format";
import {
  aktuellerMonat,
  berechneTerminKennzahlen,
  findeUeberschneidungen,
  ladeAlleTermine,
  parseMonatInput,
  sortiereTermine,
  terminTagKategorie,
  toMonatInput,
  type ZentralerTermin,
} from "@/lib/termine";

export const dynamic = "force-dynamic";

const SICHTEN = ["liste", "kalender"] as const;
const ZEITRAEUME = [
  { value: "anstehend", label: "Anstehend" },
  { value: "heute", label: "Heute" },
  { value: "7tage", label: "Nächste 7 Tage" },
  { value: "30tage", label: "Nächste 30 Tage" },
  { value: "vergangen", label: "Vergangen" },
  { value: "alle", label: "Alle" },
] as const;

export default async function TerminePage({
  searchParams,
}: {
  searchParams: Promise<{
    ansicht?: string;
    monat?: string;
    tag?: string;
    veranstaltung?: string;
    q?: string;
    zeitraum?: string;
    inaktiv?: string;
    neu?: string;
  }>;
}) {
  const params = await searchParams;
  const ansicht = SICHTEN.includes(params.ansicht as (typeof SICHTEN)[number]) ? params.ansicht! : "liste";
  const zeitraum = ZEITRAEUME.some((eintrag) => eintrag.value === params.zeitraum) ? params.zeitraum! : "anstehend";
  const veranstaltungFilter = params.veranstaltung?.trim() ?? "";
  const suche = params.q?.trim() ?? "";
  const inklusiveInaktiv = params.inaktiv === "1";
  const neuDatum = params.neu?.trim() ?? "";
  const heute = germanToday();
  const now = new Date();

  const [alle, veranstaltungen] = await Promise.all([
    ladeAlleTermine(),
    prisma.veranstaltung.findMany({
      select: {
        id: true,
        bezeichnung: true,
        datum: true,
        veranstaltungsstatus: true,
        angebotsstatus: true,
      },
      orderBy: { bezeichnung: "asc" },
    }),
  ]);

  const aktiveTermine = alle.filter((termin) => istAktiveAufgabenVeranstaltung(termin.veranstaltung));
  const kennzahlen = berechneTerminKennzahlen(aktiveTermine, heute);
  const ueberschneidungen = findeUeberschneidungen(aktiveTermine);
  const inaktiveAnstehend = alle.filter(
    (termin) => !istAktiveAufgabenVeranstaltung(termin.veranstaltung) && terminTagKategorie(termin, heute) !== "VERGANGEN",
  );

  const basis: Record<string, string> = {
    ansicht,
    veranstaltung: veranstaltungFilter,
    q: suche,
    zeitraum,
    inaktiv: inklusiveInaktiv ? "1" : "",
  };

  function baueHref(overrides: Record<string, string>): string {
    const werte = { ...basis, ...overrides };
    const p = new URLSearchParams();
    if (werte.ansicht && werte.ansicht !== "liste") p.set("ansicht", werte.ansicht);
    if (werte.veranstaltung) p.set("veranstaltung", werte.veranstaltung);
    if (werte.q) p.set("q", werte.q);
    if (werte.zeitraum && werte.zeitraum !== "anstehend") p.set("zeitraum", werte.zeitraum);
    if (werte.inaktiv === "1") p.set("inaktiv", "1");
    if (werte.monat) p.set("monat", werte.monat);
    if (werte.tag) p.set("tag", werte.tag);
    if (werte.neu) p.set("neu", werte.neu);
    const query = p.toString();
    return query ? `/termine?${query}` : "/termine";
  }

  let gefiltert: ZentralerTermin[] = inklusiveInaktiv ? alle : aktiveTermine;
  if (veranstaltungFilter) gefiltert = gefiltert.filter((termin) => termin.veranstaltungId === veranstaltungFilter);
  if (suche) {
    const nadel = suche.toLowerCase();
    gefiltert = gefiltert.filter((termin) => termin.bezeichnung.toLowerCase().includes(nadel));
  }

  const sortiert = sortiereTermine(gefiltert, "asc");
  const anstehend = sortiert.filter((termin) => terminTagKategorie(termin, heute) !== "VERGANGEN");
  const vergangen = sortiereTermine(
    sortiert.filter((termin) => terminTagKategorie(termin, heute) === "VERGANGEN"),
    "desc",
  );

  function nachZeitraum(liste: ZentralerTermin[]): ZentralerTermin[] {
    return liste.filter((termin) => {
      const tage = kalenderTageZwischen(termin.datum, heute);
      switch (zeitraum) {
        case "heute":
          return tage === 0;
        case "7tage":
          return tage >= 0 && tage <= 7;
        case "30tage":
          return tage >= 0 && tage <= 30;
        case "vergangen":
          return tage < 0;
        default:
          return true;
      }
    });
  }

  const nurVergangen = zeitraum === "vergangen";
  const zeigeVergangenGetrennt = zeitraum === "anstehend" || zeitraum === "alle";
  const sichtbareAnstehend = nurVergangen
    ? []
    : zeigeVergangenGetrennt
      ? nachZeitraum(anstehend)
      : nachZeitraum(sortiert);
  const sichtbareVergangen = nurVergangen ? vergangen : zeigeVergangenGetrennt ? vergangen : [];

  const kalender = parseMonatInput(params.monat) ?? aktuellerMonat(heute);
  const ausgewaehlterTag = params.tag?.trim() || null;
  const kalenderTermine: TerminAnzeige[] = gefiltert;
  const kalenderVeranstaltungen: KalenderVeranstaltung[] = veranstaltungen
    .filter((veranstaltung) => (inklusiveInaktiv ? true : istAktiveAufgabenVeranstaltung(veranstaltung)))
    .filter((veranstaltung) => !veranstaltungFilter || veranstaltung.id === veranstaltungFilter)
    .filter(
      (veranstaltung): veranstaltung is typeof veranstaltung & { datum: Date } => veranstaltung.datum !== null,
    );

  const zurueck = baueHref({});

  return (
    <div>
      <PageHeader
        eyebrow="Termine"
        title="Termine"
        description="Alle Besprechungen, Briefings und Vorbereitungstermine über Ihre Veranstaltungen hinweg."
        actions={
          <div className="flex items-center gap-1 rounded-lg border border-line bg-surface p-1">
            <Link
              href={baueHref({ ansicht: "liste" })}
              className={`btn px-3 py-1.5 text-sm ${ansicht === "liste" ? "btn-primary" : "btn-ghost"}`}
            >
              <List className="h-4 w-4" />
              Liste
            </Link>
            <Link
              href={baueHref({ ansicht: "kalender" })}
              className={`btn px-3 py-1.5 text-sm ${ansicht === "kalender" ? "btn-primary" : "btn-ghost"}`}
            >
              <LayoutGrid className="h-4 w-4" />
              Kalender
            </Link>
          </div>
        }
      />

      <div className="mb-4 grid gap-4 sm:grid-cols-2">
        <StatCard
          testId="termine-kennzahl-heute"
          label="Heute"
          value={kennzahlen.heute}
          hint="Termine am heutigen Tag (nur aktive Veranstaltungen)."
        />
        <StatCard
          testId="termine-kennzahl-naechste7"
          label="Nächste 7 Tage"
          value={kennzahlen.naechste7Tage}
          hint="Termine an den kommenden 7 Tagen ohne heute (nur aktive Veranstaltungen)."
        />
      </div>

      {!inklusiveInaktiv && inaktiveAnstehend.length > 0 ? (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-medium">
              {inaktiveAnstehend.length} anstehende {inaktiveAnstehend.length === 1 ? "Termin" : "Termine"} zu
              abgesagten oder abgelehnten Veranstaltungen
            </p>
            <p className="mt-1 leading-relaxed">
              Diese Termine sind in der Standardansicht ausgeblendet, damit die tägliche Übersicht ruhig bleibt. Bitte
              prüfen Sie, ob sie noch nötig sind.
            </p>
            <Link href={baueHref({ inaktiv: "1" })} className="mt-2 inline-block font-medium underline">
              Termine dieser Veranstaltungen anzeigen
            </Link>
          </div>
        </div>
      ) : null}

      <Card className="mb-6">
        <form className="flex flex-wrap items-end gap-4 p-5" action="/termine">
          <input type="hidden" name="ansicht" value={ansicht} />
          {inklusiveInaktiv ? <input type="hidden" name="inaktiv" value="1" /> : null}
          {kalender ? <input type="hidden" name="monat" value={toMonatInput(kalender.jahr, kalender.monat)} /> : null}

          <div className="flex flex-col">
            <label htmlFor="q" className="label">
              Suche
            </label>
            <input id="q" name="q" className="input" defaultValue={suche} placeholder="Terminbezeichnung" />
          </div>

          <div className="flex flex-col">
            <label htmlFor="veranstaltung" className="label">
              Veranstaltung
            </label>
            <select id="veranstaltung" name="veranstaltung" className="select" defaultValue={veranstaltungFilter}>
              <option value="">Alle Veranstaltungen</option>
              {veranstaltungen.map((veranstaltung) => (
                <option key={veranstaltung.id} value={veranstaltung.id}>
                  {veranstaltung.bezeichnung}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-col">
            <label htmlFor="zeitraum" className="label">
              Zeitraum
            </label>
            <select id="zeitraum" name="zeitraum" className="select" defaultValue={zeitraum}>
              {ZEITRAEUME.map((eintrag) => (
                <option key={eintrag.value} value={eintrag.value}>
                  {eintrag.label}
                </option>
              ))}
            </select>
          </div>

          <button type="submit" className="btn btn-secondary">
            Anwenden
          </button>
          <Link href="/termine" className="btn btn-ghost">
            Zurücksetzen
          </Link>
        </form>
      </Card>

      <Card className="mb-6 overflow-hidden">
        <details>
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-5 py-4 hover:bg-surface-muted/40">
            <span>
              <span className="font-display text-base font-semibold tracking-tight text-ink">Termin hinzufügen</span>
              <span className="mt-0.5 block text-sm text-ink-soft">Termin direkt in der Übersicht anlegen.</span>
            </span>
            <span className="btn btn-primary px-3 py-1.5 text-xs">
              <Plus className="h-3.5 w-3.5" />
              Neu
            </span>
          </summary>
          <div className="border-t border-line p-5">
            <TerminForm
              action={createTermin}
              initial={emptyFormState}
              zurueck={zurueck}
              veranstaltungen={veranstaltungen}
              defaultDatum={/^\d{4}-\d{2}-\d{2}$/.test(neuDatum) ? neuDatum : ""}
              submitLabel="Termin speichern"
            />
          </div>
        </details>
      </Card>

      {ansicht === "kalender" ? (
        <Monatskalender
          jahr={kalender.jahr}
          monat={kalender.monat}
          termine={kalenderTermine}
          veranstaltungen={kalenderVeranstaltungen}
          ausgewaehlterTag={ausgewaehlterTag}
          heute={heute}
          ueberschneidungen={ueberschneidungen}
          baueHref={baueHref}
        />
      ) : (
        <Card className="overflow-hidden" testId="termine-liste">
          {sichtbareAnstehend.length === 0 && sichtbareVergangen.length === 0 ? (
            <div className="p-5">
              <EmptyState
                title="Keine Termine in dieser Ansicht"
                description="Passen Sie Suche, Veranstaltung oder Zeitraum an oder legen Sie oben einen neuen Termin an."
              />
            </div>
          ) : (
            <>
              {!nurVergangen ? (
                sichtbareAnstehend.length > 0 ? (
                  <TermineListe
                    termine={sichtbareAnstehend}
                    zurueck={zurueck}
                    zeigeVeranstaltung
                    ueberschneidungen={ueberschneidungen}
                    now={now}
                    testId="termine-anstehend"
                  />
                ) : (
                  <p className="px-5 py-6 text-sm text-ink-soft">Keine anstehenden Termine in dieser Ansicht.</p>
                )
              ) : null}

              {sichtbareVergangen.length > 0 ? (
                nurVergangen ? (
                  <TermineListe
                    termine={sichtbareVergangen}
                    zurueck={zurueck}
                    zeigeVeranstaltung
                    ueberschneidungen={ueberschneidungen}
                    now={now}
                    testId="termine-vergangen"
                  />
                ) : (
                  <details className="border-t border-line">
                    <summary className="flex cursor-pointer items-center justify-between px-5 py-3 text-xs font-semibold uppercase tracking-wide text-muted hover:bg-surface-muted/40">
                      <span>Vergangene Termine ({sichtbareVergangen.length})</span>
                      <span aria-hidden className="text-muted">
                        ein-/ausblenden
                      </span>
                    </summary>
                    <TermineListe
                      termine={sichtbareVergangen}
                      zurueck={zurueck}
                      zeigeVeranstaltung
                      ueberschneidungen={ueberschneidungen}
                      now={now}
                    />
                  </details>
                )
              ) : null}
            </>
          )}
        </Card>
      )}
    </div>
  );
}

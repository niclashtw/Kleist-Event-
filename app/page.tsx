import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CalendarDays,
  Euro,
  Info,
  ListChecks,
  Plus,
  ShieldAlert,
  Sparkles,
  TrendingUp,
  Users,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Badge, Card, CardHeader, EmptyState, StatCard, cn, type StatTone } from "@/components/ui";
import { VERANSTALTUNGSSTATUS, optionLabel, optionTone, type BadgeTone } from "@/lib/options";
import { formatCents } from "@/lib/money";
import { formatDate, germanToday, toDateInput } from "@/lib/format";
import { berechneVendorCutoffUebersicht, cutoffStatusLabel } from "@/lib/cutoff";
import { berechneBudget, zuBuchungKosten } from "@/lib/budget";
import { berechneAnzahlung, summeAnzahlungenCent } from "@/lib/anzahlung";
import { berechneBr05 } from "@/lib/br05";
import {
  berechneDashboardKennzahlen,
  erkenneStatusKonflikte,
  waehleNaechsteVeranstaltungen,
} from "@/lib/dashboard";
import {
  aufgabenHeute,
  berechneAufgabenKennzahlen,
  istAktiveAufgabenVeranstaltung,
  istSichtbareAufgabe,
  ladeAlleAufgaben,
  sortiereAufgaben,
} from "@/lib/aufgaben";
import { aktuellerMonat, findeUeberschneidungen, ladeAlleTermine, parseMonatInput } from "@/lib/termine";
import { zaehleOffeneAenderungspruefungen } from "@/lib/aenderungen";
import { zaehleLaufendeStornoVorgaenge } from "@/lib/storno";
import { AufgabenListe } from "@/components/aufgaben-liste";
import { MiniKalender, type KalenderVeranstaltung } from "@/components/mini-kalender";
import type { TerminAnzeige } from "@/components/termine-liste";

export const dynamic = "force-dynamic";

function anzahlText(anzahl: number, einzahl: string, mehrzahl: string): string {
  return `${anzahl} ${anzahl === 1 ? einzahl : mehrzahl}`;
}

type Warnung = { tone: BadgeTone; title: string; detail: string; href: string; rang: number };

const RANG: Record<string, number> = { danger: 0, warning: 1, info: 2, neutral: 3, success: 4, accent: 5 };

export default async function UebersichtPage({
  searchParams,
}: {
  searchParams: Promise<{ monat?: string; tag?: string }>;
}) {
  const params = await searchParams;
  const heute = germanToday();
  const heuteAufgaben = aufgabenHeute();

  const [kundenAnzahl, veranstaltungen, alleAufgaben, alleTermine, offeneAenderungen, laufendeStorno] = await Promise.all([
    prisma.kunde.count(),
    prisma.veranstaltung.findMany({
      select: {
        id: true,
        bezeichnung: true,
        datum: true,
        ort: true,
        veranstaltungsstatus: true,
        angebotsstatus: true,
        budgetCent: true,
        kunde: { select: { name: true } },
        buchungen: {
          select: {
            id: true,
            status: true,
            leistung: true,
            geplantCent: true,
            bestaetigtCent: true,
            geaendertAm: true,
            dienstleister: { select: { firma: true } },
            vertraege: { select: { nachtraege: { select: { aenderungCent: true, status: true } } } },
            stornoBuchungen: { select: { bearbeitungsstatus: true } },
          },
        },
        anzahlungen: { select: { betragCent: true, eingangAm: true } },
        rechnungen: { select: { id: true, richtung: true, art: true, status: true, betragCent: true, versandAm: true } },
        risikoakzeptanzen: {
          select: { id: true, buchungId: true, begruendung: true, zeitpunkt: true, cutoffAm: true, zurueckgenommenAm: true },
        },
      },
      orderBy: { datum: "asc" },
    }),
    ladeAlleAufgaben(),
    ladeAlleTermine(),
    zaehleOffeneAenderungspruefungen(),
    zaehleLaufendeStornoVorgaenge(),
  ]);

  const kennzahlen = berechneDashboardKennzahlen({ kundenAnzahl, veranstaltungen });
  const kommende = waehleNaechsteVeranstaltungen(veranstaltungen, heute, 4);

  const aktiveAufgaben = alleAufgaben.filter(istSichtbareAufgabe);
  const offeneStornoAufgaben = aktiveAufgaben.filter(
    (aufgabe) => aufgabe.kategorie === "STORNO" && !aufgabe.erledigt,
  ).length;
  const aufgabenKennzahlen = berechneAufgabenKennzahlen(aktiveAufgaben, heuteAufgaben);
  const offeneAufgaben = sortiereAufgaben(
    aktiveAufgaben.filter((aufgabe) => !aufgabe.erledigt),
    heuteAufgaben,
  );
  const sichtbareAufgaben = offeneAufgaben.slice(0, 6);

  const aktiveTermine = alleTermine.filter((termin) => istAktiveAufgabenVeranstaltung(termin.veranstaltung));
  const ueberschneidungen = findeUeberschneidungen(aktiveTermine);
  const kalender = parseMonatInput(params.monat) ?? aktuellerMonat(heute);
  const ausgewaehlterTag = /^\d{4}-\d{2}-\d{2}$/.test(params.tag ?? "") ? params.tag! : toDateInput(heute);
  const kalenderTermine: TerminAnzeige[] = aktiveTermine;
  const kalenderVeranstaltungen: KalenderVeranstaltung[] = veranstaltungen
    .filter((veranstaltung) => veranstaltung.datum && !Number.isNaN(veranstaltung.datum.getTime()))
    .map((veranstaltung) => ({
      id: veranstaltung.id,
      bezeichnung: veranstaltung.bezeichnung,
      datum: veranstaltung.datum!,
      veranstaltungsstatus: veranstaltung.veranstaltungsstatus,
    }));

  function baueHref(overrides: Record<string, string>): string {
    const werte = { monat: `${kalender.jahr}-${String(kalender.monat).padStart(2, "0")}`, tag: ausgewaehlterTag, ...overrides };
    const p = new URLSearchParams();
    if (werte.monat) p.set("monat", werte.monat);
    if (werte.tag) p.set("tag", werte.tag);
    const query = p.toString();
    return query ? `/?${query}` : "/";
  }

  // Warnungen ausschliesslich aus vorhandenen Fachsignalen (Cutoff, Budget, Anzahlung, Statuskonflikt).
  const warnungen: Warnung[] = [];
  for (const veranstaltung of kommende) {
    const cutoff = berechneVendorCutoffUebersicht({
      datum: veranstaltung.datum,
      veranstaltungsstatus: veranstaltung.veranstaltungsstatus,
      buchungen: veranstaltung.buchungen,
      akzeptanzen: veranstaltung.risikoakzeptanzen,
      heute,
    });
    if (cutoff.warnungAktiv && (cutoff.status === "VORWARNUNG" || cutoff.status === "HEUTE" || cutoff.status === "UEBERSCHRITTEN")) {
      warnungen.push({
        tone: cutoff.status === "VORWARNUNG" ? "warning" : "danger",
        title: `${cutoffStatusLabel(cutoff.status)} · ${veranstaltung.bezeichnung}`,
        detail: `${anzahlText(cutoff.anzahlOffenOhneAkzeptanz, "offene Buchung", "offene Buchungen")} vor der Buchungsfrist.`,
        href: `/veranstaltungen/${veranstaltung.id}?tab=buchungen`,
        rang: RANG[cutoff.status === "VORWARNUNG" ? "warning" : "danger"],
      });
    }
    const budget = berechneBudget(veranstaltung.budgetCent, veranstaltung.buchungen.map(zuBuchungKosten));
    if (budget.status === "UEBERSCHRITTEN" || budget.status === "WARNUNG") {
      warnungen.push({
        tone: budget.status === "UEBERSCHRITTEN" ? "danger" : "warning",
        title: `${budget.status === "UEBERSCHRITTEN" ? "Budget überschritten" : "Budget fast ausgeschöpft"} · ${veranstaltung.bezeichnung}`,
        detail: `${budget.auslastungProzent !== null ? Math.round(budget.auslastungProzent) : 0} % des Budgets durch verbindliche Buchungen belegt.`,
        href: `/veranstaltungen/${veranstaltung.id}`,
        rang: RANG[budget.status === "UEBERSCHRITTEN" ? "danger" : "warning"],
      });
    }
    const anzahlung = berechneAnzahlung(veranstaltung.budgetCent, summeAnzahlungenCent(veranstaltung.anzahlungen));
    if (
      veranstaltung.buchungen.length > 0 &&
      !anzahlung.freigegeben &&
      veranstaltung.veranstaltungsstatus !== "ABGESAGT" &&
      veranstaltung.veranstaltungsstatus !== "DURCHGEFUEHRT"
    ) {
      warnungen.push({
        tone: "info",
        title: `Anzahlung offen · ${veranstaltung.bezeichnung}`,
        detail: "Die erforderliche Anzahlung (30 %) ist noch nicht vollständig eingegangen.",
        href: `/veranstaltungen/${veranstaltung.id}`,
        rang: RANG.info,
      });
    }
    const br05 = berechneBr05({
      datum: veranstaltung.datum,
      veranstaltungsstatus: veranstaltung.veranstaltungsstatus,
      angebotsstatus: veranstaltung.angebotsstatus,
      rechnungen: veranstaltung.rechnungen,
      heute,
    });
    if (br05.warnungAktiv) {
      warnungen.push({
        tone: br05.status === "FEHLT" ? "danger" : "warning",
        title: `Restrechnung (BR05) · ${veranstaltung.bezeichnung}`,
        detail:
          br05.status === "FEHLT"
            ? "Die Restrechnung fehlt (spätestens 14 Tage vor der Veranstaltung zu versenden)."
            : br05.status === "NICHT_VERSENDET"
              ? "Die Restrechnung ist noch nicht als versendet dokumentiert."
              : "Die Restrechnung wurde verspätet versendet.",
        href: `/veranstaltungen/${veranstaltung.id}?tab=finanzen`,
        rang: RANG[br05.status === "FEHLT" ? "danger" : "warning"],
      });
    }
  }
  for (const veranstaltung of veranstaltungen) {
    if (erkenneStatusKonflikte(veranstaltung).length > 0) {
      warnungen.push({
        tone: "danger",
        title: `Statuskonflikt · ${veranstaltung.bezeichnung}`,
        detail: "Widersprüchliche Statusangaben – bitte auf der Veranstaltungsseite prüfen.",
        href: `/veranstaltungen/${veranstaltung.id}`,
        rang: RANG.danger,
      });
    }
  }
  warnungen.sort((a, b) => a.rang - b.rang);
  const sichtbareWarnungen = warnungen.slice(0, 4);

  const kpiTones: StatTone[] = ["hellblau", "gelb", "salbei", "rose"];

  return (
    <div>
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-brand">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-brand" />
            {formatDate(heute)}
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight text-ink sm:text-4xl">
            Willkommen zurück, Sabine
          </h1>
          <p className="mt-1.5 max-w-xl text-sm text-ink-soft">
            Ihr aktueller Arbeitsalltag: Kennzahlen, offene Aufgaben, Termine und anstehende Veranstaltungen auf einen Blick.
          </p>
        </div>
        <Link href="/veranstaltungen/neu" className="btn btn-primary">
          <Plus className="h-4 w-4" />
          Neue Veranstaltung
        </Link>
      </header>

      <div className="mb-5 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12">
        <div className="sm:col-span-2 lg:col-span-4">
          <StatCard
            testId="kennzahl-gesichert"
            tone={kpiTones[0]}
            icon={Euro}
            emphasis
            label="Gesichertes Auftragsvolumen"
            value={formatCents(kennzahlen.gesichertesAuftragsvolumenCent)}
            hint={anzahlText(kennzahlen.gesicherteVeranstaltungen, "bestätigte Veranstaltung", "bestätigte Veranstaltungen")}
          />
        </div>
        <div className="col-span-1 lg:col-span-3">
          <StatCard
            testId="kennzahl-aktiv"
            tone={kpiTones[1]}
            icon={CalendarDays}
            label="Aktive Veranstaltungen"
            value={kennzahlen.aktiveVeranstaltungen}
            hint="geplant oder bestätigt"
          />
        </div>
        <div className="col-span-1 lg:col-span-3">
          <StatCard
            testId="kennzahl-potenzial"
            tone={kpiTones[2]}
            icon={TrendingUp}
            label="Unverbindliches Potenzial"
            value={formatCents(kennzahlen.unverbindlichesPotenzialCent)}
            hint={anzahlText(kennzahlen.potenzialVeranstaltungen, "geplante Veranstaltung", "geplante Veranstaltungen")}
          />
        </div>
        <div className="sm:col-span-2 lg:col-span-2">
          <StatCard
            testId="kennzahl-kunden"
            tone={kpiTones[3]}
            icon={Users}
            label="Kunden"
            value={kennzahlen.kundenAnzahl}
            hint="im Verzeichnis"
          />
        </div>
      </div>

      <div className="mb-5 flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-ink-soft">
        <span data-testid="kennzahl-abgeschlossen">
          Abgeschlossen:{" "}
          <span className="tabular-nums text-ink">{kennzahlen.abgeschlosseneVeranstaltungen}</span> ·{" "}
          <span className="tabular-nums text-ink">{formatCents(kennzahlen.abgeschlossenesAuftragsvolumenCent)}</span>
        </span>
        <span data-testid="kennzahl-abgesagt">
          Abgesagt: <span className="tabular-nums text-ink">{kennzahlen.abgesagteVeranstaltungen}</span>
        </span>
        {kennzahlen.statusKonflikte > 0 ? (
          <span className="text-warn-ink">
            {anzahlText(kennzahlen.statusKonflikte, "Veranstaltung", "Veranstaltungen")} mit widersprüchlichen Statusangaben
          </span>
        ) : null}
      </div>

      {laufendeStorno > 0 || offeneAenderungen > 0 || offeneStornoAufgaben > 0 ? (
        <div className="mb-5 flex flex-wrap items-center gap-3" data-testid="f010-hinweise">
          {laufendeStorno > 0 ? (
            <Link
              href="/veranstaltungen"
              className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2 text-sm text-ink-soft transition hover:bg-surface-muted"
            >
              <ShieldAlert className="h-4 w-4 text-warn-ink" />
              <span>
                <span className="tabular-nums font-medium text-ink">{laufendeStorno}</span> laufende
                {laufendeStorno === 1 ? " Stornierungsbearbeitung" : " Stornierungsbearbeitungen"}
              </span>
            </Link>
          ) : null}
          {offeneStornoAufgaben > 0 ? (
            <Link
              href="/aufgaben"
              className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2 text-sm text-ink-soft transition hover:bg-surface-muted"
            >
              <ListChecks className="h-4 w-4 text-brand-strong" />
              <span>
                <span className="tabular-nums font-medium text-ink">{offeneStornoAufgaben}</span> offene
                {offeneStornoAufgaben === 1 ? " Stornierungsaufgabe" : " Stornierungsaufgaben"}
              </span>
            </Link>
          ) : null}
          {offeneAenderungen > 0 ? (
            <Link
              href="/veranstaltungen"
              className="flex items-center gap-2 rounded-xl border border-line bg-surface px-3.5 py-2 text-sm text-ink-soft transition hover:bg-surface-muted"
            >
              <Info className="h-4 w-4 text-info-ink" />
              <span>
                <span className="tabular-nums font-medium text-ink">{offeneAenderungen}</span> offene
                {offeneAenderungen === 1 ? " Änderungsprüfung" : " Änderungsprüfungen"}
              </span>
            </Link>
          ) : null}
        </div>
      ) : null}

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <div className="flex flex-col gap-5 lg:col-span-2">
          <Card className="overflow-hidden">
            <CardHeader
              title={
                <span className="flex items-center gap-2">
                  <ListChecks className="h-4 w-4 text-brand-strong" />
                  Aufgaben
                </span>
              }
              description={
                aufgabenKennzahlen.offen === 0
                  ? "Alle offenen Aufgaben erledigt."
                  : `${aufgabenKennzahlen.ueberfaellig} überfällig · ${aufgabenKennzahlen.heute} heute fällig · ${aufgabenKennzahlen.offen} offen`
              }
              actions={
                <Link href="/aufgaben" className="btn btn-ghost px-2.5 py-1.5 text-xs">
                  Alle Aufgaben
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              }
            />
            {sichtbareAufgaben.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={ListChecks}
                  title="Keine offenen Aufgaben"
                  description="Aktuell sind keine offenen Aufgaben erfasst."
                  action={
                    <Link href="/aufgaben" className="btn btn-secondary">
                      Aufgabe anlegen
                    </Link>
                  }
                />
              </div>
            ) : (
              <AufgabenListe
                aufgaben={sichtbareAufgaben}
                zurueck="/"
                zeigeVeranstaltung
                heute={heuteAufgaben}
                variant="compact"
              />
            )}
          </Card>

          <Card className="overflow-hidden" testId="dashboard-anstehende">
            <CardHeader
              title="Anstehende Veranstaltungen"
              description="Die zeitlich nächsten Termine aus Ihrer Planung."
              actions={
                <Link href="/veranstaltungen" className="btn btn-ghost px-2.5 py-1.5 text-xs">
                  Alle ansehen
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              }
            />
            {kommende.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={Sparkles}
                  title="Noch keine anstehenden Veranstaltungen"
                  description="Legen Sie Ihre erste Veranstaltung an, um hier den Überblick zu behalten."
                  action={
                    <Link href="/veranstaltungen/neu" className="btn btn-primary">
                      <Plus className="h-4 w-4" />
                      Veranstaltung anlegen
                    </Link>
                  }
                />
              </div>
            ) : (
              <ul className="divide-y divide-line">
                {kommende.map((veranstaltung) => {
                  const cutoff = berechneVendorCutoffUebersicht({
                    datum: veranstaltung.datum,
                    veranstaltungsstatus: veranstaltung.veranstaltungsstatus,
                    buchungen: veranstaltung.buchungen,
                    akzeptanzen: veranstaltung.risikoakzeptanzen,
                    heute,
                  });
                  return (
                    <li key={veranstaltung.id} className="flex items-center gap-4 px-5 py-3.5">
                      <div className="flex w-14 shrink-0 flex-col items-center rounded-xl bg-surface-muted py-1.5">
                        <span className="text-[10px] font-semibold uppercase text-muted">
                          {veranstaltung.datum ? formatDate(veranstaltung.datum).slice(3, 6) : "—"}
                        </span>
                        <span className="font-display text-lg font-semibold tabular-nums text-ink">
                          {veranstaltung.datum ? formatDate(veranstaltung.datum).slice(0, 2) : "—"}
                        </span>
                      </div>
                      <div className="min-w-0 flex-1">
                        <Link
                          href={`/veranstaltungen/${veranstaltung.id}`}
                          className="font-medium text-ink hover:text-brand-strong"
                        >
                          {veranstaltung.bezeichnung}
                        </Link>
                        <p className="truncate text-xs text-muted">
                          {veranstaltung.kunde.name}
                          {veranstaltung.ort ? ` · ${veranstaltung.ort}` : ""}
                        </p>
                      </div>
                      <div className="flex shrink-0 flex-col items-end gap-1">
                        <Badge tone={optionTone(VERANSTALTUNGSSTATUS, veranstaltung.veranstaltungsstatus)}>
                          {optionLabel(VERANSTALTUNGSSTATUS, veranstaltung.veranstaltungsstatus)}
                        </Badge>
                        {cutoff.warnungAktiv &&
                        (cutoff.status === "VORWARNUNG" || cutoff.status === "HEUTE" || cutoff.status === "UEBERSCHRITTEN") ? (
                          <span
                            className={cn(
                              "flex items-center gap-1 text-[10px] font-semibold",
                              cutoff.status === "VORWARNUNG" ? "text-warn-ink" : "text-danger-ink",
                            )}
                          >
                            <ShieldAlert className="h-3 w-3" />
                            {cutoffStatusLabel(cutoff.status)}
                          </span>
                        ) : null}
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Card>
        </div>

        <div className="flex flex-col gap-5">
          <MiniKalender
            jahr={kalender.jahr}
            monat={kalender.monat}
            termine={kalenderTermine}
            veranstaltungen={kalenderVeranstaltungen}
            ausgewaehlterTag={ausgewaehlterTag}
            heute={heute}
            baueHref={baueHref}
            ueberschneidungen={ueberschneidungen}
          />
        </div>

          {sichtbareWarnungen.length > 0 ? (
            <Card className="overflow-hidden">
              <CardHeader
                title={
                  <span className="flex items-center gap-2">
                    <AlertTriangle className="h-4 w-4 text-warn-ink" />
                    Hinweise
                  </span>
                }
                description={warnungen.length > sichtbareWarnungen.length ? `${warnungen.length} insgesamt` : undefined}
              />
              <ul className="divide-y divide-line">
                {sichtbareWarnungen.map((warnung, index) => (
                  <li key={`${warnung.title}-${index}`}>
                    <Link href={warnung.href} className="flex items-start gap-3 px-5 py-3 transition hover:bg-surface-muted/50">
                      <span
                        className={cn(
                          "mt-1 h-2 w-2 shrink-0 rounded-full",
                          warnung.tone === "danger"
                            ? "bg-danger-ink"
                            : warnung.tone === "warning"
                              ? "bg-warn-ink"
                              : "bg-info-ink",
                        )}
                      />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-medium text-ink">{warnung.title}</span>
                        <span className="block text-xs text-ink-soft">{warnung.detail}</span>
                      </span>
                    </Link>
                  </li>
                ))}
              </ul>
            </Card>
          ) : null}
      </div>
    </div>
  );
}

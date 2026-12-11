import Link from "next/link";
import type { Metadata } from "next";
import { AlertTriangle, CalendarDays, MapPin, Plus, Users } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Badge, Card, EmptyState, PageHeader, ProgressBar, cn } from "@/components/ui";
import { VERANSTALTUNGSSTATUS, optionLabel, optionTone } from "@/lib/options";
import { formatCents } from "@/lib/money";
import { formatDate } from "@/lib/format";
import { berechneVendorCutoffUebersicht, cutoffStatusLabel, cutoffStatusTone } from "@/lib/cutoff";
import { berechneBudget, zuBuchungKosten } from "@/lib/budget";
import { VorlageUebersicht } from "@/components/vorlage-uebersicht";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Veranstaltungen" };

export default async function VeranstaltungenPage() {
  const heute = new Date();
  const vorlagen = await prisma.veranstaltungVorlage.findMany({
    orderBy: { name: "asc" },
    include: {
      kunde: { select: { name: true } },
      dienstleister: { select: { id: true } },
      aufgaben: { select: { id: true } },
      termine: { select: { id: true } },
    },
  });
  const veranstaltungen = await prisma.veranstaltung.findMany({
    orderBy: [{ datum: "asc" }, { erstelltAm: "desc" }],
    include: {
      kunde: true,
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
      aufgaben: { select: { erledigt: true } },
      risikoakzeptanzen: {
        select: { id: true, buchungId: true, begruendung: true, zeitpunkt: true, cutoffAm: true, zurueckgenommenAm: true },
      },
    },
  });

  return (
    <div>
      <PageHeader
        eyebrow="Planung"
        title="Veranstaltungen"
        description="Alle Veranstaltungen mit Kunde, Termin, Status, Budget, Buchungen und Aufgaben."
        actions={
          <Link href="/veranstaltungen/neu" className="btn btn-primary">
            <Plus className="h-4 w-4" />
            Neue Veranstaltung
          </Link>
        }
      />

      {veranstaltungen.length === 0 ? (
        <EmptyState
          icon={CalendarDays}
          title="Noch keine Veranstaltungen"
          description="Erfassen Sie Ihre erste Veranstaltung und ordnen Sie sie einem Kunden zu."
          action={
            <Link href="/veranstaltungen/neu" className="btn btn-primary">
              <Plus className="h-4 w-4" />
              Veranstaltung anlegen
            </Link>
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {veranstaltungen.map((veranstaltung) => {
            const cutoff = berechneVendorCutoffUebersicht({
              datum: veranstaltung.datum,
              veranstaltungsstatus: veranstaltung.veranstaltungsstatus,
              buchungen: veranstaltung.buchungen,
              akzeptanzen: veranstaltung.risikoakzeptanzen,
              heute,
            });
            const budget = berechneBudget(veranstaltung.budgetCent, veranstaltung.buchungen.map(zuBuchungKosten));
            const aufgabenGesamt = veranstaltung.aufgaben.length;
            const aufgabenErledigt = veranstaltung.aufgaben.filter((aufgabe) => aufgabe.erledigt).length;
            const aufgabenProzent = aufgabenGesamt === 0 ? 0 : Math.round((aufgabenErledigt / aufgabenGesamt) * 100);
            const offeneBuchungen = veranstaltung.buchungen.filter(
              (buchung) =>
                buchung.status === "GEPLANT" || buchung.status === "ANGEFRAGT" || buchung.status === "ZUGESAGT",
            ).length;
            const warnung =
              cutoff.warnungAktiv && (cutoff.status === "VORWARNUNG" || cutoff.status === "HEUTE" || cutoff.status === "UEBERSCHRITTEN");

            return (
              <Card key={veranstaltung.id} as="article" className="flex flex-col p-5 transition hover:border-line-strong">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link
                      href={`/veranstaltungen/${veranstaltung.id}`}
                      className="font-display text-base font-semibold tracking-tight text-ink hover:text-brand-strong"
                    >
                      {veranstaltung.bezeichnung}
                    </Link>
                    <p className="mt-0.5 flex items-center gap-1.5 text-xs text-muted">
                      <Users className="h-3 w-3" />
                      {veranstaltung.kunde.name}
                    </p>
                  </div>
                  <Badge tone={optionTone(VERANSTALTUNGSSTATUS, veranstaltung.veranstaltungsstatus)}>
                    {optionLabel(VERANSTALTUNGSSTATUS, veranstaltung.veranstaltungsstatus)}
                  </Badge>
                </div>

                <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-soft">
                  <span className="flex items-center gap-1.5 tabular-nums">
                    <CalendarDays className="h-3.5 w-3.5 text-muted" />
                    {formatDate(veranstaltung.datum)}
                  </span>
                  {veranstaltung.ort ? (
                    <span className="flex items-center gap-1.5">
                      <MapPin className="h-3.5 w-3.5 text-muted" />
                      {veranstaltung.ort}
                    </span>
                  ) : null}
                </div>

                {warnung || budget.status === "WARNUNG" || budget.status === "UEBERSCHRITTEN" ? (
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    {warnung ? (
                      <Badge tone={cutoffStatusTone(cutoff.status)}>
                        <AlertTriangle className="h-3 w-3" />
                        {cutoffStatusLabel(cutoff.status)}
                      </Badge>
                    ) : null}
                    {budget.status === "UEBERSCHRITTEN" ? (
                      <Badge tone="danger">
                        <AlertTriangle className="h-3 w-3" />
                        Budget überschritten
                      </Badge>
                    ) : budget.status === "WARNUNG" ? (
                      <Badge tone="warning">
                        <AlertTriangle className="h-3 w-3" />
                        Budget fast ausgeschöpft
                      </Badge>
                    ) : null}
                  </div>
                ) : null}

                <div className="mt-auto grid grid-cols-3 gap-3 border-t border-line pt-4">
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Budget</p>
                    <p className="mt-0.5 text-sm font-medium tabular-nums text-ink">{formatCents(veranstaltung.budgetCent)}</p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Buchungen</p>
                    <p className="mt-0.5 text-sm font-medium tabular-nums text-ink">
                      {veranstaltung.buchungen.length}
                      {offeneBuchungen > 0 ? <span className="text-muted"> · {offeneBuchungen} offen</span> : null}
                    </p>
                  </div>
                  <div>
                    <p className="text-[10px] font-semibold uppercase tracking-wide text-muted">Aufgaben</p>
                    <p className="mt-0.5 text-sm font-medium tabular-nums text-ink">
                      {aufgabenGesamt === 0 ? "—" : `${aufgabenErledigt}/${aufgabenGesamt}`}
                    </p>
                  </div>
                </div>

                {aufgabenGesamt > 0 ? (
                  <div className="mt-3">
                    <ProgressBar value={aufgabenProzent} tone={aufgabenProzent === 100 ? "ok" : "brand"} />
                    <p className={cn("mt-1 text-[11px] text-muted")}>
                      Aufgabenfortschritt: {aufgabenProzent} % (nur erfasste Aufgaben)
                    </p>
                  </div>
                ) : null}
              </Card>
            );
          })}
        </div>
      )}

      <div className="mt-8">
        <VorlageUebersicht
          vorlagen={vorlagen.map((vorlage) => ({
            id: vorlage.id,
            name: vorlage.name,
            art: vorlage.art,
            kundeName: vorlage.kunde?.name ?? null,
            typischeTeilnehmerzahl: vorlage.typischeTeilnehmerzahl,
            budgetRichtwertCent: vorlage.budgetRichtwertCent,
            dienstleister: vorlage.dienstleister,
            aufgaben: vorlage.aufgaben,
            termine: vorlage.termine,
          }))}
        />
      </div>
    </div>
  );
}

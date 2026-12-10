import Link from "next/link";
import { ArrowRight, CalendarDays, Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Badge, Card, CardHeader, EmptyState, PageHeader, StatCard } from "@/components/ui";
import { VERANSTALTUNGSSTATUS, optionLabel, optionTone } from "@/lib/options";
import { formatCents } from "@/lib/money";
import { formatDate, germanToday } from "@/lib/format";
import { ladeVendorCutoffUebersichten } from "@/lib/cutoff";
import { VendorCutoffBadge } from "@/components/vendor-cutoff-overview";
import { berechneDashboardKennzahlen, waehleNaechsteVeranstaltungen } from "@/lib/dashboard";

export const dynamic = "force-dynamic";

function anzahlText(anzahl: number, einzahl: string, mehrzahl: string): string {
  return `${anzahl} ${anzahl === 1 ? einzahl : mehrzahl}`;
}

export default async function UebersichtPage() {
  const heute = germanToday();

  // Eine Abfrage fuer alle Kennzahlen und die naechsten Veranstaltungen (keine doppelte Berechnung).
  const [kundenAnzahl, veranstaltungen] = await Promise.all([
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
      },
      orderBy: { datum: "asc" },
    }),
  ]);

  const kennzahlen = berechneDashboardKennzahlen({ kundenAnzahl, veranstaltungen });
  const kommende = waehleNaechsteVeranstaltungen(veranstaltungen, heute);
  const cutoffs = await ladeVendorCutoffUebersichten(kommende.map((veranstaltung) => veranstaltung.id));

  return (
    <div>
      <PageHeader
        eyebrow="Übersicht"
        title="Willkommen zurück, Sabine"
        description="Alles Wichtige zu Ihren Veranstaltungen und Kunden auf einen Blick."
        actions={
          <Link href="/veranstaltungen/neu" className="btn btn-primary">
            <Plus className="h-4 w-4" />
            Neue Veranstaltung
          </Link>
        }
      />

      <div className="mb-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard
          testId="kennzahl-kunden"
          label="Kunden"
          value={kennzahlen.kundenAnzahl}
          hint="im Verzeichnis"
        />
        <StatCard
          testId="kennzahl-aktiv"
          label="Aktive Veranstaltungen"
          value={kennzahlen.aktiveVeranstaltungen}
          hint="geplant oder bestätigt"
        />
        <StatCard
          testId="kennzahl-gesichert"
          label="Gesichertes Auftragsvolumen"
          value={formatCents(kennzahlen.gesichertesAuftragsvolumenCent)}
          hint={anzahlText(kennzahlen.gesicherteVeranstaltungen, "bestätigte Veranstaltung", "bestätigte Veranstaltungen")}
        />
        <StatCard
          testId="kennzahl-potenzial"
          label="Unverbindliches Potenzial"
          value={formatCents(kennzahlen.unverbindlichesPotenzialCent)}
          hint={anzahlText(kennzahlen.potenzialVeranstaltungen, "geplante Veranstaltung", "geplante Veranstaltungen")}
        />
      </div>

      <div className="mb-8 flex flex-wrap items-center gap-x-6 gap-y-1 text-sm text-ink-soft">
        <span data-testid="kennzahl-abgeschlossen">
          Abgeschlossen:{" "}
          <span className="tabular-nums text-ink">{kennzahlen.abgeschlosseneVeranstaltungen}</span>
          {" · "}
          <span className="tabular-nums text-ink">{formatCents(kennzahlen.abgeschlossenesAuftragsvolumenCent)}</span>
        </span>
        <span data-testid="kennzahl-abgesagt">
          Abgesagt: <span className="tabular-nums text-ink">{kennzahlen.abgesagteVeranstaltungen}</span>
        </span>
        {kennzahlen.statusKonflikte > 0 ? (
          <span className="text-amber-800">
            {anzahlText(kennzahlen.statusKonflikte, "Veranstaltung", "Veranstaltungen")} mit widersprüchlichen
            Statusangaben – bitte auf der Veranstaltungsseite prüfen.
          </span>
        ) : null}
      </div>

      <Card>
        <CardHeader
          title="Nächste Veranstaltungen"
          description="Die zeitlich nächsten Termine aus Ihrer Planung."
          actions={
            <Link href="/veranstaltungen" className="btn btn-ghost">
              Alle ansehen
              <ArrowRight className="h-4 w-4" />
            </Link>
          }
        />

        {kommende.length === 0 ? (
          <div className="p-5">
            <EmptyState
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
            {kommende.map((veranstaltung) => (
              <li key={veranstaltung.id}>
                <Link
                  href={`/veranstaltungen/${veranstaltung.id}`}
                  className="flex items-center justify-between gap-4 px-5 py-4 transition hover:bg-surface-muted/60"
                >
                  <div className="flex min-w-0 items-center gap-4">
                    <span className="flex h-11 w-11 shrink-0 flex-col items-center justify-center rounded-xl bg-accent-soft text-accent-strong">
                      <CalendarDays className="h-5 w-5" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate font-medium text-ink">{veranstaltung.bezeichnung}</p>
                      <p className="truncate text-sm text-ink-soft">
                        {veranstaltung.kunde.name}
                        {veranstaltung.ort ? ` · ${veranstaltung.ort}` : ""}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1.5 sm:flex-row sm:items-center sm:gap-4">
                    <span className="text-sm tabular-nums text-ink-soft">{formatDate(veranstaltung.datum)}</span>
                    <div className="flex items-center gap-2">
                      {cutoffs.get(veranstaltung.id) ? (
                        <VendorCutoffBadge uebersicht={cutoffs.get(veranstaltung.id)!} />
                      ) : null}
                      <Badge tone={optionTone(VERANSTALTUNGSSTATUS, veranstaltung.veranstaltungsstatus)}>
                        {optionLabel(VERANSTALTUNGSSTATUS, veranstaltung.veranstaltungsstatus)}
                      </Badge>
                    </div>
                  </div>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}

import Link from "next/link";
import { ArrowRight, CalendarDays, Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Badge, Card, CardHeader, EmptyState, PageHeader, StatCard } from "@/components/ui";
import { VERANSTALTUNGSSTATUS, optionLabel, optionTone } from "@/lib/options";
import { formatCents } from "@/lib/money";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function UebersichtPage() {
  const heute = new Date();
  heute.setHours(0, 0, 0, 0);

  const [kommende, kundenAnzahl, veranstaltungenAnzahl, budgetAggregat] = await Promise.all([
    prisma.veranstaltung.findMany({
      where: { datum: { gte: heute } },
      orderBy: { datum: "asc" },
      take: 5,
      include: { kunde: true },
    }),
    prisma.kunde.count(),
    prisma.veranstaltung.count(),
    prisma.veranstaltung.aggregate({ _sum: { budgetCent: true } }),
  ]);

  const budgetSumme = budgetAggregat._sum.budgetCent ?? 0;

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

      <div className="mb-8 grid gap-4 sm:grid-cols-3">
        <StatCard label="Veranstaltungen" value={veranstaltungenAnzahl} hint="gesamt erfasst" />
        <StatCard label="Kunden" value={kundenAnzahl} hint="im Verzeichnis" />
        <StatCard label="Geplantes Budget" value={formatCents(budgetSumme)} hint="Summe aller Veranstaltungen" />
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
                  <div className="flex shrink-0 items-center gap-4">
                    <span className="text-sm tabular-nums text-ink-soft">{formatDate(veranstaltung.datum)}</span>
                    <Badge tone={optionTone(VERANSTALTUNGSSTATUS, veranstaltung.veranstaltungsstatus)}>
                      {optionLabel(VERANSTALTUNGSSTATUS, veranstaltung.veranstaltungsstatus)}
                    </Badge>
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

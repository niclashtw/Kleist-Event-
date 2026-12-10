import Link from "next/link";
import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";
import { VERANSTALTUNGSSTATUS, optionLabel, optionTone } from "@/lib/options";
import { formatCents } from "@/lib/money";
import { formatDate } from "@/lib/format";
import { ladeVendorCutoffUebersichten } from "@/lib/cutoff";
import { VendorCutoffBadge } from "@/components/vendor-cutoff-overview";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Veranstaltungen" };

export default async function VeranstaltungenPage() {
  const veranstaltungen = await prisma.veranstaltung.findMany({
    orderBy: [{ datum: "asc" }, { erstelltAm: "desc" }],
    include: { kunde: true },
  });
  const cutoffs = await ladeVendorCutoffUebersichten(veranstaltungen.map((veranstaltung) => veranstaltung.id));

  return (
    <div>
      <PageHeader
        eyebrow="Planung"
        title="Veranstaltungen"
        description="Alle Veranstaltungen mit Kunde, Termin, Ort und Status."
        actions={
          <Link href="/veranstaltungen/neu" className="btn btn-primary">
            <Plus className="h-4 w-4" />
            Neue Veranstaltung
          </Link>
        }
      />

      {veranstaltungen.length === 0 ? (
        <EmptyState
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
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-muted">
                  <th className="px-5 py-3 font-medium">Veranstaltung</th>
                  <th className="px-5 py-3 font-medium">Kunde</th>
                  <th className="px-5 py-3 font-medium">Datum</th>
                  <th className="px-5 py-3 font-medium">Buchungsfrist</th>
                  <th className="px-5 py-3 font-medium">Ort</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 text-right font-medium">Budget</th>
                </tr>
              </thead>
              <tbody>
                {veranstaltungen.map((veranstaltung) => (
                  <tr key={veranstaltung.id} className="border-b border-line/70 transition last:border-0 hover:bg-surface-muted/50">
                    <td className="px-5 py-3.5">
                      <Link href={`/veranstaltungen/${veranstaltung.id}`} className="font-medium text-ink hover:text-accent-strong">
                        {veranstaltung.bezeichnung}
                      </Link>
                      {veranstaltung.art ? <p className="text-xs text-muted">{veranstaltung.art}</p> : null}
                    </td>
                    <td className="px-5 py-3.5 text-ink-soft">{veranstaltung.kunde.name}</td>
                    <td className="px-5 py-3.5 tabular-nums text-ink-soft">{formatDate(veranstaltung.datum)}</td>
                    <td className="px-5 py-3.5">
                      {cutoffs.get(veranstaltung.id) ? (
                        <VendorCutoffBadge uebersicht={cutoffs.get(veranstaltung.id)!} />
                      ) : (
                        "—"
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-ink-soft">{veranstaltung.ort ?? "—"}</td>
                    <td className="px-5 py-3.5">
                      <Badge tone={optionTone(VERANSTALTUNGSSTATUS, veranstaltung.veranstaltungsstatus)}>
                        {optionLabel(VERANSTALTUNGSSTATUS, veranstaltung.veranstaltungsstatus)}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-right tabular-nums text-ink">{formatCents(veranstaltung.budgetCent)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}
    </div>
  );
}

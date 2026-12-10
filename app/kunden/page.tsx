import Link from "next/link";
import type { Metadata } from "next";
import { Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Badge, Card, EmptyState, PageHeader } from "@/components/ui";
import { KUNDENTYPEN, optionLabel } from "@/lib/options";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Kunden" };

export default async function KundenPage() {
  const kunden = await prisma.kunde.findMany({
    orderBy: { name: "asc" },
    include: { _count: { select: { veranstaltungen: true } } },
  });

  return (
    <div>
      <PageHeader
        eyebrow="Verzeichnis"
        title="Kunden"
        description="Auftraggeber mit Ansprechpartnern und ihren Veranstaltungen."
        actions={
          <Link href="/kunden/neu" className="btn btn-primary">
            <Plus className="h-4 w-4" />
            Neuer Kunde
          </Link>
        }
      />

      {kunden.length === 0 ? (
        <EmptyState
          title="Noch keine Kunden"
          description="Legen Sie Ihren ersten Kunden an, um Veranstaltungen zuordnen zu können."
          action={
            <Link href="/kunden/neu" className="btn btn-primary">
              <Plus className="h-4 w-4" />
              Kunde anlegen
            </Link>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-muted">
                  <th className="px-5 py-3 font-medium">Name / Firma</th>
                  <th className="px-5 py-3 font-medium">Typ</th>
                  <th className="px-5 py-3 font-medium">Kontakt</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 text-right font-medium">Veranstaltungen</th>
                </tr>
              </thead>
              <tbody>
                {kunden.map((kunde) => (
                  <tr key={kunde.id} className="border-b border-line/70 transition last:border-0 hover:bg-surface-muted/50">
                    <td className="px-5 py-3.5">
                      <Link href={`/kunden/${kunde.id}`} className="font-medium text-ink hover:text-accent-strong">
                        {kunde.name}
                      </Link>
                      {kunde.ansprechpartner ? <p className="text-xs text-muted">{kunde.ansprechpartner}</p> : null}
                    </td>
                    <td className="px-5 py-3.5 text-ink-soft">{optionLabel(KUNDENTYPEN, kunde.kundentyp)}</td>
                    <td className="px-5 py-3.5 text-ink-soft">
                      <span className="block">{kunde.email ?? "—"}</span>
                      <span className="block text-xs text-muted">{kunde.telefon ?? ""}</span>
                    </td>
                    <td className="px-5 py-3.5">
                      {kunde.stammkunde ? <Badge tone="accent">Stammkunde</Badge> : <span className="text-muted">—</span>}
                    </td>
                    <td className="px-5 py-3.5 text-right tabular-nums text-ink">{kunde._count.veranstaltungen}</td>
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

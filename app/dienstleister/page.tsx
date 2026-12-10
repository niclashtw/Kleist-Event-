import Link from "next/link";
import type { Metadata } from "next";
import { Plus, Search } from "lucide-react";
import { Badge, Card, EmptyState, PageHeader, Zuverlaessigkeit } from "@/components/ui";
import { findDienstleister } from "@/lib/dienstleister";
import { ladeGewerke } from "@/lib/gewerke";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Dienstleister" };

export default async function DienstleisterPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; gewerk?: string }>;
}) {
  const { q, gewerk } = await searchParams;
  const suche = (q ?? "").trim();

  const [dienstleister, gewerke] = await Promise.all([
    findDienstleister({ suche, gewerkId: gewerk }),
    ladeGewerke(),
  ]);

  const gefiltert = Boolean(suche || gewerk);

  return (
    <div>
      <PageHeader
        eyebrow="Verzeichnis"
        title="Dienstleister"
        description="Zentraler Katalog mit Kontaktdaten, Gewerken und Zuverlässigkeit – wiederverwendbar für alle Veranstaltungen."
        actions={
          <Link href="/dienstleister/neu" className="btn btn-primary">
            <Plus className="h-4 w-4" />
            Neuer Dienstleister
          </Link>
        }
      />

      <form method="get" className="mb-6 flex flex-wrap items-end gap-3">
        <div className="flex min-w-[16rem] flex-1 flex-col">
          <label htmlFor="q" className="label">
            Suche
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" />
            <input
              id="q"
              name="q"
              defaultValue={suche}
              placeholder="Name oder Firma"
              className="input pl-9"
              autoComplete="off"
            />
          </div>
        </div>

        <div className="flex min-w-[12rem] flex-col">
          <label htmlFor="gewerk" className="label">
            Gewerk
          </label>
          <select id="gewerk" name="gewerk" defaultValue={gewerk ?? ""} className="select">
            <option value="">Alle Gewerke</option>
            {gewerke.map((eintrag) => (
              <option key={eintrag.id} value={eintrag.id}>
                {eintrag.name}
              </option>
            ))}
          </select>
        </div>

        <button type="submit" className="btn btn-secondary">
          Filtern
        </button>
        {gefiltert ? (
          <Link href="/dienstleister" className="btn btn-ghost">
            Zurücksetzen
          </Link>
        ) : null}
      </form>

      {dienstleister.length === 0 ? (
        gefiltert ? (
          <EmptyState
            title="Keine Treffer"
            description="Für diese Suche gibt es keinen Dienstleister. Passen Sie Suche oder Gewerk an."
            action={
              <Link href="/dienstleister" className="btn btn-secondary">
                Filter zurücksetzen
              </Link>
            }
          />
        ) : (
          <EmptyState
            title="Noch keine Dienstleister"
            description="Legen Sie Ihren ersten Dienstleister an, um ihn später für Veranstaltungen anzufragen."
            action={
              <Link href="/dienstleister/neu" className="btn btn-primary">
                <Plus className="h-4 w-4" />
                Dienstleister anlegen
              </Link>
            }
          />
        )
      ) : (
        <Card className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-muted">
                  <th className="px-5 py-3 font-medium">Firma</th>
                  <th className="px-5 py-3 font-medium">Gewerke</th>
                  <th className="px-5 py-3 font-medium">Ansprechpartner</th>
                  <th className="px-5 py-3 font-medium">Zuverlässigkeit</th>
                  <th className="px-5 py-3 text-right font-medium">Anfragen</th>
                </tr>
              </thead>
              <tbody>
                {dienstleister.map((eintrag) => (
                  <tr
                    key={eintrag.id}
                    className="border-b border-line/70 transition last:border-0 hover:bg-surface-muted/50"
                  >
                    <td className="px-5 py-3.5">
                      <Link href={`/dienstleister/${eintrag.id}`} className="font-medium text-ink hover:text-accent-strong">
                        {eintrag.firma}
                      </Link>
                      {eintrag.email ? <p className="text-xs text-muted">{eintrag.email}</p> : null}
                    </td>
                    <td className="px-5 py-3.5">
                      {eintrag.gewerke.length === 0 ? (
                        <span className="text-muted">—</span>
                      ) : (
                        <span className="flex flex-wrap gap-1">
                          {eintrag.gewerke.map((gewerkEintrag) => (
                            <Badge key={gewerkEintrag.id} tone="accent">
                              {gewerkEintrag.name}
                            </Badge>
                          ))}
                        </span>
                      )}
                    </td>
                    <td className="px-5 py-3.5 text-ink-soft">{eintrag.ansprechpartner ?? "—"}</td>
                    <td className="px-5 py-3.5">
                      <Zuverlaessigkeit wert={eintrag.zuverlaessigkeit} />
                    </td>
                    <td className="px-5 py-3.5 text-right tabular-nums text-ink">{eintrag._count.buchungen}</td>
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

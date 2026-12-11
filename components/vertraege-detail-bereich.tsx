import Link from "next/link";
import { ArrowRight, FileSignature, Plus } from "lucide-react";
import { Badge, Card, EmptyState } from "@/components/ui";
import { ladeVertraegeFuerVeranstaltung, berechneVertragskennzahlen } from "@/lib/vertraege";
import { VERTRAGSSTATUS, optionLabel, optionTone } from "@/lib/options";
import { formatCents } from "@/lib/money";
import { formatDate } from "@/lib/format";

/** Vertragsübersicht einer Veranstaltung (Tab "Verträge"). Server-gerendert. */
export async function VertraegeDetailBereich({ veranstaltungId }: { veranstaltungId: string }) {
  const vertraege = await ladeVertraegeFuerVeranstaltung(veranstaltungId);

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-ink-soft">
          {vertraege.length === 0
            ? "Noch keine Verträge für diese Veranstaltung."
            : `${vertraege.length} Vertrag/Verträge mit dieser Veranstaltung verknüpft.`}
        </p>
        <Link href={`/vertraege/neu`} className="btn btn-secondary">
          <Plus className="h-4 w-4" />
          Vertrag anlegen
        </Link>
      </div>

      {vertraege.length === 0 ? (
        <EmptyState
          icon={FileSignature}
          title="Keine Verträge erfasst"
          description="Ordnen Sie Verträge über die zugehörige Dienstleisterbuchung zu."
        />
      ) : (
        <div className="grid gap-3">
          {vertraege.map((vertrag) => {
            const werte = berechneVertragskennzahlen({
              urspruenglichCent: vertrag.urspruenglichCent,
              bestaetigtCent: vertrag.buchung.bestaetigtCent,
              nachtraege: vertrag.nachtraege,
              dokumente: vertrag.dokumente,
            });
            return (
              <Link
                key={vertrag.id}
                href={`/vertraege/${vertrag.id}`}
                className="card group flex flex-wrap items-center justify-between gap-4 px-5 py-4 transition hover:border-line-strong"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-display text-base font-semibold text-ink">{vertrag.bezeichnung}</span>
                    <Badge tone={optionTone(VERTRAGSSTATUS, vertrag.status)}>{optionLabel(VERTRAGSSTATUS, vertrag.status)}</Badge>
                    {!werte.hatUnterlagen ? <Badge tone="warning">Unterlagen fehlen</Badge> : null}
                  </div>
                  <p className="mt-1 text-sm text-ink-soft">
                    {vertrag.buchung.dienstleister.firma} · {vertrag.buchung.leistung}
                  </p>
                </div>
                <div className="flex items-center gap-5">
                  <div className="text-right">
                    <p className="text-xs text-muted">Aktueller Vertragswert</p>
                    <p className="font-display text-sm font-semibold tabular-nums text-ink">{formatCents(werte.aktuellCent)}</p>
                  </div>
                  <div className="hidden text-right text-xs text-ink-soft sm:block">
                    <p className="tabular-nums">{werte.anzahlDokumente} Dokument(e)</p>
                    <p className="tabular-nums">{werte.anzahlVerbindlicheNachtraege + werte.anzahlUnverbindlicheNachtraege} Nachtrag/Nachträge</p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-muted transition group-hover:text-brand-strong" />
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
}

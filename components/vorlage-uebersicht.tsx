import Link from "next/link";
import { ArrowRight, LayoutTemplate } from "lucide-react";
import { Badge, Card, CardHeader } from "@/components/ui";
import { formatCents } from "@/lib/money";
import { zaehleVorlagenElemente } from "@/lib/vorlagen";

export type VorlageUebersichtEintrag = {
  id: string;
  name: string;
  art: string | null;
  kundeName: string | null;
  typischeTeilnehmerzahl: number | null;
  budgetRichtwertCent: number | null;
  dienstleister: unknown[];
  aufgaben: unknown[];
  termine: unknown[];
};

/** Kompakte Kartenübersicht der gespeicherten Veranstaltungsvorlagen. */
export function VorlageUebersicht({ vorlagen }: { vorlagen: VorlageUebersichtEintrag[] }) {
  return (
    <Card className="overflow-hidden">
      <CardHeader
        title="Veranstaltungsvorlagen"
        description="Wiederverwendbare Planungen für wiederkehrende Veranstaltungen."
        actions={
          <div className="flex items-center gap-2">
            <Link href="/veranstaltungen/aus-vorlage" className="btn btn-secondary px-3 py-1.5 text-xs">
              Aus Vorlage erstellen
            </Link>
            <Link href="/veranstaltungen/vorlagen/neu" className="btn btn-primary px-3 py-1.5 text-xs">
              Neue Vorlage
            </Link>
          </div>
        }
      />
      {vorlagen.length === 0 ? (
        <div className="flex items-start gap-3 p-5 text-sm text-ink-soft">
          <LayoutTemplate className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
          <p>
            Noch keine Vorlagen. Speichern Sie eine bestehende Veranstaltung als Vorlage oder legen Sie eine leere
            Vorlage an.
          </p>
        </div>
      ) : (
        <ul className="divide-y divide-line">
          {vorlagen.map((vorlage) => {
            const elemente = zaehleVorlagenElemente(vorlage);
            return (
              <li key={vorlage.id}>
                <Link
                  href={`/veranstaltungen/vorlagen/${vorlage.id}`}
                  className="flex flex-wrap items-center justify-between gap-3 px-5 py-4 transition hover:bg-surface-muted/60"
                >
                  <div className="min-w-0">
                    <p className="font-display font-semibold tracking-tight text-ink">{vorlage.name}</p>
                    <p className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-muted">
                      <Badge tone={vorlage.kundeName ? "accent" : "neutral"}>
                        {vorlage.kundeName ?? "Allgemein"}
                      </Badge>
                      {vorlage.art ? <span>{vorlage.art}</span> : null}
                    </p>
                  </div>
                  <div className="flex items-center gap-5 text-xs text-ink-soft">
                    <span className="tabular-nums">
                      {vorlage.typischeTeilnehmerzahl != null ? `${vorlage.typischeTeilnehmerzahl} Pers.` : "—"}
                    </span>
                    <span className="tabular-nums">{formatCents(vorlage.budgetRichtwertCent)}</span>
                    <span className="tabular-nums">
                      {elemente.dienstleister} DL · {elemente.aufgaben} Aufg. · {elemente.termine} Term.
                    </span>
                    <ArrowRight className="h-4 w-4 text-muted" />
                  </div>
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}

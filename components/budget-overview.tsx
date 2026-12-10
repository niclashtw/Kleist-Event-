import { AlertTriangle, CheckCircle2, Gauge, ShieldCheck, TrendingUp } from "lucide-react";
import { Badge, Card, CardHeader, DetailItem } from "@/components/ui";
import { formatCents } from "@/lib/money";
import { formatDateTime } from "@/lib/format";
import { BUDGET_WARNSCHWELLE_PROZENT, zeigtPrognoseUeberschreitung, type BudgetUebersicht } from "@/lib/budget";

export type BudgetFreigabeEintrag = {
  id: string;
  freigegebenCent: number;
  verbindlichVorherCent: number;
  verbindlichNachherCent: number;
  budgetCent: number;
  ueberschreitungCent: number;
  begruendung: string | null;
  zeitpunkt: Date;
  leistung: string;
  dienstleister: string;
};

function prozentText(wert: number | null): string {
  return wert === null ? "—" : `${Math.round(wert)} %`;
}

const BALKEN_FARBE: Record<BudgetUebersicht["status"], string> = {
  KEIN_BUDGET: "bg-line",
  GRUEN: "bg-emerald-500",
  WARNUNG: "bg-amber-500",
  UEBERSCHRITTEN: "bg-red-500",
};

export function BudgetOverview({
  uebersicht,
  freigaben,
}: {
  uebersicht: BudgetUebersicht;
  freigaben: BudgetFreigabeEintrag[];
}) {
  const { status } = uebersicht;
  const balkenBreite =
    uebersicht.auslastungProzent === null ? 0 : Math.min(100, Math.max(0, uebersicht.auslastungProzent));

  return (
    <Card className="mt-6 overflow-hidden">
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            <Gauge className="h-4 w-4 text-muted" />
            Budgetüberwachung
          </span>
        }
        description="Maßgeblich sind die verbindlich bestätigten Dienstleisterkosten."
      />

      <div className="p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-wide text-muted">Budgetauslastung (verbindlich)</p>
            <p className="mt-1 font-display text-3xl font-semibold tabular-nums text-ink">
              {prozentText(uebersicht.auslastungProzent)}
            </p>
          </div>
          <div className="text-right">
            <p className="text-xs font-medium uppercase tracking-wide text-muted">Verbleibendes Budget</p>
            <p
              className={
                uebersicht.verbleibendCent !== null && uebersicht.verbleibendCent < 0
                  ? "mt-1 font-display text-2xl font-semibold tabular-nums text-red-600"
                  : "mt-1 font-display text-2xl font-semibold tabular-nums text-ink"
              }
            >
              {formatCents(uebersicht.verbleibendCent)}
            </p>
          </div>
        </div>

        <div className="relative mt-4 h-2.5 w-full overflow-hidden rounded-full bg-line">
          <div className={`h-full rounded-full ${BALKEN_FARBE[status]}`} style={{ width: `${balkenBreite}%` }} />
          <span
            aria-hidden
            className="absolute inset-y-0 w-px bg-ink/30"
            style={{ left: `${BUDGET_WARNSCHWELLE_PROZENT}%` }}
          />
        </div>
        <div className="relative mt-1 h-4 text-xs text-muted">
          <span className="absolute left-0">0 %</span>
          <span
            className="absolute -translate-x-1/2 whitespace-nowrap tabular-nums"
            style={{ left: `${BUDGET_WARNSCHWELLE_PROZENT}%` }}
            title="Warnschwelle"
          >
            {BUDGET_WARNSCHWELLE_PROZENT} %
          </span>
          <span className="absolute right-0">100 %</span>
        </div>

        {status === "WARNUNG" ? (
          <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              <span className="font-semibold">Budget fast ausgeschöpft.</span> Die verbindlich bestätigten Kosten
              erreichen {prozentText(uebersicht.auslastungProzent)} des Budgets. Es verbleiben{" "}
              {formatCents(uebersicht.verbleibendCent)}.
            </p>
          </div>
        ) : null}

        {status === "UEBERSCHRITTEN" ? (
          <div className="mt-4 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              <span className="font-semibold">Budget überschritten um {formatCents(uebersicht.ueberschreitungCent)}.</span>{" "}
              Jede weitere verbindliche Buchung, die die verbindlichen Kosten über das Budget hebt, benötigt eine
              ausdrückliche Freigabe.
            </p>
          </div>
        ) : null}

        {status === "KEIN_BUDGET" ? (
          <div className="mt-4 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>Für diese Veranstaltung ist kein gültiges Budget hinterlegt. Ohne Budget sind keine verbindlichen Buchungen möglich.</p>
          </div>
        ) : null}
      </div>

      <dl className="grid gap-5 border-t border-line p-5 sm:grid-cols-2 lg:grid-cols-4">
        <DetailItem label="Auftragswert (Budget)">
          <span className="tabular-nums">{formatCents(uebersicht.budgetCent)}</span>
        </DetailItem>
        <DetailItem label="Verbindlich bestätigte Dienstleisterkosten">
          <span className="tabular-nums text-ink">{formatCents(uebersicht.verbindlichCent)}</span>
        </DetailItem>
        <DetailItem label="Geplante Kosten (offene Anfragen)">
          <span className="inline-flex items-center gap-2">
            <span className="tabular-nums">{formatCents(uebersicht.geplantCent)}</span>
            <Badge tone="accent">Prognose</Badge>
          </span>
        </DetailItem>
        <DetailItem label="Voraussichtliche Dienstleisterkosten">
          <span className="inline-flex items-center gap-2">
            <span className="tabular-nums">{formatCents(uebersicht.prognoseCent)}</span>
            <Badge tone="accent">Prognose</Badge>
          </span>
        </DetailItem>
      </dl>

      <div className="flex flex-wrap items-center gap-x-6 gap-y-2 border-t border-line px-5 py-3 text-sm">
        <span className="flex items-center gap-2 text-ink-soft">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          Davon bereits bezahlt (manuell erfasster Zahlungsstatus):{" "}
          <span className="tabular-nums text-ink">{formatCents(uebersicht.bezahltCent)}</span>
        </span>
        {zeigtPrognoseUeberschreitung(uebersicht) ? (
          <span className="flex items-center gap-2 text-amber-800">
            <TrendingUp className="h-4 w-4" />
            Prognostizierte Überschreitung (informativ):{" "}
            <span className="tabular-nums">{formatCents(uebersicht.prognoseUeberschreitungCent)}</span>
          </span>
        ) : null}
      </div>

      {freigaben.length > 0 ? (
        <div className="border-t border-line">
          <div className="flex items-center gap-2 px-5 py-3">
            <ShieldCheck className="h-4 w-4 text-muted" />
            <p className="text-sm font-semibold text-ink">Freigaben von Budgetüberschreitungen</p>
          </div>
          <ul className="divide-y divide-line border-t border-line">
            {freigaben.map((freigabe) => (
              <li key={freigabe.id} className="flex flex-wrap items-start justify-between gap-3 px-5 py-3.5">
                <div className="text-sm">
                  <p className="font-medium text-ink">
                    {freigabe.dienstleister} · {freigabe.leistung}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
                    Freigegeben: <span className="tabular-nums">{formatCents(freigabe.freigegebenCent)}</span> ·
                    Verbindlich danach: <span className="tabular-nums">{formatCents(freigabe.verbindlichNachherCent)}</span>{" "}
                    · Überschreitung:{" "}
                    <span className="tabular-nums">{formatCents(freigabe.ueberschreitungCent)}</span>
                  </p>
                  {freigabe.begruendung ? (
                    <p className="mt-1 text-xs text-ink-soft">Begründung: {freigabe.begruendung}</p>
                  ) : null}
                </div>
                <span className="text-xs tabular-nums text-muted">{formatDateTime(freigabe.zeitpunkt)}</span>
              </li>
            ))}
          </ul>
        </div>
      ) : null}
    </Card>
  );
}

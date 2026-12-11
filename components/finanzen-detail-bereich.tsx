import Link from "next/link";
import { AlertTriangle, ArrowRight, Receipt } from "lucide-react";
import { Badge, Card, CardHeader, DetailItem, StatCard } from "@/components/ui";
import { formatCents } from "@/lib/money";
import { formatDate } from "@/lib/format";
import { RECHNUNGSART, RECHNUNGSRICHTUNG, RECHNUNGSSTATUS, ZAHLUNGSSTATUS_OPTIONEN, optionLabel, optionTone } from "@/lib/options";
import type { Br05Uebersicht } from "@/lib/br05";
import type { Finanzuebersicht } from "@/lib/finanzen";
import type { RechnungsKennzahlen } from "@/lib/rechnungen";

const BR05_LABEL: Record<string, { label: string; tone: "neutral" | "info" | "warning" | "danger" | "success" }> = {
  KEIN_DATUM: { label: "Kein Veranstaltungsdatum hinterlegt", tone: "neutral" },
  INAKTIV: { label: "Nicht relevant (abgesagt/abgelehnt)", tone: "neutral" },
  LAEUFT: { label: "Frist läuft", tone: "info" },
  FRISTGERECHT: { label: "Restrechnung fristgerecht versendet", tone: "success" },
  FEHLT: { label: "Restrechnung fehlt", tone: "danger" },
  NICHT_VERSENDET: { label: "Restrechnung nicht versendet", tone: "warning" },
  VERSPAETET: { label: "Restrechnung verspätet versendet", tone: "warning" },
};

export type RechnungZeile = {
  id: string;
  richtung: string;
  art: string;
  status: string;
  rechnungsnummer: string | null;
  betragCent: number;
  rechnungsdatum: Date | string | null;
  buchung: { id: string; dienstleister: { firma: string } } | null;
  kennzahlen: RechnungsKennzahlen;
};

export function FinanzenDetailBereich({
  veranstaltungId,
  uebersicht,
  br05,
  rechnungen,
}: {
  veranstaltungId: string;
  uebersicht: Finanzuebersicht;
  br05: Br05Uebersicht;
  rechnungen: RechnungZeile[];
}) {
  const br05Info = BR05_LABEL[br05.status];
  const ausgang = rechnungen.filter((r) => r.richtung === "AUSGANG");
  const eingang = rechnungen.filter((r) => r.richtung === "EINGANG");

  return (
    <div className="flex flex-col gap-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Auftragswert"
          value={formatCents(uebersicht.auftragswertCent)}
          tone="rose"
          testId="finanz-auftragswert"
        />
        <StatCard
          label="Erhaltene Kundenzahlungen"
          value={formatCents(uebersicht.erhalteneKundenzahlungenCent)}
          tone="salbei"
          testId="finanz-erhaltene"
        />
        <StatCard
          label="Offene Kundenrechnungen"
          value={formatCents(uebersicht.offeneKundenrechnungenCent)}
          tone="gelb"
          testId="finanz-offene-kunden"
        />
        <StatCard
          label="Offene Dienstleisterrechnungen"
          value={formatCents(uebersicht.offeneDienstleisterrechnungenCent)}
          tone="apricot"
          testId="finanz-offene-dienstleister"
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Finanzübersicht" description="Tatsächlich erfasste Zahlungen und offene Beträge" />
          <dl className="grid grid-cols-2 gap-5 px-5 py-5 sm:grid-cols-3">
            <DetailItem label="Kundenauftragswert">
              <span className="tabular-nums">{formatCents(uebersicht.auftragswertCent)}</span>
            </DetailItem>
            <DetailItem label="Gestellte Kundenrechnungen">
              <span className="tabular-nums">{formatCents(uebersicht.gestellteKundenrechnungenCent)}</span>
            </DetailItem>
            <DetailItem label="Erhaltene Kundenzahlungen">
              <span className="tabular-nums">{formatCents(uebersicht.erhalteneKundenzahlungenCent)}</span>
            </DetailItem>
            <DetailItem label="Nicht zugeordnete Zahlungen">
              <span className="tabular-nums">{formatCents(uebersicht.nichtZugeordneteKundenzahlungenCent)}</span>
            </DetailItem>
            <DetailItem label="Offene Kundenrechnungen">
              <span className="tabular-nums">{formatCents(uebersicht.offeneKundenrechnungenCent)}</span>
            </DetailItem>
            <DetailItem label="Verbindliche Dienstleisterkosten">
              <span className="tabular-nums">{formatCents(uebersicht.verbindlicheDienstleisterkostenCent)}</span>
            </DetailItem>
            <DetailItem label="Eingegangene Dienstleisterrechnungen">
              <span className="tabular-nums">{formatCents(uebersicht.eingegangeneDienstleisterrechnungenCent)}</span>
            </DetailItem>
            <DetailItem label="Dokumentierte Dienstleisterzahlungen">
              <span className="tabular-nums">{formatCents(uebersicht.dokumentierteDienstleisterzahlungenCent)}</span>
            </DetailItem>
            <DetailItem label="Historische manuelle Zahlungsstände">
              <span className="tabular-nums">{formatCents(uebersicht.historischeManuelleZahlungsstaendeCent)}</span>
            </DetailItem>
            <DetailItem label="Offene Dienstleisterrechnungen">
              <span className="tabular-nums">{formatCents(uebersicht.offeneDienstleisterrechnungenCent)}</span>
            </DetailItem>
            <DetailItem label="Noch nicht abgerechnete Kosten">
              <span className="tabular-nums">{formatCents(uebersicht.nochNichtAbgerechneteKostenCent)}</span>
            </DetailItem>
            <DetailItem label="Kalkulatorische Marge">
              <span className="tabular-nums">{formatCents(uebersicht.kalkulatorischeMargeCent)}</span>
            </DetailItem>
          </dl>
          <p className="border-t border-line px-5 py-3 text-xs leading-relaxed text-muted">
            Kalkulatorische Marge = Auftragswert minus verbindliche Dienstleisterkosten (kein Gewinn). Dokumentierter
            Zahlungsüberschuss: {formatCents(uebersicht.dokumentierterZahlungsueberschussCent)}. Historische manuelle
            Zahlungsstände sind keine nachgewiesenen Bankzahlungen.
          </p>
        </Card>

        <Card>
          <CardHeader title="Restrechnungsfrist (BR05)" />
          <div className="flex flex-col gap-3 p-5 text-sm">
            <Badge tone={br05Info.tone}>{br05Info.label}</Badge>
            {br05.stichtag ? (
              <p className="text-ink-soft">
                Stichtag: <span className="tabular-nums">{formatDate(br05.stichtag)}</span>
                {br05.versandAm ? (
                  <>
                    {" "}
                    · Versand: <span className="tabular-nums">{formatDate(br05.versandAm)}</span>
                  </>
                ) : null}
              </p>
            ) : null}
            <p className="text-xs leading-relaxed text-muted">
              BR05 betrifft den Versand der Restrechnung (70 % des Auftragswerts), nicht die Bezahlung.
            </p>
          </div>
        </Card>
      </div>

      <Card>
        <CardHeader
          title="Rechnungen dieser Veranstaltung"
          actions={
            <Link href={`/rechnungen/neu?veranstaltungId=${veranstaltungId}`} className="btn btn-secondary px-3 py-1.5 text-xs">
              Rechnung anlegen
            </Link>
          }
        />
        <div className="p-5">
          {rechnungen.length === 0 ? (
            <p className="rounded-xl border border-dashed border-line bg-surface-inset px-4 py-3 text-sm text-muted">
              Noch keine Rechnungen erfasst.
            </p>
          ) : (
            <div className="grid gap-4">
              {[
                { titel: "Ausgangsrechnungen (an Kunden)", liste: ausgang },
                { titel: "Eingangsrechnungen (von Dienstleistern)", liste: eingang },
              ].map((gruppe) => (
                <div key={gruppe.titel}>
                  <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-muted">{gruppe.titel}</p>
                  {gruppe.liste.length === 0 ? (
                    <p className="text-sm text-muted">Keine.</p>
                  ) : (
                    <ul className="divide-y divide-line overflow-hidden rounded-xl border border-line">
                      {gruppe.liste.map((rechnung) => (
                        <li key={rechnung.id}>
                          <Link
                            href={`/rechnungen/${rechnung.id}`}
                            className="flex flex-wrap items-center justify-between gap-3 bg-surface px-4 py-3 transition hover:bg-surface-muted"
                          >
                            <div className="flex min-w-0 items-center gap-2">
                              <Receipt className="h-4 w-4 shrink-0 text-brand-strong" />
                              <div className="min-w-0">
                                <p className="text-sm font-medium text-ink">
                                  {rechnung.rechnungsnummer || optionLabel(RECHNUNGSART, rechnung.art)}
                                </p>
                                <p className="text-xs text-muted">
                                  {optionLabel(RECHNUNGSART, rechnung.art)}
                                  {rechnung.buchung ? ` · ${rechnung.buchung.dienstleister.firma}` : ""}
                                  {rechnung.rechnungsdatum ? ` · ${formatDate(rechnung.rechnungsdatum)}` : ""}
                                </p>
                              </div>
                            </div>
                            <div className="flex items-center gap-3">
                              <Badge tone={rechnung.status === "ENTWURF" ? "neutral" : "success"}>
                                {optionLabel(RECHNUNGSSTATUS, rechnung.status)}
                              </Badge>
                              <Badge tone={optionTone(ZAHLUNGSSTATUS_OPTIONEN, rechnung.kennzahlen.status)}>
                                {optionLabel(ZAHLUNGSSTATUS_OPTIONEN, rechnung.kennzahlen.status)}
                              </Badge>
                              <span className="text-sm font-semibold tabular-nums text-ink">
                                {formatCents(rechnung.kennzahlen.betragCent)}
                              </span>
                              <ArrowRight className="h-4 w-4 text-muted" />
                            </div>
                          </Link>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>

      <div className="flex items-start gap-3 rounded-2xl border border-line bg-surface-muted px-4 py-3 text-xs text-ink-soft">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
        <p>
          Rechnungsbeträge erzeugen keine zusätzlichen verbindlichen Buchungskosten. Abweichungen zwischen Vertragswert
          und Rechnung sind sichtbar, ändern den Vertrag aber nicht automatisch – dafür gilt die Nachtragslogik.
        </p>
      </div>
    </div>
  );
}

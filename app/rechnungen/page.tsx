import Link from "next/link";
import { ArrowRight, Plus, Receipt } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Badge, Card, EmptyState, PageHeader, StatCard } from "@/components/ui";
import { formatCents } from "@/lib/money";
import { formatDate, istZukunftsDatum } from "@/lib/format";
import { RECHNUNGSART, RECHNUNGSRICHTUNG, RECHNUNGSSTATUS, ZAHLUNGSSTATUS_OPTIONEN, optionLabel, optionTone } from "@/lib/options";
import { berechneRechnungsKennzahlen, ladeRechnungen } from "@/lib/rechnungen";

export const dynamic = "force-dynamic";

export default async function RechnungenPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; richtung?: string; status?: string; zahlung?: string; veranstaltung?: string }>;
}) {
  const { q = "", richtung = "", status = "", zahlung = "", veranstaltung = "" } = await searchParams;
  const suche = q.trim().toLowerCase();

  const [rechnungen, veranstaltungen, offeneAnzahlungen] = await Promise.all([
    ladeRechnungen(),
    prisma.veranstaltung.findMany({ orderBy: { bezeichnung: "asc" }, select: { id: true, bezeichnung: true } }),
    prisma.anzahlung.findMany({ where: { rechnungId: null }, select: { betragCent: true, eingangAm: true } }),
  ]);

  const mitKennzahlen = rechnungen.map((rechnung) => ({
    rechnung,
    kennzahlen: berechneRechnungsKennzahlen(rechnung),
  }));

  const gefiltert = mitKennzahlen.filter(({ rechnung, kennzahlen }) => {
    if (richtung && rechnung.richtung !== richtung) return false;
    if (status && rechnung.status !== status) return false;
    if (zahlung && kennzahlen.status !== zahlung) return false;
    if (veranstaltung && rechnung.veranstaltung.id !== veranstaltung) return false;
    if (suche) {
      const heu = [
        rechnung.rechnungsnummer ?? "",
        rechnung.beschreibung ?? "",
        rechnung.veranstaltung.bezeichnung,
        rechnung.buchung?.dienstleister.firma ?? "",
      ]
        .join(" ")
        .toLowerCase();
      if (!heu.includes(suche)) return false;
    }
    return true;
  });

  const fest = mitKennzahlen.filter(({ rechnung }) => rechnung.status === "FESTGESCHRIEBEN");
  const offeneKundenforderungenCent = fest
    .filter(({ rechnung }) => rechnung.richtung === "AUSGANG")
    .reduce((summe, { kennzahlen }) => summe + kennzahlen.offenCent, 0);
  const offeneDienstleisterrechnungenCent = fest
    .filter(({ rechnung }) => rechnung.richtung === "EINGANG")
    .reduce((summe, { kennzahlen }) => summe + kennzahlen.offenCent, 0);
  const erhalteneZahlungenCent =
    fest.filter(({ rechnung }) => rechnung.richtung === "AUSGANG").reduce((summe, { kennzahlen }) => summe + kennzahlen.bezahltCent, 0) +
    offeneAnzahlungen.reduce((summe, a) => (istZukunftsDatum(a.eingangAm) ? summe : summe + a.betragCent), 0);
  const geleisteteZahlungenCent = fest
    .filter(({ rechnung }) => rechnung.richtung === "EINGANG")
    .reduce((summe, { kennzahlen }) => summe + kennzahlen.bezahltCent, 0);

  return (
    <div>
      <PageHeader
        eyebrow="Verwaltung"
        title="Rechnungen"
        description="Kunden- und Dienstleisterrechnungen, Zahlungen und offene Beträge zentral im Blick."
        actions={
          <Link href="/rechnungen/neu" className="btn btn-primary">
            <Plus className="h-4 w-4" />
            Rechnung anlegen
          </Link>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard
          label="Offene Kundenforderungen"
          value={formatCents(offeneKundenforderungenCent)}
          tone="rose"
          testId="kundenforderungen-offen"
          hint="Festgeschriebene Ausgangsrechnungen"
        />
        <StatCard
          label="Offene Dienstleisterrechnungen"
          value={formatCents(offeneDienstleisterrechnungenCent)}
          tone="apricot"
          testId="dienstleister-offen"
        />
        <StatCard
          label="Erhaltene Zahlungen"
          value={formatCents(erhalteneZahlungenCent)}
          tone="salbei"
          testId="erhaltene-zahlungen"
          hint="Gesamter erfasster Zeitraum"
        />
        <StatCard
          label="Geleistete Zahlungen"
          value={formatCents(geleisteteZahlungenCent)}
          tone="hellblau"
          testId="geleistete-zahlungen"
          hint="Gesamter erfasster Zeitraum"
        />
      </div>

      <Card className="mb-6 p-4">
        <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" method="get">
          <div className="lg:col-span-2">
            <label htmlFor="q" className="label">
              Suche
            </label>
            <input id="q" name="q" className="input" placeholder="Nummer, Beschreibung, Veranstaltung, Dienstleister" defaultValue={q} />
          </div>
          <div>
            <label htmlFor="richtung" className="label">
              Richtung
            </label>
            <select id="richtung" name="richtung" className="select" defaultValue={richtung}>
              <option value="">Alle</option>
              {RECHNUNGSRICHTUNG.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="status" className="label">
              Status
            </label>
            <select id="status" name="status" className="select" defaultValue={status}>
              <option value="">Alle</option>
              {RECHNUNGSSTATUS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="zahlung" className="label">
              Zahlungsstatus
            </label>
            <select id="zahlung" name="zahlung" className="select" defaultValue={zahlung}>
              <option value="">Alle</option>
              {ZAHLUNGSSTATUS_OPTIONEN.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-3">
            <label htmlFor="veranstaltung" className="label">
              Veranstaltung
            </label>
            <select id="veranstaltung" name="veranstaltung" className="select" defaultValue={veranstaltung}>
              <option value="">Alle</option>
              {veranstaltungen.map((eintrag) => (
                <option key={eintrag.id} value={eintrag.id}>
                  {eintrag.bezeichnung}
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-end gap-2 sm:col-span-2 lg:col-span-4">
            <button type="submit" className="btn btn-secondary">
              Filter anwenden
            </button>
            <Link href="/rechnungen" className="btn btn-ghost">
              Zurücksetzen
            </Link>
          </div>
        </form>
      </Card>

      {gefiltert.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title={rechnungen.length === 0 ? "Noch keine Rechnungen" : "Keine Treffer"}
          description={
            rechnungen.length === 0
              ? "Legen Sie eine Rechnung an, um Kunden- und Dienstleisterrechnungen zu verwalten."
              : "Passen Sie Suche oder Filter an."
          }
        />
      ) : (
        <div className="grid gap-3">
          {gefiltert.map(({ rechnung, kennzahlen }) => (
            <Link
              key={rechnung.id}
              href={`/rechnungen/${rechnung.id}`}
              className="card group flex flex-wrap items-center justify-between gap-4 px-5 py-4 transition hover:border-line-strong"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-base font-semibold text-ink">
                    {rechnung.rechnungsnummer || optionLabel(RECHNUNGSART, rechnung.art)}
                  </span>
                  <Badge tone={optionTone(RECHNUNGSRICHTUNG, rechnung.richtung)}>{optionLabel(RECHNUNGSART, rechnung.art)}</Badge>
                  <Badge tone={rechnung.status === "ENTWURF" ? "neutral" : "success"}>{optionLabel(RECHNUNGSSTATUS, rechnung.status)}</Badge>
                  <Badge tone={optionTone(ZAHLUNGSSTATUS_OPTIONEN, kennzahlen.status)}>
                    {optionLabel(ZAHLUNGSSTATUS_OPTIONEN, kennzahlen.status)}
                  </Badge>
                  {kennzahlen.ueberfaellig ? <Badge tone="danger">Überfällig</Badge> : null}
                </div>
                <p className="mt-1 text-sm text-ink-soft">
                  {rechnung.veranstaltung.bezeichnung}
                  {rechnung.buchung ? ` · ${rechnung.buchung.dienstleister.firma}` : ""}
                  {rechnung.rechnungsdatum ? ` · ${formatDate(rechnung.rechnungsdatum)}` : ""}
                </p>
              </div>
              <div className="flex items-center gap-6">
                <div className="text-right">
                  <p className="text-xs text-muted">Betrag</p>
                  <p className="font-display text-sm font-semibold tabular-nums text-ink">{formatCents(kennzahlen.betragCent)}</p>
                </div>
                <div className="text-right">
                  <p className="text-xs text-muted">Offen</p>
                  <p className="font-display text-sm font-semibold tabular-nums text-ink">{formatCents(kennzahlen.offenCent)}</p>
                </div>
                <ArrowRight className="h-4 w-4 shrink-0 text-muted transition group-hover:text-brand-strong" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

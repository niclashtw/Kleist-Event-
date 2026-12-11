import Link from "next/link";
import { AlertTriangle, ArrowRight, FileSignature, Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Badge, Card, EmptyState, PageHeader, StatCard } from "@/components/ui";
import { formatCents } from "@/lib/money";
import { formatDate } from "@/lib/format";
import { VERTRAGSSTATUS, optionLabel, optionTone } from "@/lib/options";
import { berechneVertragskennzahlen } from "@/lib/vertraege";

export const dynamic = "force-dynamic";

export default async function VertraegePage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; veranstaltung?: string }>;
}) {
  const { q = "", status = "", veranstaltung = "" } = await searchParams;
  const suche = q.trim().toLowerCase();

  const [vertraege, veranstaltungen] = await Promise.all([
    prisma.vertrag.findMany({
      orderBy: [{ erstelltAm: "desc" }],
      select: {
        id: true,
        bezeichnung: true,
        referenz: true,
        status: true,
        unterzeichnungsdatum: true,
        urspruenglichCent: true,
        buchung: {
          select: {
            bestaetigtCent: true,
            veranstaltung: { select: { id: true, bezeichnung: true, datum: true } },
            dienstleister: { select: { firma: true } },
          },
        },
        dokumente: { select: { id: true } },
        nachtraege: { select: { id: true, aenderungCent: true, status: true } },
      },
    }),
    prisma.veranstaltung.findMany({ orderBy: { bezeichnung: "asc" }, select: { id: true, bezeichnung: true } }),
  ]);

  const kennzahlen = vertraege.map((vertrag) => ({
    vertrag,
    werte: berechneVertragskennzahlen({
      urspruenglichCent: vertrag.urspruenglichCent,
      bestaetigtCent: vertrag.buchung.bestaetigtCent,
      nachtraege: vertrag.nachtraege,
      dokumente: vertrag.dokumente,
    }),
  }));

  const gefiltert = kennzahlen.filter(({ vertrag }) => {
    if (status && vertrag.status !== status) return false;
    if (veranstaltung && vertrag.buchung.veranstaltung.id !== veranstaltung) return false;
    if (suche) {
      const heu = [
        vertrag.bezeichnung,
        vertrag.referenz ?? "",
        vertrag.buchung.dienstleister.firma,
        vertrag.buchung.veranstaltung.bezeichnung,
      ]
        .join(" ")
        .toLowerCase();
      if (!heu.includes(suche)) return false;
    }
    return true;
  });

  const anzahl = vertraege.length;
  const anzahlUnterzeichnet = vertraege.filter((v) => v.status === "UNTERSCHRIEBEN").length;
  const anzahlAusstehend = vertraege.filter((v) => v.status === "UNTERSCHRIFT_AUSSTEHEND").length;
  const anzahlOhneUnterlagen = kennzahlen.filter((k) => !k.werte.hatUnterlagen).length;

  return (
    <div>
      <PageHeader
        eyebrow="Verwaltung"
        title="Verträge"
        description="Dienstleisterverträge, Nachträge und Stornobedingungen zentral im Blick."
        actions={
          <Link href="/vertraege/neu" className="btn btn-primary">
            <Plus className="h-4 w-4" />
            Vertrag anlegen
          </Link>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Verträge gesamt" value={anzahl} tone="rose" icon={FileSignature} testId="vertraege-gesamt" />
        <StatCard label="Unterzeichnet" value={anzahlUnterzeichnet} tone="salbei" testId="vertraege-unterzeichnet" />
        <StatCard label="Unterschrift ausstehend" value={anzahlAusstehend} tone="gelb" testId="vertraege-ausstehend" />
        <StatCard label="Ohne Unterlagen" value={anzahlOhneUnterlagen} tone="hellblau" testId="vertraege-ohne-unterlagen" />
      </div>

      <Card className="mb-6 p-4">
        <form className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4" method="get">
          <div className="lg:col-span-2">
            <label htmlFor="q" className="label">
              Suche
            </label>
            <input id="q" name="q" className="input" placeholder="Bezeichnung, Referenz, Dienstleister, Veranstaltung" defaultValue={q} />
          </div>
          <div>
            <label htmlFor="status" className="label">
              Status
            </label>
            <select id="status" name="status" className="select" defaultValue={status}>
              <option value="">Alle</option>
              {VERTRAGSSTATUS.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div>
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
            <Link href="/vertraege" className="btn btn-ghost">
              Zurücksetzen
            </Link>
          </div>
        </form>
      </Card>

      {gefiltert.length === 0 ? (
        <EmptyState
          icon={FileSignature}
          title={anzahl === 0 ? "Noch keine Verträge" : "Keine Treffer"}
          description={
            anzahl === 0
              ? "Legen Sie einen Vertrag an, um Dienstleistervereinbarungen zentral zu verwalten."
              : "Passen Sie Suche oder Filter an."
          }
        />
      ) : (
        <div className="grid gap-3">
          {gefiltert.map(({ vertrag, werte }) => (
            <Link
              key={vertrag.id}
              href={`/vertraege/${vertrag.id}`}
              className="card group flex flex-wrap items-center justify-between gap-4 px-5 py-4 transition hover:border-line-strong"
            >
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-display text-base font-semibold text-ink">{vertrag.bezeichnung}</span>
                  <Badge tone={optionTone(VERTRAGSSTATUS, vertrag.status)}>{optionLabel(VERTRAGSSTATUS, vertrag.status)}</Badge>
                  {!werte.hatUnterlagen ? (
                    <Badge tone="warning">
                      <AlertTriangle className="h-3 w-3" />
                      Unterlagen fehlen
                    </Badge>
                  ) : null}
                </div>
                <p className="mt-1 text-sm text-ink-soft">
                  {vertrag.buchung.dienstleister.firma} · {vertrag.buchung.veranstaltung.bezeichnung}
                  {vertrag.buchung.veranstaltung.datum ? ` · ${formatDate(vertrag.buchung.veranstaltung.datum)}` : ""}
                </p>
                {vertrag.referenz ? <p className="text-xs text-muted">Referenz: {vertrag.referenz}</p> : null}
              </div>
              <div className="flex items-center gap-5">
                <div className="text-right">
                  <p className="text-xs text-muted">Aktueller Vertragswert</p>
                  <p className="font-display text-sm font-semibold tabular-nums text-ink">{formatCents(werte.aktuellCent)}</p>
                </div>
                <div className="text-right text-xs text-ink-soft">
                  <p className="tabular-nums">{werte.anzahlDokumente} Dokument(e)</p>
                  <p className="tabular-nums">{werte.anzahlVerbindlicheNachtraege + werte.anzahlUnverbindlicheNachtraege} Nachtrag/Nachträge</p>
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

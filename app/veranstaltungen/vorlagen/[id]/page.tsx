import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft, CalendarClock, ListChecks, Pencil, Plus, Truck } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Badge, Card, CardHeader, DetailItem, PageHeader } from "@/components/ui";
import { DeleteButton } from "@/components/delete-button";
import { deleteVorlage } from "@/app/veranstaltungen/vorlagen-actions";
import { formatCents } from "@/lib/money";
import { formatUhrzeit } from "@/lib/format";
import { formatVersatz } from "@/lib/vorlagen";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const vorlage = await prisma.veranstaltungVorlage.findUnique({ where: { id }, select: { name: true } });
  return { title: vorlage ? vorlage.name : "Vorlage" };
}

export default async function VorlageDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const vorlage = await prisma.veranstaltungVorlage.findUnique({
    where: { id },
    include: {
      kunde: { select: { id: true, name: true } },
      dienstleister: { orderBy: { reihenfolge: "asc" } },
      aufgaben: { orderBy: { reihenfolge: "asc" } },
      termine: { orderBy: { reihenfolge: "asc" } },
    },
  });

  if (!vorlage) notFound();

  return (
    <div>
      <PageHeader
        eyebrow="Vorlage"
        title={vorlage.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone={vorlage.kunde ? "accent" : "neutral"}>{vorlage.kunde?.name ?? "Allgemein"}</Badge>
            {vorlage.art ? <Badge tone="info">{vorlage.art}</Badge> : null}
          </span>
        }
        actions={
          <>
            <Link href="/veranstaltungen" className="btn btn-ghost">
              <ArrowLeft className="h-4 w-4" />
              Zurück
            </Link>
            <Link href={`/veranstaltungen/aus-vorlage?vorlageId=${vorlage.id}`} className="btn btn-primary">
              <Plus className="h-4 w-4" />
              Aus Vorlage erstellen
            </Link>
            <Link href={`/veranstaltungen/vorlagen/${vorlage.id}/bearbeiten`} className="btn btn-secondary">
              <Pencil className="h-4 w-4" />
              Bearbeiten
            </Link>
            <DeleteButton
              action={deleteVorlage}
              id={vorlage.id}
              message={`Vorlage "${vorlage.name}" wirklich löschen? Bereits daraus erstellte Veranstaltungen bleiben unverändert.`}
            />
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader title="Eckdaten" />
          <dl className="grid gap-5 p-5">
            <DetailItem label="Zuordnung">{vorlage.kunde?.name ?? "Allgemein (alle Kunden)"}</DetailItem>
            <DetailItem label="Veranstaltungsart">{vorlage.art ?? "—"}</DetailItem>
            <DetailItem label="Typische Teilnehmerzahl">{vorlage.typischeTeilnehmerzahl ?? "—"}</DetailItem>
            <DetailItem label="Typischer Ort">{vorlage.typischerOrt ?? "—"}</DetailItem>
            <DetailItem label="Budgetrichtwert (unverbindlich)">{formatCents(vorlage.budgetRichtwertCent)}</DetailItem>
          </dl>
          {vorlage.beschreibung ? (
            <div className="border-t border-line p-5">
              <p className="text-xs font-semibold uppercase tracking-wide text-muted">Beschreibung</p>
              <p className="mt-1 whitespace-pre-line text-sm text-ink-soft">{vorlage.beschreibung}</p>
            </div>
          ) : null}
        </Card>

        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card className="overflow-hidden">
            <CardHeader title="Dienstleisterleistungen" description="Unverbindliche Planungspositionen mit Preisrichtwert." />
            {vorlage.dienstleister.length === 0 ? (
              <p className="p-5 text-sm text-ink-soft">Keine Dienstleisterleistungen hinterlegt.</p>
            ) : (
              <ul className="divide-y divide-line">
                {vorlage.dienstleister.map((position) => (
                  <li key={position.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                    <span className="flex items-center gap-2.5 text-sm text-ink">
                      <Truck className="h-4 w-4 text-muted" />
                      <span>
                        <span className="font-medium">{position.leistung}</span>
                        <span className="block text-xs text-muted">{position.dienstleisterFirma ?? "Kein Dienstleister hinterlegt"}{position.gewerk ? ` · ${position.gewerk}` : ""}</span>
                      </span>
                    </span>
                    <span className="text-sm tabular-nums text-ink-soft">{formatCents(position.richtwertCent)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="overflow-hidden">
            <CardHeader title="Aufgaben" description="Neue Aufgaben beginnen unerledigt; Fristen sind relativ zum Veranstaltungsdatum." />
            {vorlage.aufgaben.length === 0 ? (
              <p className="p-5 text-sm text-ink-soft">Keine Aufgaben hinterlegt.</p>
            ) : (
              <ul className="divide-y divide-line">
                {vorlage.aufgaben.map((aufgabe) => (
                  <li key={aufgabe.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                    <span className="flex items-center gap-2.5 text-sm text-ink">
                      <ListChecks className="h-4 w-4 text-muted" />
                      {aufgabe.bezeichnung}
                    </span>
                    <span className="text-xs tabular-nums text-muted">{formatVersatz(aufgabe.faelligkeitVersatzTage)}</span>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          <Card className="overflow-hidden">
            <CardHeader title="Terminvorschläge" description="Übernommene Termine sind nur vorläufige Planungsvorschläge." />
            {vorlage.termine.length === 0 ? (
              <p className="p-5 text-sm text-ink-soft">Keine Terminvorschläge hinterlegt.</p>
            ) : (
              <ul className="divide-y divide-line">
                {vorlage.termine.map((termin) => (
                  <li key={termin.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                    <span className="flex items-center gap-2.5 text-sm text-ink">
                      <CalendarClock className="h-4 w-4 text-muted" />
                      {termin.bezeichnung}
                    </span>
                    <span className="text-xs tabular-nums text-muted">
                      {formatVersatz(termin.datumVersatzTage)} · {formatUhrzeit(termin.beginnMinuten)}
                      {termin.endeMinuten != null ? `–${formatUhrzeit(termin.endeMinuten)}` : ""}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

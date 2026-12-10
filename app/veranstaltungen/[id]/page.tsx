import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, Calculator, Pencil, Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Badge, Card, CardHeader, DetailItem, PageHeader } from "@/components/ui";
import { DeleteButton } from "@/components/delete-button";
import { deleteVeranstaltung } from "@/app/veranstaltungen/actions";
import {
  ANGEBOTSSTATUS,
  ANZAHLUNGSSTATUS,
  BUCHUNGSSTATUS,
  VERANSTALTUNGSSTATUS,
  optionLabel,
  optionTone,
} from "@/lib/options";
import { formatCents } from "@/lib/money";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function VeranstaltungDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ fehler?: string }>;
}) {
  const { id } = await params;
  const { fehler } = await searchParams;
  const veranstaltung = await prisma.veranstaltung.findUnique({
    where: { id },
    include: {
      kunde: true,
      buchungen: {
        orderBy: { erstelltAm: "desc" },
        include: { dienstleister: { select: { id: true, firma: true } } },
      },
    },
  });

  if (!veranstaltung) notFound();

  const prognoseCent = veranstaltung.buchungen.reduce((summe, buchung) => summe + (buchung.geplantCent ?? 0), 0);

  return (
    <div>
      <PageHeader
        eyebrow={veranstaltung.art ?? "Veranstaltung"}
        title={veranstaltung.bezeichnung}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone={optionTone(VERANSTALTUNGSSTATUS, veranstaltung.veranstaltungsstatus)}>
              {optionLabel(VERANSTALTUNGSSTATUS, veranstaltung.veranstaltungsstatus)}
            </Badge>
            <Badge tone={optionTone(ANGEBOTSSTATUS, veranstaltung.angebotsstatus)}>
              Angebot: {optionLabel(ANGEBOTSSTATUS, veranstaltung.angebotsstatus)}
            </Badge>
            <Badge tone={optionTone(ANZAHLUNGSSTATUS, veranstaltung.anzahlungsstatus)}>
              Anzahlung: {optionLabel(ANZAHLUNGSSTATUS, veranstaltung.anzahlungsstatus)}
            </Badge>
          </span>
        }
        actions={
          <>
            <Link href="/veranstaltungen" className="btn btn-ghost">
              <ArrowLeft className="h-4 w-4" />
              Zurück
            </Link>
            <Link href={`/veranstaltungen/${veranstaltung.id}/bearbeiten`} className="btn btn-secondary">
              <Pencil className="h-4 w-4" />
              Bearbeiten
            </Link>
            <DeleteButton
              action={deleteVeranstaltung}
              id={veranstaltung.id}
              message={`Veranstaltung "${veranstaltung.bezeichnung}" wirklich löschen? Dies kann nicht rückgängig gemacht werden.`}
            />
          </>
        }
      />

      {fehler === "buchungen" ? (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Diese Veranstaltung hat bereits Dienstleisteranfragen und kann deshalb nicht gelöscht werden. Bitte
            entfernen Sie zuerst die zugehörigen Anfragen.
          </p>
        </div>
      ) : null}

      {fehler === "loeschen" ? (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>Die Veranstaltung konnte nicht gelöscht werden. Bitte versuchen Sie es erneut.</p>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-2">
          <CardHeader title="Eckdaten" />
          <dl className="grid gap-5 p-5 sm:grid-cols-2">
            <DetailItem label="Datum">{formatDate(veranstaltung.datum)}</DetailItem>
            <DetailItem label="Ort">{veranstaltung.ort ?? "—"}</DetailItem>
            <DetailItem label="Teilnehmerzahl">
              <span className="tabular-nums">
                {veranstaltung.teilnehmerzahl ? veranstaltung.teilnehmerzahl.toLocaleString("de-DE") : "—"}
              </span>
            </DetailItem>
            <DetailItem label="Budget">
              <span className="tabular-nums">{formatCents(veranstaltung.budgetCent)}</span>
            </DetailItem>
            <DetailItem label="Vendor-Cutoff">{formatDate(veranstaltung.vendorCutoff)}</DetailItem>
            <DetailItem label="Art">{veranstaltung.art ?? "—"}</DetailItem>
          </dl>
        </Card>

        <Card>
          <CardHeader title="Kunde" />
          <div className="p-5">
            <Link href={`/kunden/${veranstaltung.kunde.id}`} className="font-medium text-ink hover:text-accent-strong">
              {veranstaltung.kunde.name}
            </Link>
            <p className="mt-1 text-sm text-ink-soft">{veranstaltung.kunde.kundentyp}</p>
            {veranstaltung.kunde.ansprechpartner ? (
              <p className="mt-3 text-sm text-ink-soft">Ansprechpartner: {veranstaltung.kunde.ansprechpartner}</p>
            ) : null}
            {veranstaltung.kunde.email ? (
              <p className="mt-1 text-sm text-ink-soft">{veranstaltung.kunde.email}</p>
            ) : null}
          </div>
        </Card>
      </div>

      <Card className="mt-6 overflow-hidden">
        <CardHeader
          title="Dienstleister & Anfragen"
          description="Unverbindliche Anfragen und ihre geplanten Kosten als Prognose. Verbindliche Buchungen folgen mit der Anzahlung (F-003)."
          actions={
            <Link href={`/veranstaltungen/${veranstaltung.id}/dienstleister/neu`} className="btn btn-primary">
              <Plus className="h-4 w-4" />
              Anfrage erfassen
            </Link>
          }
        />
        {veranstaltung.buchungen.length === 0 ? (
          <p className="p-5 text-sm text-ink-soft">
            Noch keine Dienstleister angefragt. Erfassen Sie eine unverbindliche Anfrage, um hier den Überblick zu
            behalten.
          </p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-muted">
                  <th className="px-5 py-3 font-medium">Dienstleister</th>
                  <th className="px-5 py-3 font-medium">Leistung</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 text-right font-medium">Geplante Kosten</th>
                  <th className="px-5 py-3 text-right font-medium">Aktion</th>
                </tr>
              </thead>
              <tbody>
                {veranstaltung.buchungen.map((buchung) => (
                  <tr
                    key={buchung.id}
                    className="border-b border-line/70 transition last:border-0 hover:bg-surface-muted/50"
                  >
                    <td className="px-5 py-3.5">
                      <Link
                        href={`/dienstleister/${buchung.dienstleister.id}`}
                        className="font-medium text-ink hover:text-accent-strong"
                      >
                        {buchung.dienstleister.firma}
                      </Link>
                    </td>
                    <td className="px-5 py-3.5 text-ink-soft">{buchung.leistung}</td>
                    <td className="px-5 py-3.5">
                      <Badge tone={optionTone(BUCHUNGSSTATUS, buchung.status)}>
                        {optionLabel(BUCHUNGSSTATUS, buchung.status)}
                      </Badge>
                    </td>
                    <td className="px-5 py-3.5 text-right tabular-nums text-ink">
                      {formatCents(buchung.geplantCent)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <Link
                        href={`/buchungen/${buchung.id}/bearbeiten`}
                        className="btn btn-ghost px-2 py-1 text-xs"
                        aria-label={`Anfrage für ${buchung.dienstleister.firma} bearbeiten`}
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        Bearbeiten
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {veranstaltung.buchungen.length > 0 ? (
          <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line bg-accent-soft/50 px-5 py-4">
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent/10 text-accent-strong">
                <Calculator className="h-4 w-4" />
              </span>
              <div>
                <p className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink">
                  Voraussichtliche Dienstleisterkosten
                  <Badge tone="accent">Prognose</Badge>
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
                  Unverbindliche Schätzung aus {veranstaltung.buchungen.length}{" "}
                  {veranstaltung.buchungen.length === 1 ? "Anfrage" : "Anfragen"}. Noch nicht bestätigt oder bezahlt –
                  verbindliche Kosten folgen mit der Anzahlung (F-003).
                </p>
              </div>
            </div>
            <p className="font-display text-2xl font-semibold tabular-nums text-accent-strong">
              {formatCents(prognoseCent)}
            </p>
          </div>
        ) : null}
      </Card>
    </div>
  );
}

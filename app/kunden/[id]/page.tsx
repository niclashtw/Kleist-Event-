import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, Pencil } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Badge, Card, CardHeader, DetailItem, PageHeader } from "@/components/ui";
import { DeleteButton } from "@/components/delete-button";
import { deleteKunde } from "@/app/kunden/actions";
import { KUNDENTYPEN, VERANSTALTUNGSSTATUS, optionLabel, optionTone } from "@/lib/options";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function KundeDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ fehler?: string }>;
}) {
  const { id } = await params;
  const { fehler } = await searchParams;

  const kunde = await prisma.kunde.findUnique({
    where: { id },
    include: { veranstaltungen: { orderBy: { datum: "asc" } } },
  });

  if (!kunde) notFound();

  return (
    <div>
      <PageHeader
        eyebrow="Kunde"
        title={kunde.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone="neutral">{optionLabel(KUNDENTYPEN, kunde.kundentyp)}</Badge>
            {kunde.stammkunde ? <Badge tone="accent">Stammkunde</Badge> : null}
          </span>
        }
        actions={
          <>
            <Link href="/kunden" className="btn btn-ghost">
              <ArrowLeft className="h-4 w-4" />
              Zurück
            </Link>
            <Link href={`/kunden/${kunde.id}/bearbeiten`} className="btn btn-secondary">
              <Pencil className="h-4 w-4" />
              Bearbeiten
            </Link>
            <DeleteButton
              action={deleteKunde}
              id={kunde.id}
              message={`Kunde "${kunde.name}" wirklich löschen? Dies kann nicht rückgängig gemacht werden.`}
            />
          </>
        }
      />

      {fehler === "veranstaltungen" ? (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Dieser Kunde hat noch Veranstaltungen und kann deshalb nicht gelöscht werden. Bitte entfernen oder
            verschieben Sie zuerst die zugehörigen Veranstaltungen.
          </p>
        </div>
      ) : null}

      {fehler === "loeschen" ? (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>Der Kunde konnte nicht gelöscht werden. Bitte versuchen Sie es erneut.</p>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader title="Kontakt" />
          <dl className="grid gap-5 p-5">
            <DetailItem label="Ansprechpartner">{kunde.ansprechpartner ?? "—"}</DetailItem>
            <DetailItem label="Telefon">{kunde.telefon ?? "—"}</DetailItem>
            <DetailItem label="E-Mail">{kunde.email ?? "—"}</DetailItem>
            <DetailItem label="Erfasst am">{formatDate(kunde.erstelltAm)}</DetailItem>
          </dl>
        </Card>

        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card>
            <CardHeader title="Präferenzen" />
            <p className="whitespace-pre-line p-5 text-sm text-ink-soft">{kunde.praeferenzen || "Keine Angaben."}</p>
          </Card>

          <Card>
            <CardHeader title="Erfahrungsnotizen" />
            <p className="whitespace-pre-line p-5 text-sm text-ink-soft">{kunde.erfahrungsnotizen || "Keine Angaben."}</p>
          </Card>

          <Card className="overflow-hidden">
            <CardHeader title="Veranstaltungen" description={`${kunde.veranstaltungen.length} zugeordnet`} />
            {kunde.veranstaltungen.length === 0 ? (
              <p className="p-5 text-sm text-ink-soft">Diesem Kunden sind noch keine Veranstaltungen zugeordnet.</p>
            ) : (
              <ul className="divide-y divide-line">
                {kunde.veranstaltungen.map((veranstaltung) => (
                  <li key={veranstaltung.id}>
                    <Link
                      href={`/veranstaltungen/${veranstaltung.id}`}
                      className="flex items-center justify-between gap-4 px-5 py-3.5 transition hover:bg-surface-muted/60"
                    >
                      <span className="font-medium text-ink">{veranstaltung.bezeichnung}</span>
                      <span className="flex items-center gap-4">
                        <span className="text-sm tabular-nums text-ink-soft">{formatDate(veranstaltung.datum)}</span>
                        <Badge tone={optionTone(VERANSTALTUNGSSTATUS, veranstaltung.veranstaltungsstatus)}>
                          {optionLabel(VERANSTALTUNGSSTATUS, veranstaltung.veranstaltungsstatus)}
                        </Badge>
                      </span>
                    </Link>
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

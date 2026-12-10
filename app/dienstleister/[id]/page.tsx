import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, Pencil } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Badge, Card, CardHeader, DetailItem, PageHeader, Zuverlaessigkeit } from "@/components/ui";
import { DeleteButton } from "@/components/delete-button";
import { deleteDienstleister } from "@/app/dienstleister/actions";
import { BUCHUNGSSTATUS, optionLabel, optionTone } from "@/lib/options";
import { formatCents } from "@/lib/money";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function DienstleisterDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ fehler?: string }>;
}) {
  const { id } = await params;
  const { fehler } = await searchParams;

  const dienstleister = await prisma.dienstleister.findUnique({
    where: { id },
    include: {
      gewerke: { orderBy: { name: "asc" } },
      buchungen: {
        orderBy: { erstelltAm: "desc" },
        include: { veranstaltung: { select: { id: true, bezeichnung: true, datum: true } } },
      },
    },
  });

  if (!dienstleister) notFound();

  return (
    <div>
      <PageHeader
        eyebrow="Dienstleister"
        title={dienstleister.firma}
        description={
          <span className="flex flex-wrap items-center gap-2">
            {dienstleister.gewerke.map((gewerk) => (
              <Badge key={gewerk.id} tone="accent">
                {gewerk.name}
              </Badge>
            ))}
            <Zuverlaessigkeit wert={dienstleister.zuverlaessigkeit} />
          </span>
        }
        actions={
          <>
            <Link href="/dienstleister" className="btn btn-ghost">
              <ArrowLeft className="h-4 w-4" />
              Zurück
            </Link>
            <Link href={`/dienstleister/${dienstleister.id}/bearbeiten`} className="btn btn-secondary">
              <Pencil className="h-4 w-4" />
              Bearbeiten
            </Link>
            <DeleteButton
              action={deleteDienstleister}
              id={dienstleister.id}
              message={`Dienstleister "${dienstleister.firma}" wirklich löschen? Dies kann nicht rückgängig gemacht werden.`}
            />
          </>
        }
      />

      {fehler === "buchungen" ? (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Dieser Dienstleister ist bereits für Veranstaltungen angefragt und kann deshalb nicht gelöscht werden. Bitte
            entfernen Sie zuerst die zugehörigen Anfragen.
          </p>
        </div>
      ) : null}

      {fehler === "loeschen" ? (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>Der Dienstleister konnte nicht gelöscht werden. Bitte versuchen Sie es erneut.</p>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader title="Kontakt" />
          <dl className="grid gap-5 p-5">
            <DetailItem label="Ansprechpartner">{dienstleister.ansprechpartner ?? "—"}</DetailItem>
            <DetailItem label="Telefon">{dienstleister.telefon ?? "—"}</DetailItem>
            <DetailItem label="E-Mail">{dienstleister.email ?? "—"}</DetailItem>
            <DetailItem label="Erfasst am">{formatDate(dienstleister.erstelltAm)}</DetailItem>
          </dl>
        </Card>

        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card>
            <CardHeader title="Erfahrungsnotizen" description="Bewertung und Beobachtungen aus früheren Einsätzen." />
            <p className="whitespace-pre-line p-5 text-sm text-ink-soft">
              {dienstleister.erfahrungsnotizen || "Keine Angaben."}
            </p>
          </Card>

          <Card className="overflow-hidden">
            <CardHeader
              title="Anfragen"
              description={`${dienstleister.buchungen.length} über alle Veranstaltungen`}
            />
            {dienstleister.buchungen.length === 0 ? (
              <p className="p-5 text-sm text-ink-soft">Dieser Dienstleister wurde noch nicht angefragt.</p>
            ) : (
              <ul className="divide-y divide-line">
                {dienstleister.buchungen.map((buchung) => (
                  <li key={buchung.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                    <div className="min-w-0">
                      <Link
                        href={`/veranstaltungen/${buchung.veranstaltung.id}`}
                        className="font-medium text-ink hover:text-accent-strong"
                      >
                        {buchung.veranstaltung.bezeichnung}
                      </Link>
                      <p className="truncate text-sm text-ink-soft">{buchung.leistung}</p>
                    </div>
                    <div className="flex items-center gap-4">
                      <span className="text-sm tabular-nums text-ink-soft">{formatDate(buchung.veranstaltung.datum)}</span>
                      <Badge tone={optionTone(BUCHUNGSSTATUS, buchung.status)}>
                        {optionLabel(BUCHUNGSSTATUS, buchung.status)}
                      </Badge>
                      <span className="w-28 text-right tabular-nums text-ink">{formatCents(buchung.geplantCent)}</span>
                    </div>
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

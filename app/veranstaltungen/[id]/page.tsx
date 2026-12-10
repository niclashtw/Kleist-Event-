import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Pencil } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Badge, Card, CardHeader, DetailItem, PageHeader } from "@/components/ui";
import { DeleteButton } from "@/components/delete-button";
import { deleteVeranstaltung } from "@/app/veranstaltungen/actions";
import { ANGEBOTSSTATUS, ANZAHLUNGSSTATUS, VERANSTALTUNGSSTATUS, optionLabel, optionTone } from "@/lib/options";
import { formatCents } from "@/lib/money";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function VeranstaltungDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const veranstaltung = await prisma.veranstaltung.findUnique({ where: { id }, include: { kunde: true } });

  if (!veranstaltung) notFound();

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
    </div>
  );
}

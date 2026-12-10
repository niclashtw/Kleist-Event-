import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { BuchungForm } from "@/components/buchung-form";
import { createBuchung } from "@/app/buchungen/actions";
import { emptyFormState } from "@/lib/forms";

export const dynamic = "force-dynamic";

export default async function NeueBuchungPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [veranstaltung, dienstleister] = await Promise.all([
    prisma.veranstaltung.findUnique({ where: { id }, select: { id: true, bezeichnung: true } }),
    prisma.dienstleister.findMany({ orderBy: { firma: "asc" }, select: { id: true, firma: true } }),
  ]);

  if (!veranstaltung) notFound();

  return (
    <div>
      <PageHeader
        eyebrow="Anfrage"
        title="Dienstleister anfragen"
        description={`Unverbindliche Anfrage für „${veranstaltung.bezeichnung}“ erfassen.`}
        actions={
          <Link href={`/veranstaltungen/${veranstaltung.id}`} className="btn btn-ghost">
            <ArrowLeft className="h-4 w-4" />
            Zurück
          </Link>
        }
      />

      {dienstleister.length === 0 ? (
        <EmptyState
          title="Zuerst einen Dienstleister anlegen"
          description="Für eine Anfrage brauchen Sie einen Dienstleister im Verzeichnis."
          action={
            <Link href="/dienstleister/neu" className="btn btn-primary">
              Dienstleister anlegen
            </Link>
          }
        />
      ) : (
        <Card className="p-6">
          <BuchungForm
            action={createBuchung}
            initial={emptyFormState}
            dienstleister={dienstleister}
            veranstaltungId={veranstaltung.id}
          />
        </Card>
      )}
    </div>
  );
}

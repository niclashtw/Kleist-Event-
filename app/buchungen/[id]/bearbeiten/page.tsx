import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Card, PageHeader } from "@/components/ui";
import { DeleteButton } from "@/components/delete-button";
import { BuchungForm } from "@/components/buchung-form";
import { deleteBuchung, updateBuchung } from "@/app/buchungen/actions";
import { buchungToFormState } from "@/lib/mappers";

export const dynamic = "force-dynamic";

export default async function BuchungBearbeitenPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [buchung, dienstleister] = await Promise.all([
    prisma.buchung.findUnique({ where: { id }, include: { veranstaltung: { select: { id: true, bezeichnung: true } } } }),
    prisma.dienstleister.findMany({ orderBy: { firma: "asc" }, select: { id: true, firma: true } }),
  ]);

  if (!buchung) notFound();

  return (
    <div>
      <PageHeader
        eyebrow="Anfrage bearbeiten"
        title={buchung.veranstaltung.bezeichnung}
        description="Leistung, geplante Kosten und Status der unverbindlichen Anfrage anpassen."
        actions={
          <>
            <Link href={`/veranstaltungen/${buchung.veranstaltung.id}`} className="btn btn-ghost">
              <ArrowLeft className="h-4 w-4" />
              Zurück
            </Link>
            <DeleteButton
              action={deleteBuchung}
              id={buchung.id}
              message="Diese unverbindliche Anfrage wirklich löschen? Dies kann nicht rückgängig gemacht werden."
            />
          </>
        }
      />

      <Card className="p-6">
        <BuchungForm
          action={updateBuchung.bind(null, buchung.id)}
          initial={buchungToFormState(buchung)}
          dienstleister={dienstleister}
          veranstaltungId={buchung.veranstaltungId}
          zeigeStatus
          submitLabel="Änderungen speichern"
        />
      </Card>
    </div>
  );
}

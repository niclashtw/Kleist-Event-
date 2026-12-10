import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Card, PageHeader } from "@/components/ui";
import { DeleteButton } from "@/components/delete-button";
import { AnzahlungForm } from "@/components/anzahlung-form";
import { deleteAnzahlung, updateAnzahlung } from "@/app/anzahlungen/actions";
import { anzahlungToFormState } from "@/lib/mappers";
import { toDateInput } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function AnzahlungBearbeitenPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const anzahlung = await prisma.anzahlung.findUnique({
    where: { id },
    include: { veranstaltung: { select: { id: true, bezeichnung: true } } },
  });

  if (!anzahlung) notFound();

  return (
    <div>
      <PageHeader
        eyebrow="Anzahlung korrigieren"
        title={anzahlung.veranstaltung.bezeichnung}
        description="Betrag, Datum oder Notiz eines erfassten Zahlungseingangs korrigieren. Die Korrektur wird dokumentiert."
        actions={
          <>
            <Link href={`/veranstaltungen/${anzahlung.veranstaltung.id}`} className="btn btn-ghost">
              <ArrowLeft className="h-4 w-4" />
              Zurück
            </Link>
            <DeleteButton
              action={deleteAnzahlung}
              id={anzahlung.id}
              message="Diesen Zahlungseingang wirklich löschen? Die Löschung wird in der Anzahlungshistorie dokumentiert."
            />
          </>
        }
      />

      <Card className="p-6">
        <AnzahlungForm
          action={updateAnzahlung.bind(null, anzahlung.id)}
          initial={anzahlungToFormState(anzahlung)}
          veranstaltungId={anzahlung.veranstaltungId}
          maxEingangAm={toDateInput(new Date())}
          submitLabel="Korrektur speichern"
        />
      </Card>
    </div>
  );
}

import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Card, PageHeader } from "@/components/ui";
import { AnzahlungForm } from "@/components/anzahlung-form";
import { createAnzahlung } from "@/app/anzahlungen/actions";
import { emptyFormState } from "@/lib/forms";
import { toDateInput } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function NeueAnzahlungPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const veranstaltung = await prisma.veranstaltung.findUnique({
    where: { id },
    select: { id: true, bezeichnung: true },
  });

  if (!veranstaltung) notFound();

  return (
    <div>
      <PageHeader
        eyebrow="Anzahlung"
        title="Zahlungseingang erfassen"
        description={`Tatsächlichen Zahlungseingang für „${veranstaltung.bezeichnung}“ erfassen.`}
        actions={
          <Link href={`/veranstaltungen/${veranstaltung.id}`} className="btn btn-ghost">
            <ArrowLeft className="h-4 w-4" />
            Zurück
          </Link>
        }
      />

      <Card className="p-6">
        <AnzahlungForm
          action={createAnzahlung}
          initial={emptyFormState}
          veranstaltungId={veranstaltung.id}
          maxEingangAm={toDateInput(new Date())}
          formToken={randomUUID()}
        />
      </Card>
    </div>
  );
}

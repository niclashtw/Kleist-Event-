import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Card, PageHeader } from "@/components/ui";
import { DienstleisterForm } from "@/components/dienstleister-form";
import { updateDienstleister } from "@/app/dienstleister/actions";
import { dienstleisterToFormState } from "@/lib/mappers";
import { ladeGewerke } from "@/lib/gewerke";

export const dynamic = "force-dynamic";

export default async function DienstleisterBearbeitenPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [dienstleister, gewerke] = await Promise.all([
    prisma.dienstleister.findUnique({ where: { id }, include: { gewerke: true } }),
    ladeGewerke(),
  ]);

  if (!dienstleister) notFound();

  return (
    <div>
      <PageHeader
        eyebrow="Bearbeiten"
        title={dienstleister.firma}
        description="Kontaktdaten, Gewerke und Bewertung anpassen."
        actions={
          <Link href={`/dienstleister/${dienstleister.id}`} className="btn btn-ghost">
            <ArrowLeft className="h-4 w-4" />
            Zurück
          </Link>
        }
      />

      <Card className="p-6">
        <DienstleisterForm
          action={updateDienstleister.bind(null, dienstleister.id)}
          initial={dienstleisterToFormState(dienstleister)}
          gewerke={gewerke}
          submitLabel="Änderungen speichern"
        />
      </Card>
    </div>
  );
}

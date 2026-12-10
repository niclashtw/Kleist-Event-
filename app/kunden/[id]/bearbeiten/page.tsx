import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Card, PageHeader } from "@/components/ui";
import { KundeForm } from "@/components/kunde-form";
import { updateKunde } from "@/app/kunden/actions";
import { kundeToFormState } from "@/lib/mappers";

export const dynamic = "force-dynamic";

export default async function KundeBearbeitenPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const kunde = await prisma.kunde.findUnique({ where: { id } });

  if (!kunde) notFound();

  return (
    <div>
      <PageHeader
        eyebrow="Bearbeiten"
        title={kunde.name}
        description="Kontaktdaten, Präferenzen und Notizen anpassen."
        actions={
          <Link href={`/kunden/${kunde.id}`} className="btn btn-ghost">
            <ArrowLeft className="h-4 w-4" />
            Zurück
          </Link>
        }
      />

      <Card className="p-6">
        <KundeForm
          action={updateKunde.bind(null, kunde.id)}
          initial={kundeToFormState(kunde)}
          submitLabel="Änderungen speichern"
        />
      </Card>
    </div>
  );
}

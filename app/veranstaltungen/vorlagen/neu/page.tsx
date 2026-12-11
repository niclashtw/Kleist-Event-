import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Card, PageHeader } from "@/components/ui";
import { VorlageForm } from "@/components/vorlage-form";
import { createVorlage } from "@/app/veranstaltungen/vorlagen-actions";
import { emptyFormState } from "@/lib/forms";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Neue Vorlage" };

export default async function NeueVorlagePage() {
  const [kunden, dienstleister] = await Promise.all([
    prisma.kunde.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.dienstleister.findMany({ orderBy: { firma: "asc" }, select: { id: true, firma: true } }),
  ]);

  return (
    <div>
      <PageHeader
        eyebrow="Vorlage"
        title="Neue Veranstaltungsvorlage"
        description="Wiederverwendbare Planung für wiederkehrende Veranstaltungen – ohne echte Buchungen oder Verpflichtungen."
        actions={
          <Link href="/veranstaltungen" className="btn btn-ghost">
            <ArrowLeft className="h-4 w-4" />
            Zurück
          </Link>
        }
      />
      <Card className="p-6">
        <VorlageForm action={createVorlage} initial={emptyFormState} kunden={kunden} dienstleister={dienstleister} />
      </Card>
    </div>
  );
}

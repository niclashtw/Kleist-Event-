import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { Card, PageHeader } from "@/components/ui";
import { DienstleisterForm } from "@/components/dienstleister-form";
import { createDienstleister } from "@/app/dienstleister/actions";
import { emptyFormState } from "@/lib/forms";
import { ladeGewerke } from "@/lib/gewerke";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Neuer Dienstleister" };

export default async function NeuerDienstleisterPage() {
  const gewerke = await ladeGewerke();

  return (
    <div>
      <PageHeader
        eyebrow="Neu"
        title="Dienstleister anlegen"
        description="Erfassen Sie Kontaktdaten, Gewerke und eine optionale Zuverlässigkeitsbewertung."
        actions={
          <Link href="/dienstleister" className="btn btn-ghost">
            <ArrowLeft className="h-4 w-4" />
            Zurück
          </Link>
        }
      />

      <Card className="p-6">
        <DienstleisterForm action={createDienstleister} initial={emptyFormState} gewerke={gewerke} />
      </Card>
    </div>
  );
}

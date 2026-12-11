import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Card, CardHeader, PageHeader } from "@/components/ui";
import { VertragForm } from "@/components/vertrag-form";
import { updateVertrag } from "@/app/vertraege/actions";
import { istVertragGeschuetzt } from "@/lib/vertraege";
import { centsToInput } from "@/lib/money";
import { toDateInput } from "@/lib/format";
import type { FormState } from "@/lib/forms";

export const dynamic = "force-dynamic";

export default async function VertragBearbeitenPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const vertrag = await prisma.vertrag.findUnique({ where: { id } });
  if (!vertrag) notFound();
  if (istVertragGeschuetzt(vertrag.status)) redirect(`/vertraege/${id}`);

  const initial: FormState = {
    errors: {},
    values: {
      bezeichnung: vertrag.bezeichnung,
      referenz: vertrag.referenz ?? "",
      status: vertrag.status,
      vertragsdatum: toDateInput(vertrag.vertragsdatum),
      unterzeichnungsdatum: toDateInput(vertrag.unterzeichnungsdatum),
      urspruenglich: centsToInput(vertrag.urspruenglichCent),
      beschreibung: vertrag.beschreibung ?? "",
      stornobedingungen: vertrag.stornobedingungen ?? "",
      buchungId: vertrag.buchungId,
    },
  };

  return (
    <div>
      <PageHeader
        eyebrow="Vertrag bearbeiten"
        title={vertrag.bezeichnung}
        description="Inhalte eines unverbindlichen Vertrags anpassen. Unterzeichnete Verträge sind unveränderlich."
        actions={
          <Link href={`/vertraege/${vertrag.id}`} className="btn btn-ghost">
            <ArrowLeft className="h-4 w-4" />
            Zurück
          </Link>
        }
      />

      <Card className="p-6">
        <CardHeader title="Vertragsdaten" />
        <div className="mt-6">
          <VertragForm
            action={updateVertrag.bind(null, vertrag.id)}
            initial={initial}
            buchungId={vertrag.buchungId}
            zurueck={`/vertraege/${vertrag.id}`}
            submitLabel="Änderungen speichern"
            abbrechenHref={`/vertraege/${vertrag.id}`}
          />
        </div>
      </Card>
    </div>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Card, PageHeader } from "@/components/ui";
import { AufgabeForm } from "@/components/aufgabe-form";
import { updateAufgabe } from "@/app/aufgaben/actions";
import { toDateInput } from "@/lib/format";
import type { FormState } from "@/lib/forms";

export const dynamic = "force-dynamic";

function sichereZurueck(value: string | undefined): string {
  if (value && value.startsWith("/") && !value.startsWith("//")) return value;
  return "/aufgaben";
}

export default async function AufgabeBearbeitenPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ zurueck?: string }>;
}) {
  const { id } = await params;
  const { zurueck } = await searchParams;
  const zurueckZiel = sichereZurueck(zurueck);

  const [aufgabe, veranstaltungen] = await Promise.all([
    prisma.aufgabe.findUnique({ where: { id } }),
    prisma.veranstaltung.findMany({ select: { id: true, bezeichnung: true }, orderBy: { bezeichnung: "asc" } }),
  ]);

  if (!aufgabe) notFound();

  const initial: FormState = {
    errors: {},
    values: {
      bezeichnung: aufgabe.bezeichnung,
      beschreibung: aufgabe.beschreibung ?? "",
      faelligkeit: toDateInput(aufgabe.faelligkeit),
      veranstaltungId: aufgabe.veranstaltungId,
    },
  };

  return (
    <div>
      <PageHeader
        eyebrow="Aufgabe bearbeiten"
        title={aufgabe.bezeichnung}
        description="Bezeichnung, Fälligkeit, Beschreibung und Zuordnung anpassen."
        actions={
          <Link href={zurueckZiel} className="btn btn-ghost">
            <ArrowLeft className="h-4 w-4" />
            Zurück
          </Link>
        }
      />

      <Card className="max-w-2xl p-6">
        <AufgabeForm
          action={updateAufgabe.bind(null, aufgabe.id)}
          initial={initial}
          zurueck={zurueckZiel}
          veranstaltungen={veranstaltungen}
          defaultVeranstaltungId={aufgabe.veranstaltungId}
          submitLabel="Änderungen speichern"
        />
      </Card>
    </div>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Card, PageHeader } from "@/components/ui";
import { TerminForm } from "@/components/termin-form";
import { updateTermin } from "@/app/termine/actions";
import { toDateInput, toTimeInput } from "@/lib/format";
import type { FormState } from "@/lib/forms";

export const dynamic = "force-dynamic";

function sichereZurueck(value: string | undefined): string {
  if (value && value.startsWith("/") && !value.startsWith("//")) return value;
  return "/termine";
}

export default async function TerminBearbeitenPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ zurueck?: string }>;
}) {
  const { id } = await params;
  const { zurueck } = await searchParams;
  const zurueckZiel = sichereZurueck(zurueck);

  const [termin, veranstaltungen] = await Promise.all([
    prisma.termin.findUnique({ where: { id } }),
    prisma.veranstaltung.findMany({ select: { id: true, bezeichnung: true }, orderBy: { bezeichnung: "asc" } }),
  ]);

  if (!termin) notFound();

  const initial: FormState = {
    errors: {},
    values: {
      bezeichnung: termin.bezeichnung,
      beschreibung: termin.beschreibung ?? "",
      datum: toDateInput(termin.datum),
      beginn: toTimeInput(termin.beginnMinuten),
      ende: toTimeInput(termin.endeMinuten),
      ueberMitternacht: termin.endeTagesversatz > 0 ? "on" : "",
      ort: termin.ort ?? "",
      veranstaltungId: termin.veranstaltungId,
    },
  };

  return (
    <div>
      <PageHeader
        eyebrow="Termin bearbeiten"
        title={termin.bezeichnung}
        description="Bezeichnung, Datum, Uhrzeit, Ort, Beschreibung und Zuordnung anpassen."
        actions={
          <Link href={zurueckZiel} className="btn btn-ghost">
            <ArrowLeft className="h-4 w-4" />
            Zurück
          </Link>
        }
      />

      <Card className="max-w-2xl p-6">
        <TerminForm
          action={updateTermin.bind(null, termin.id)}
          initial={initial}
          zurueck={zurueckZiel}
          veranstaltungen={veranstaltungen}
          defaultVeranstaltungId={termin.veranstaltungId}
          submitLabel="Änderungen speichern"
        />
      </Card>
    </div>
  );
}

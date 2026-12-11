import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Card, CardHeader, PageHeader } from "@/components/ui";
import { VertragForm } from "@/components/vertrag-form";
import { createVertrag } from "@/app/vertraege/actions";
import { emptyFormState } from "@/lib/forms";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function NeuerVertragPage({
  searchParams,
}: {
  searchParams: Promise<{ buchungId?: string; ersetztVertragId?: string }>;
}) {
  const { buchungId = "", ersetztVertragId = "" } = await searchParams;

  let festerBuchungId = "";
  let buchungen: Array<{ id: string; label: string }> | undefined;

  if (buchungId) {
    const buchung = await prisma.buchung.findUnique({
      where: { id: buchungId },
      select: { id: true },
    });
    if (buchung) festerBuchungId = buchung.id;
  }

  if (!festerBuchungId) {
    const alle = await prisma.buchung.findMany({
      orderBy: [{ erstelltAm: "desc" }],
      take: 200,
      select: {
        id: true,
        leistung: true,
        veranstaltung: { select: { bezeichnung: true, datum: true } },
        dienstleister: { select: { firma: true } },
      },
    });
    buchungen = alle.map((eintrag) => ({
      id: eintrag.id,
      label: `${eintrag.veranstaltung.bezeichnung} – ${eintrag.dienstleister.firma}: ${eintrag.leistung}${
        eintrag.veranstaltung.datum ? ` (${formatDate(eintrag.veranstaltung.datum)})` : ""
      }`,
    }));
  }

  return (
    <div>
      <PageHeader
        eyebrow="Vertrag anlegen"
        title={ersetztVertragId ? "Ersatzvertrag anlegen" : "Neuer Vertrag"}
        description="Ordnen Sie den Vertrag einer Dienstleisterbuchung zu. Ein hochgeladenes Dokument allein erzeugt keine verbindliche Buchung."
        actions={
          <Link href="/vertraege" className="btn btn-ghost">
            <ArrowLeft className="h-4 w-4" />
            Zurück
          </Link>
        }
      />

      <Card className="p-6">
        <CardHeader title="Vertragsdaten" description="Pflichtfelder sind markiert." />
        <div className="mt-6">
          <VertragForm
            action={createVertrag}
            initial={emptyFormState}
            buchungId={festerBuchungId || undefined}
            buchungen={buchungen}
            zurueck="/vertraege"
            ersetztVertragId={ersetztVertragId || undefined}
            abbrechenHref="/vertraege"
          />
        </div>
      </Card>
    </div>
  );
}

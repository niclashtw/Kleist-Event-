import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Card, CardHeader, PageHeader } from "@/components/ui";
import { RechnungForm } from "@/components/rechnung-form";
import { createRechnung } from "@/app/rechnungen/actions";
import { emptyFormState } from "@/lib/forms";
import { formatDate } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function NeueRechnungPage({
  searchParams,
}: {
  searchParams: Promise<{ veranstaltungId?: string; buchungId?: string }>;
}) {
  const { veranstaltungId = "", buchungId = "" } = await searchParams;

  const [veranstaltungenRoh, buchungenRoh, fakturiertRoh] = await Promise.all([
    prisma.veranstaltung.findMany({
      orderBy: { bezeichnung: "asc" },
      take: 200,
      select: { id: true, bezeichnung: true, datum: true, budgetCent: true },
    }),
    prisma.buchung.findMany({
      orderBy: { erstelltAm: "desc" },
      take: 300,
      select: {
        id: true,
        leistung: true,
        veranstaltung: { select: { id: true, bezeichnung: true, datum: true } },
        dienstleister: { select: { firma: true } },
      },
    }),
    prisma.rechnung.groupBy({
      by: ["veranstaltungId"],
      where: { richtung: "AUSGANG", status: "FESTGESCHRIEBEN" },
      _sum: { betragCent: true },
    }),
  ]);

  const fakturiertCent = new Map(fakturiertRoh.map((eintrag) => [eintrag.veranstaltungId, eintrag._sum.betragCent ?? 0]));
  const veranstaltungen = veranstaltungenRoh.map((eintrag) => ({
    id: eintrag.id,
    label: `${eintrag.bezeichnung}${eintrag.datum ? ` (${formatDate(eintrag.datum)})` : ""}`,
    auftragswertCent: eintrag.budgetCent,
    fakturiertCent: fakturiertCent.get(eintrag.id) ?? 0,
  }));
  const buchungen = buchungenRoh.map((eintrag) => ({
    id: eintrag.id,
    veranstaltungId: eintrag.veranstaltung.id,
    label: `${eintrag.veranstaltung.bezeichnung} – ${eintrag.dienstleister.firma}: ${eintrag.leistung}`,
  }));

  return (
    <div>
      <PageHeader
        eyebrow="Rechnung anlegen"
        title="Neue Rechnung"
        description="Ein Rechnungsentwurf ist unverbindlich und zählt nicht als Forderung oder Verbindlichkeit."
        actions={
          <Link href="/rechnungen" className="btn btn-ghost">
            <ArrowLeft className="h-4 w-4" />
            Zurück
          </Link>
        }
      />

      <Card className="p-6">
        <CardHeader title="Rechnungsdaten" description="Pflichtfelder sind markiert." />
        <div className="mt-6">
          <RechnungForm
            action={createRechnung}
            initial={emptyFormState}
            werte={{ veranstaltungId, buchungId }}
            veranstaltungen={veranstaltungen}
            buchungen={buchungen}
            zurueck="/rechnungen"
            abbrechenHref="/rechnungen"
          />
        </div>
      </Card>
    </div>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Card, PageHeader } from "@/components/ui";
import { VeranstaltungForm } from "@/components/veranstaltung-form";
import { updateVeranstaltung } from "@/app/veranstaltungen/actions";
import { ladeBudgetuebersicht } from "@/lib/budget";
import { veranstaltungToFormState } from "@/lib/mappers";

export const dynamic = "force-dynamic";

export default async function VeranstaltungBearbeitenPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [veranstaltung, kunden] = await Promise.all([
    prisma.veranstaltung.findUnique({ where: { id } }),
    prisma.kunde.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
  ]);

  if (!veranstaltung) notFound();

  // B-8: Kontext für die Bestätigung einer Budgetsenkung unter die verbindlichen Kosten.
  const budget = await ladeBudgetuebersicht(veranstaltung.id);

  return (
    <div>
      <PageHeader
        eyebrow="Bearbeiten"
        title={veranstaltung.bezeichnung}
        description="Eckdaten der Veranstaltung anpassen."
        actions={
          <Link href={`/veranstaltungen/${veranstaltung.id}`} className="btn btn-ghost">
            <ArrowLeft className="h-4 w-4" />
            Zurück
          </Link>
        }
      />

      <Card className="p-6">
        <VeranstaltungForm
          action={updateVeranstaltung.bind(null, veranstaltung.id)}
          initial={veranstaltungToFormState(veranstaltung)}
          kunden={kunden}
          verbindlicheKostenCent={budget.verbindlichCent}
          bisherigesBudgetCent={veranstaltung.budgetCent}
          submitLabel="Änderungen speichern"
        />
      </Card>
    </div>
  );
}

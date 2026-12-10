import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Card, EmptyState, PageHeader } from "@/components/ui";
import { VeranstaltungForm } from "@/components/veranstaltung-form";
import { createVeranstaltung } from "@/app/veranstaltungen/actions";
import { emptyFormState } from "@/lib/forms";

export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Neue Veranstaltung" };

export default async function NeueVeranstaltungPage() {
  const kunden = await prisma.kunde.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } });

  return (
    <div>
      <PageHeader
        eyebrow="Neu"
        title="Veranstaltung anlegen"
        description="Erfassen Sie die Eckdaten der Veranstaltung und ordnen Sie sie einem Kunden zu."
        actions={
          <Link href="/veranstaltungen" className="btn btn-ghost">
            <ArrowLeft className="h-4 w-4" />
            Zurück
          </Link>
        }
      />

      {kunden.length === 0 ? (
        <EmptyState
          title="Zuerst einen Kunden anlegen"
          description="Jede Veranstaltung gehört zu genau einem Kunden. Bitte legen Sie zunächst einen Kunden an."
          action={
            <Link href="/kunden/neu" className="btn btn-primary">
              Kunde anlegen
            </Link>
          }
        />
      ) : (
        <Card className="p-6">
          <VeranstaltungForm action={createVeranstaltung} initial={emptyFormState} kunden={kunden} />
        </Card>
      )}
    </div>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Card, PageHeader } from "@/components/ui";
import { VorlageForm, type VorlagePositionen } from "@/components/vorlage-form";
import { updateVorlage } from "@/app/veranstaltungen/vorlagen-actions";
import { toTimeInput } from "@/lib/format";
import type { FormState } from "@/lib/forms";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Vorlage bearbeiten" };

function euroInput(cents: number | null): string {
  return cents != null ? (cents / 100).toFixed(2).replace(".", ",") : "";
}

export default async function VorlageBearbeitenPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [vorlage, kunden, dienstleister] = await Promise.all([
    prisma.veranstaltungVorlage.findUnique({
      where: { id },
      include: {
        dienstleister: { orderBy: { reihenfolge: "asc" } },
        aufgaben: { orderBy: { reihenfolge: "asc" } },
        termine: { orderBy: { reihenfolge: "asc" } },
      },
    }),
    prisma.kunde.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.dienstleister.findMany({ orderBy: { firma: "asc" }, select: { id: true, firma: true } }),
  ]);

  if (!vorlage) notFound();

  const initialPositionen: VorlagePositionen = {
    dienstleister: vorlage.dienstleister.map((position) => ({
      leistung: position.leistung,
      dienstleisterId: position.dienstleisterId ?? "",
      richtwert: euroInput(position.richtwertCent),
      gewerk: position.gewerk ?? "",
    })),
    aufgaben: vorlage.aufgaben.map((aufgabe) => ({
      bezeichnung: aufgabe.bezeichnung,
      beschreibung: aufgabe.beschreibung ?? "",
      faelligkeitVersatzTage: aufgabe.faelligkeitVersatzTage != null ? String(aufgabe.faelligkeitVersatzTage) : "",
    })),
    termine: vorlage.termine.map((termin) => ({
      bezeichnung: termin.bezeichnung,
      beschreibung: termin.beschreibung ?? "",
      datumVersatzTage: String(termin.datumVersatzTage),
      beginn: toTimeInput(termin.beginnMinuten),
      ende: toTimeInput(termin.endeMinuten),
      ort: termin.ort ?? "",
    })),
  };

  const initial: FormState = {
    errors: {},
    values: {
      name: vorlage.name,
      beschreibung: vorlage.beschreibung ?? "",
      art: vorlage.art ?? "",
      typischeTeilnehmerzahl: vorlage.typischeTeilnehmerzahl != null ? String(vorlage.typischeTeilnehmerzahl) : "",
      typischerOrt: vorlage.typischerOrt ?? "",
      budgetRichtwert: euroInput(vorlage.budgetRichtwertCent),
      kundeId: vorlage.kundeId ?? "",
    },
  };

  return (
    <div>
      <PageHeader
        eyebrow="Vorlage"
        title={`${vorlage.name} bearbeiten`}
        description="Änderungen an der Vorlage wirken sich nicht auf bereits daraus erstellte Veranstaltungen aus."
        actions={
          <Link href={`/veranstaltungen/vorlagen/${vorlage.id}`} className="btn btn-ghost">
            <ArrowLeft className="h-4 w-4" />
            Zurück
          </Link>
        }
      />
      <Card className="p-6">
        <VorlageForm
          action={updateVorlage.bind(null, vorlage.id)}
          initial={initial}
          kunden={kunden}
          dienstleister={dienstleister}
          initialPositionen={initialPositionen}
        />
      </Card>
    </div>
  );
}

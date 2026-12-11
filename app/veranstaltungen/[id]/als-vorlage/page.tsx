import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { AlertTriangle, ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Card, PageHeader } from "@/components/ui";
import { VorlageForm, type VorlagePositionen } from "@/components/vorlage-form";
import { createVorlage } from "@/app/veranstaltungen/vorlagen-actions";
import { kalenderTageZwischen, toTimeInput } from "@/lib/format";
import { uebernehmbareAufgaben } from "@/lib/vorlagen";
import type { FormState } from "@/lib/forms";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Als Vorlage speichern" };

function euroInput(cents: number | null): string {
  return cents != null ? (cents / 100).toFixed(2).replace(".", ",") : "";
}

export default async function AlsVorlagePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [veranstaltung, kunden, dienstleister] = await Promise.all([
    prisma.veranstaltung.findUnique({
      where: { id },
      include: {
        buchungen: { orderBy: { erstelltAm: "asc" }, include: { dienstleister: { select: { firma: true } } } },
        aufgaben: { orderBy: { erstelltAm: "asc" } },
        termine: { orderBy: [{ datum: "asc" }, { beginnMinuten: "asc" }] },
      },
    }),
    prisma.kunde.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.dienstleister.findMany({ orderBy: { firma: "asc" }, select: { id: true, firma: true } }),
  ]);

  if (!veranstaltung) notFound();

  const datum = veranstaltung.datum;
  const gewoehnlicheAufgaben = uebernehmbareAufgaben(veranstaltung.aufgaben);

  const initialPositionen: VorlagePositionen = {
    dienstleister: veranstaltung.buchungen.map((buchung) => ({
      leistung: buchung.leistung,
      dienstleisterId: buchung.dienstleisterId,
      richtwert: euroInput(buchung.geplantCent),
      gewerk: "",
    })),
    aufgaben: gewoehnlicheAufgaben.map((aufgabe) => ({
      bezeichnung: aufgabe.bezeichnung,
      beschreibung: aufgabe.beschreibung ?? "",
      faelligkeitVersatzTage:
        datum && aufgabe.faelligkeit ? String(kalenderTageZwischen(aufgabe.faelligkeit, datum)) : "",
    })),
    termine: veranstaltung.termine.map((termin) => ({
      bezeichnung: termin.bezeichnung,
      beschreibung: termin.beschreibung ?? "",
      datumVersatzTage: datum ? String(kalenderTageZwischen(termin.datum, datum)) : "0",
      beginn: toTimeInput(termin.beginnMinuten),
      ende: toTimeInput(termin.endeMinuten),
      ort: termin.ort ?? "",
    })),
  };

  const initial: FormState = {
    errors: {},
    values: {
      name: veranstaltung.bezeichnung,
      beschreibung: "",
      art: veranstaltung.art ?? "",
      typischeTeilnehmerzahl: veranstaltung.teilnehmerzahl != null ? String(veranstaltung.teilnehmerzahl) : "",
      typischerOrt: veranstaltung.ort ?? "",
      budgetRichtwert: euroInput(veranstaltung.budgetCent),
      kundeId: veranstaltung.kundeId,
    },
  };

  return (
    <div>
      <PageHeader
        eyebrow="Vorlage"
        title="Als Vorlage speichern"
        description="Prüfen und entfernen Sie Positionen, die nicht übernommen werden sollen. Verträge, Rechnungen, Zahlungen und Stornierungen werden nie übernommen."
        actions={
          <Link href={`/veranstaltungen/${veranstaltung.id}`} className="btn btn-ghost">
            <ArrowLeft className="h-4 w-4" />
            Zurück
          </Link>
        }
      />

      <div className="mb-6 flex items-start gap-3 rounded-xl border border-line bg-surface-muted/60 px-4 py-3 text-sm text-ink-soft">
        <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-muted" />
        <p>
          Es werden ausschließlich Planungsinformationen übernommen. Historische Verpflichtungen (Verträge, Anzahlungen,
          Rechnungen, Zahlungen, Budgetfreigaben, Risikoakzeptanzen, Änderungen, Stornierungen) bleiben ausgeschlossen.
        </p>
      </div>

      <Card className="p-6">
        <VorlageForm
          action={createVorlage}
          initial={initial}
          kunden={kunden}
          dienstleister={dienstleister}
          initialPositionen={initialPositionen}
          submitLabel="Vorlage speichern"
        />
      </Card>
    </div>
  );
}

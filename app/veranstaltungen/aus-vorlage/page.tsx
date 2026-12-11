import Link from "next/link";
import { randomUUID } from "node:crypto";
import type { Metadata } from "next";
import { ArrowLeft, LayoutTemplate } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Badge, Card, CardHeader, EmptyState, PageHeader } from "@/components/ui";
import { AusVorlageForm } from "@/components/aus-vorlage-form";
import { createVeranstaltungAusVorlage } from "@/app/veranstaltungen/vorlagen-actions";
import { emptyFormState } from "@/lib/forms";
import { formatCents } from "@/lib/money";
import { zaehleVorlagenElemente } from "@/lib/vorlagen";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Aus Vorlage erstellen" };

export default async function AusVorlagePage({ searchParams }: { searchParams: Promise<{ vorlageId?: string }> }) {
  const { vorlageId } = await searchParams;

  if (!vorlageId) {
    const vorlagen = await prisma.veranstaltungVorlage.findMany({
      orderBy: { name: "asc" },
      include: {
        kunde: { select: { name: true } },
        dienstleister: { select: { id: true } },
        aufgaben: { select: { id: true } },
        termine: { select: { id: true } },
      },
    });

    return (
      <div>
        <PageHeader
          eyebrow="Neu"
          title="Veranstaltung aus Vorlage"
          description="Wählen Sie eine Vorlage als Ausgangspunkt für eine neue, unverbindliche Veranstaltung."
          actions={
            <Link href="/veranstaltungen" className="btn btn-ghost">
              <ArrowLeft className="h-4 w-4" />
              Zurück
            </Link>
          }
        />
        {vorlagen.length === 0 ? (
          <EmptyState
            icon={LayoutTemplate}
            title="Noch keine Vorlagen"
            description="Legen Sie zuerst eine Vorlage an oder speichern Sie eine bestehende Veranstaltung als Vorlage."
            action={
              <Link href="/veranstaltungen/vorlagen/neu" className="btn btn-primary">
                Neue Vorlage
              </Link>
            }
          />
        ) : (
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {vorlagen.map((vorlage) => {
              const elemente = zaehleVorlagenElemente(vorlage);
              return (
                <Link key={vorlage.id} href={`/veranstaltungen/aus-vorlage?vorlageId=${vorlage.id}`} className="block">
                  <Card className="flex h-full flex-col p-5 transition hover:border-line-strong">
                    <p className="font-display font-semibold tracking-tight text-ink">{vorlage.name}</p>
                    <p className="mt-1">
                      <Badge tone={vorlage.kunde ? "accent" : "neutral"}>{vorlage.kunde?.name ?? "Allgemein"}</Badge>
                    </p>
                    <p className="mt-3 text-xs text-muted">
                      {elemente.dienstleister} Dienstleister · {elemente.aufgaben} Aufgaben · {elemente.termine} Termine
                    </p>
                    <p className="mt-auto pt-3 text-sm tabular-nums text-ink-soft">
                      Richtwert {formatCents(vorlage.budgetRichtwertCent)}
                    </p>
                  </Card>
                </Link>
              );
            })}
          </div>
        )}
      </div>
    );
  }

  const [vorlage, kunden, dienstleister] = await Promise.all([
    prisma.veranstaltungVorlage.findUnique({
      where: { id: vorlageId },
      include: {
        dienstleister: { orderBy: { reihenfolge: "asc" } },
        aufgaben: { orderBy: { reihenfolge: "asc" } },
        termine: { orderBy: { reihenfolge: "asc" } },
      },
    }),
    prisma.kunde.findMany({ orderBy: { name: "asc" }, select: { id: true, name: true } }),
    prisma.dienstleister.findMany({ orderBy: { firma: "asc" }, select: { id: true, firma: true } }),
  ]);

  if (!vorlage) {
    return (
      <div>
        <PageHeader eyebrow="Neu" title="Vorlage nicht gefunden" actions={<Link href="/veranstaltungen/aus-vorlage" className="btn btn-ghost"><ArrowLeft className="h-4 w-4" />Zurück</Link>} />
        <EmptyState icon={LayoutTemplate} title="Vorlage nicht gefunden" description="Die gewählte Vorlage existiert nicht mehr." action={<Link href="/veranstaltungen/aus-vorlage" className="btn btn-primary">Andere Vorlage wählen</Link>} />
      </div>
    );
  }

  return (
    <div>
      <PageHeader
        eyebrow="Neu"
        title="Veranstaltung aus Vorlage"
        description={`Vorlage: ${vorlage.name}`}
        actions={
          <Link href="/veranstaltungen/aus-vorlage" className="btn btn-ghost">
            <ArrowLeft className="h-4 w-4" />
            Andere Vorlage
          </Link>
        }
      />
      <Card className="p-6">
        <AusVorlageForm
          action={createVeranstaltungAusVorlage}
          initial={emptyFormState}
          kunden={kunden}
          dienstleister={dienstleister}
          vorlage={{
            id: vorlage.id,
            name: vorlage.name,
            kundeId: vorlage.kundeId,
            art: vorlage.art,
            typischeTeilnehmerzahl: vorlage.typischeTeilnehmerzahl,
            typischerOrt: vorlage.typischerOrt,
            budgetRichtwertCent: vorlage.budgetRichtwertCent,
            dienstleister: vorlage.dienstleister.map((position) => ({
              id: position.id,
              leistung: position.leistung,
              richtwertCent: position.richtwertCent,
              dienstleisterId: position.dienstleisterId,
              dienstleisterFirma: position.dienstleisterFirma,
            })),
            aufgaben: vorlage.aufgaben.map((aufgabe) => ({
              id: aufgabe.id,
              bezeichnung: aufgabe.bezeichnung,
              faelligkeitVersatzTage: aufgabe.faelligkeitVersatzTage,
            })),
            termine: vorlage.termine.map((termin) => ({
              id: termin.id,
              bezeichnung: termin.bezeichnung,
              datumVersatzTage: termin.datumVersatzTage,
            })),
          }}
          formToken={randomUUID()}
        />
      </Card>
    </div>
  );
}

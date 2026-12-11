import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Card, CardHeader, PageHeader } from "@/components/ui";
import { RechnungForm } from "@/components/rechnung-form";
import { updateRechnung } from "@/app/rechnungen/actions";
import { emptyFormState } from "@/lib/forms";
import { formatDate, toDateInput } from "@/lib/format";
import { centsToInput } from "@/lib/money";

export const dynamic = "force-dynamic";

export default async function RechnungBearbeitenPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const rechnung = await prisma.rechnung.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      veranstaltungId: true,
      buchungId: true,
      richtung: true,
      art: true,
      rechnungsnummer: true,
      betragCent: true,
      rechnungsdatum: true,
      versandAm: true,
      eingangAm: true,
      faelligkeit: true,
      beschreibung: true,
    },
  });
  if (!rechnung) notFound();
  if (rechnung.status !== "ENTWURF") {
    return (
      <div>
        <PageHeader eyebrow="Rechnung" title="Nur Entwürfe bearbeitbar" />
        <p className="text-sm text-ink-soft">
          Festgeschriebene Rechnungen sind geschützt und können nicht mehr bearbeitet werden.{" "}
          <Link href={`/rechnungen/${rechnung.id}`} className="font-medium text-brand-strong hover:underline">
            Zur Rechnung
          </Link>
        </p>
      </div>
    );
  }

  const [veranstaltungenRoh, buchungenRoh, fakturiertRoh] = await Promise.all([
    prisma.veranstaltung.findMany({
      orderBy: { bezeichnung: "asc" },
      select: { id: true, bezeichnung: true, datum: true, budgetCent: true },
    }),
    prisma.buchung.findMany({
      orderBy: { erstelltAm: "desc" },
      select: {
        id: true,
        leistung: true,
        veranstaltung: { select: { id: true, bezeichnung: true } },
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
  const action = updateRechnung.bind(null, rechnung.id);

  return (
    <div>
      <PageHeader
        eyebrow="Rechnung bearbeiten"
        title="Rechnungsentwurf"
        actions={
          <Link href={`/rechnungen/${rechnung.id}`} className="btn btn-ghost">
            <ArrowLeft className="h-4 w-4" />
            Zurück
          </Link>
        }
      />
      <Card className="p-6">
        <CardHeader title="Rechnungsdaten" description="Pflichtfelder sind markiert." />
        <div className="mt-6">
          <RechnungForm
            action={action}
            initial={emptyFormState}
            werte={{
              veranstaltungId: rechnung.veranstaltungId,
              buchungId: rechnung.buchungId ?? "",
              richtung: rechnung.richtung,
              art: rechnung.art,
              rechnungsnummer: rechnung.rechnungsnummer ?? "",
              betrag: centsToInput(rechnung.betragCent),
              rechnungsdatum: toDateInput(rechnung.rechnungsdatum),
              versandAm: toDateInput(rechnung.versandAm),
              eingangAm: toDateInput(rechnung.eingangAm),
              faelligkeit: toDateInput(rechnung.faelligkeit),
              beschreibung: rechnung.beschreibung ?? "",
            }}
            veranstaltungen={veranstaltungenRoh.map((e) => ({
              id: e.id,
              label: `${e.bezeichnung}${e.datum ? ` (${formatDate(e.datum)})` : ""}`,
              auftragswertCent: e.budgetCent,
              fakturiertCent: fakturiertCent.get(e.id) ?? 0,
            }))}
            buchungen={buchungenRoh.map((e) => ({
              id: e.id,
              veranstaltungId: e.veranstaltung.id,
              label: `${e.veranstaltung.bezeichnung} – ${e.dienstleister.firma}: ${e.leistung}`,
            }))}
            zurueck={`/rechnungen/${rechnung.id}`}
            abbrechenHref={`/rechnungen/${rechnung.id}`}
            submitLabel="Änderungen speichern"
          />
        </div>
      </Card>
    </div>
  );
}

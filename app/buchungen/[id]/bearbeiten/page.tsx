import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, FileSignature, History, Plus } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Badge, Card, CardHeader, PageHeader } from "@/components/ui";
import { DeleteButton } from "@/components/delete-button";
import { BuchungForm } from "@/components/buchung-form";
import { deleteBuchung, updateBuchung } from "@/app/buchungen/actions";
import { buchungToFormState } from "@/lib/mappers";
import { ladeAnzahlungsuebersicht } from "@/lib/anzahlung";
import { ladeBudgetuebersicht } from "@/lib/budget";
import { BUCHUNGSSTATUS, optionLabel, optionTone } from "@/lib/options";
import { formatDateTime } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function BuchungBearbeitenPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const [buchung, dienstleister] = await Promise.all([
    prisma.buchung.findUnique({
      where: { id },
      include: {
        veranstaltung: { select: { id: true, bezeichnung: true } },
        statusHistorie: { orderBy: { zeitpunkt: "asc" } },
        vertraege: { select: { id: true, bezeichnung: true, status: true }, orderBy: { erstelltAm: "desc" } },
      },
    }),
    prisma.dienstleister.findMany({ orderBy: { firma: "asc" }, select: { id: true, firma: true } }),
  ]);

  if (!buchung) notFound();

  const uebersicht = await ladeAnzahlungsuebersicht(buchung.veranstaltungId);
  const budget = await ladeBudgetuebersicht(buchung.veranstaltungId, { ausserBuchungId: buchung.id });

  return (
    <div>
      <PageHeader
        eyebrow="Buchung bearbeiten"
        title={buchung.veranstaltung.bezeichnung}
        description="Leistung, geplante Kosten und Status der Dienstleisterbuchung anpassen."
        actions={
          <>
            <Link href={`/veranstaltungen/${buchung.veranstaltung.id}?tab=buchungen`} className="btn btn-ghost">
              <ArrowLeft className="h-4 w-4" />
              Zurück
            </Link>
            <DeleteButton
              action={deleteBuchung}
              id={buchung.id}
              message="Diese Buchung wirklich löschen? Dies kann nicht rückgängig gemacht werden."
            />
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <Card className="p-6 lg:col-span-2">
          <BuchungForm
            action={updateBuchung.bind(null, buchung.id)}
            initial={buchungToFormState(buchung)}
            dienstleister={dienstleister}
            veranstaltungId={buchung.veranstaltungId}
            zeigeStatus
            darfBestaetigen={uebersicht.freigegeben}
            sperrgrund={uebersicht.sperrgrund}
            budget={{ budgetCent: budget.budgetCent, verbindlichCent: budget.verbindlichCent }}
            vertraege={buchung.vertraege}
            buchungId={buchung.id}
            submitLabel="Änderungen speichern"
          />
        </Card>

        <Card className="lg:col-span-1">
          <CardHeader
            title={
              <span className="flex items-center gap-2">
                <FileSignature className="h-4 w-4 text-muted" />
                Verträge dieser Buchung
              </span>
            }
            description="Dienstleisterverträge und Nachträge."
            actions={
              <Link href={`/vertraege/neu?buchungId=${buchung.id}`} className="btn btn-ghost px-2.5 py-1.5 text-xs">
                <Plus className="h-3.5 w-3.5" />
                Anlegen
              </Link>
            }
          />
          {buchung.vertraege.length === 0 ? (
            <p className="px-5 py-4 text-sm text-ink-soft">Noch kein Vertrag hinterlegt.</p>
          ) : (
            <ul className="divide-y divide-line">
              {buchung.vertraege.map((vertrag) => (
                <li key={vertrag.id} className="px-5 py-3.5">
                  <Link href={`/vertraege/${vertrag.id}`} className="text-sm font-medium text-ink hover:text-brand-strong">
                    {vertrag.bezeichnung}
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>

        <Card className="lg:col-span-1">
          <CardHeader
            title={
              <span className="flex items-center gap-2">
                <History className="h-4 w-4 text-muted" />
                Statushistorie
              </span>
            }
            description="Jeder Statuswechsel mit Zeitpunkt."
          />
          <ol className="divide-y divide-line">
            {buchung.statusHistorie.map((ereignis) => (
              <li key={ereignis.id} className="flex items-center justify-between gap-3 px-5 py-3.5">
                <div>
                  <Badge tone={optionTone(BUCHUNGSSTATUS, ereignis.status)}>
                    {optionLabel(BUCHUNGSSTATUS, ereignis.status)}
                  </Badge>
                  {ereignis.notiz ? <p className="mt-1 text-xs text-ink-soft">{ereignis.notiz}</p> : null}
                </div>
                <span className="text-xs tabular-nums text-muted">{formatDateTime(ereignis.zeitpunkt)}</span>
              </li>
            ))}
          </ol>
        </Card>
      </div>
    </div>
  );
}

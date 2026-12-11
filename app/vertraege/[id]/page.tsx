import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, FileSignature, History, Pencil, Replace } from "lucide-react";
import { Badge, Card, CardHeader, DetailItem, PageHeader } from "@/components/ui";
import { DeleteButton } from "@/components/delete-button";
import { VertragDokumente } from "@/components/vertrag-dokumente";
import { NachtragBereich } from "@/components/nachtrag-bereich";
import { StornoBereich } from "@/components/storno-bereich";
import { deleteVertrag } from "@/app/vertraege/actions";
import { ladeVertragDetail, istVertragGeschuetzt, berechneVertragskennzahlen } from "@/lib/vertraege";
import { VERTRAGSSTATUS, optionLabel, optionTone } from "@/lib/options";
import { VERBINDLICHE_KOSTEN_STATUS } from "@/lib/budget";
import { formatCents } from "@/lib/money";
import { formatDate, formatDateTime } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function VertragDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const vertrag = await ladeVertragDetail(id);
  if (!vertrag) notFound();

  const werte = berechneVertragskennzahlen({
    urspruenglichCent: vertrag.urspruenglichCent,
    bestaetigtCent: vertrag.buchung.bestaetigtCent,
    nachtraege: vertrag.nachtraege,
    dokumente: vertrag.dokumente,
  });
  const zurueck = `/vertraege/${vertrag.id}`;
  const darfBearbeiten = !istVertragGeschuetzt(vertrag.status);
  const unterzeichnet = vertrag.status === "UNTERSCHRIEBEN";
  const buchungVerbindlich = (VERBINDLICHE_KOSTEN_STATUS as readonly string[]).includes(vertrag.buchung.status);
  const zahlungKlaeren = vertrag.buchung.status === "BEZAHLT" && werte.verbindlichDeltaCent !== 0;
  const differenzCent = werte.verbindlichDeltaCent;

  return (
    <div>
      <PageHeader
        eyebrow="Vertrag"
        title={vertrag.bezeichnung}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone={optionTone(VERTRAGSSTATUS, vertrag.status)}>{optionLabel(VERTRAGSSTATUS, vertrag.status)}</Badge>
            <span>{vertrag.buchung.dienstleister.firma}</span>
            <span aria-hidden>·</span>
            <Link href={`/veranstaltungen/${vertrag.buchung.veranstaltung.id}?tab=vertraege`} className="font-medium text-brand-strong hover:underline">
              {vertrag.buchung.veranstaltung.bezeichnung}
            </Link>
          </span>
        }
        actions={
          <>
            <Link href="/vertraege" className="btn btn-ghost">
              <ArrowLeft className="h-4 w-4" />
              Zurück
            </Link>
            {darfBearbeiten ? (
              <Link href={`/vertraege/${vertrag.id}/bearbeiten`} className="btn btn-secondary">
                <Pencil className="h-4 w-4" />
                Bearbeiten
              </Link>
            ) : (
              <Link
                href={`/vertraege/neu?buchungId=${vertrag.buchung.id}&ersetztVertragId=${vertrag.id}`}
                className="btn btn-secondary"
              >
                <Replace className="h-4 w-4" />
                Ersetzen
              </Link>
            )}
            {vertrag.status === "ENTWURF" ? (
              <DeleteButton
                action={deleteVertrag}
                id={vertrag.id}
                message="Diesen Entwurf wirklich löschen? Zugehörige Dokumente und unverbindliche Nachträge werden ebenfalls entfernt."
                extraFelder={{ zurueck }}
              />
            ) : null}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card>
            <CardHeader title="Vertragsinformationen" />
            <dl className="grid grid-cols-2 gap-5 px-5 py-5 sm:grid-cols-3">
              <DetailItem label="Vertragsreferenz">{vertrag.referenz ?? "—"}</DetailItem>
              <DetailItem label="Vertragsdatum">{formatDate(vertrag.vertragsdatum)}</DetailItem>
              <DetailItem label="Unterzeichnungsdatum">{formatDate(vertrag.unterzeichnungsdatum)}</DetailItem>
              <DetailItem label="Leistung">{vertrag.buchung.leistung}</DetailItem>
              <DetailItem label="Dienstleister">{vertrag.buchung.dienstleister.firma}</DetailItem>
              <DetailItem label="Veranstaltung">{vertrag.buchung.veranstaltung.bezeichnung}</DetailItem>
              {vertrag.beschreibung ? (
                <div className="col-span-2 sm:col-span-3">
                  <DetailItem label="Beschreibung">{vertrag.beschreibung}</DetailItem>
                </div>
              ) : null}
            </dl>
          </Card>

          <Card>
            <CardHeader title="Vertragswerte" description="Ursprünglicher und aktueller Wert getrennt dargestellt." />
            <dl className="grid grid-cols-2 gap-5 px-5 py-5 sm:grid-cols-3">
              <DetailItem label="Ursprünglicher Vertragswert">
                <span className="tabular-nums">{formatCents(werte.urspruenglichCent)}</span>
              </DetailItem>
              <DetailItem label="Bestätigte Nachträge">
                <span className={`tabular-nums ${werte.verbindlichDeltaCent > 0 ? "text-danger-ink" : werte.verbindlichDeltaCent < 0 ? "text-ok-ink" : ""}`}>
                  {werte.verbindlichDeltaCent > 0 ? "+" : ""}
                  {formatCents(werte.verbindlichDeltaCent)}
                </span>
              </DetailItem>
              <DetailItem label="Aktueller Vertragswert">
                <span className="font-display text-base font-semibold tabular-nums text-ink">{formatCents(werte.aktuellCent)}</span>
              </DetailItem>
            </dl>
            {werte.unverbindlichDeltaCent !== 0 ? (
              <p className="border-t border-line px-5 py-3 text-xs text-ink-soft">
                Unverbindliche Nachträge (nur Prognose):{" "}
                <span className="tabular-nums">{werte.unverbindlichDeltaCent > 0 ? "+" : ""}{formatCents(werte.unverbindlichDeltaCent)}</span>
              </p>
            ) : null}
          </Card>

          {zahlungKlaeren ? (
            <div className="flex items-start gap-3 rounded-[var(--radius-card)] border border-warn-line bg-warn-soft px-5 py-4 text-sm text-warn-ink">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
              <div>
                <p className="font-medium">Der Zahlungsausgleich für diesen Nachtrag ist noch zu klären.</p>
                <p className="mt-1 text-xs leading-relaxed">
                  Die Buchung ist als bezahlt erfasst ({formatCents(vertrag.buchung.bestaetigtCent)}). Der aktuelle
                  Vertragswert weicht um <span className="tabular-nums">{formatCents(Math.abs(differenzCent))}</span> ab.
                  Die Rechnungs- und Zahlungsabwicklung erfolgt zu einem späteren Zeitpunkt.
                </p>
              </div>
            </div>
          ) : null}

          <Card>
            <CardHeader title="Dokumente" description="PDF-Uploads und externe Verweise." />
            <div className="px-5 py-5">
              <VertragDokumente
                dokumente={vertrag.dokumente}
                vertragId={vertrag.id}
                zurueck={zurueck}
                darfLoeschen={!istVertragGeschuetzt(vertrag.status)}
              />
            </div>
          </Card>

          <Card>
            <CardHeader title="Nachträge" description="Änderungen der Vereinbarung mit finanzieller Wirkung." />
            <div className="px-5 py-5">
              <NachtragBereich
                vertragId={vertrag.id}
                nachtraege={vertrag.nachtraege}
                zurueck={zurueck}
                buchungVerbindlich={buchungVerbindlich}
                vertragUnterzeichnet={unterzeichnet}
              />
            </div>
          </Card>

          <Card>
            <CardHeader title="Stornobedingungen" description="Vereinbarte Bedingungen – keine rechtliche Bewertung." />
            <div className="flex flex-col gap-4 px-5 py-5">
              {vertrag.stornobedingungen ? (
                <p className="rounded-xl border border-line bg-surface-inset px-4 py-3 text-sm text-ink-soft">
                  {vertrag.stornobedingungen}
                </p>
              ) : null}
              <StornoBereich
                vertragId={vertrag.id}
                stufen={vertrag.stornoStufen}
                zurueck={zurueck}
                darfBearbeiten={darfBearbeiten}
              />
              <p className="text-xs text-muted">
                Vertragliche Stornofristen sind vom Vendor-Cutoff (21 Tage) zu unterscheiden.
              </p>
            </div>
          </Card>
        </div>

        <div className="flex flex-col gap-6 lg:col-span-1">
          <Card>
            <CardHeader
              title={
                <span className="flex items-center gap-2">
                  <History className="h-4 w-4 text-muted" />
                  Historie
                </span>
              }
            />
            <dl className="flex flex-col gap-4 px-5 py-5">
              <DetailItem label="Erstellt">{formatDateTime(vertrag.erstelltAm)}</DetailItem>
              <DetailItem label="Zuletzt geändert">{formatDateTime(vertrag.geaendertAm)}</DetailItem>
              {vertrag.ersetzt ? (
                <DetailItem label="Ersetzt">
                  <Link href={`/vertraege/${vertrag.ersetzt.id}`} className="text-brand-strong hover:underline">
                    {vertrag.ersetzt.bezeichnung}
                  </Link>
                </DetailItem>
              ) : null}
              {vertrag.ersetztDurch ? (
                <DetailItem label="Ersetzt durch">
                  <Link href={`/vertraege/${vertrag.ersetztDurch.id}`} className="text-brand-strong hover:underline">
                    {vertrag.ersetztDurch.bezeichnung}
                  </Link>
                </DetailItem>
              ) : null}
              {vertrag.buchung.bestaetigenderVertragId === vertrag.id ? (
                <DetailItem label="Bestätigungsgrundlage">
                  <span className="inline-flex items-center gap-1.5 text-ok-ink">
                    <FileSignature className="h-3.5 w-3.5" />
                    Dieser Vertrag bestätigt die Buchung
                  </span>
                </DetailItem>
              ) : null}
            </dl>
          </Card>
        </div>
      </div>
    </div>
  );
}

import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, Info, Pencil, Receipt } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Badge, Card, CardHeader, DetailItem, PageHeader } from "@/components/ui";
import { DeleteButton } from "@/components/delete-button";
import { RechnungZahlungen, RechnungAnzahlungen } from "@/components/rechnung-zahlungen";
import { RechnungDokumente } from "@/components/rechnung-dokumente";
import { RechnungVersandForm } from "@/components/rechnung-versand-form";
import { deleteRechnung, festschreibenRechnung } from "@/app/rechnungen/actions";
import { berechneRechnungsKennzahlen, ladeRechnungDetail } from "@/lib/rechnungen";
import { restrechnungsStichtag } from "@/lib/br05";
import { RECHNUNGSART, RECHNUNGSRICHTUNG, RECHNUNGSSTATUS, ZAHLUNGSSTATUS_OPTIONEN, optionLabel, optionTone } from "@/lib/options";
import { formatCents } from "@/lib/money";
import { formatDate, formatDateTime, kalenderTageZwischen } from "@/lib/format";

export const dynamic = "force-dynamic";

export default async function RechnungDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ fehler?: string }>;
}) {
  const { id } = await params;
  const { fehler } = await searchParams;
  const rechnung = await ladeRechnungDetail(id);
  if (!rechnung) notFound();

  const kennzahlen = berechneRechnungsKennzahlen(rechnung);
  const zurueck = `/rechnungen/${rechnung.id}`;
  const istEntwurf = rechnung.status === "ENTWURF";
  const istAnzahlung = rechnung.art === "ANZAHLUNG";
  const gegenpartei =
    rechnung.richtung === "AUSGANG" ? rechnung.veranstaltung.kunde.name : rechnung.buchung?.dienstleister.firma ?? "—";

  const [verknuepfteAnzahlungen, offeneAnzahlungen] = istAnzahlung
    ? await Promise.all([
        prisma.anzahlung.findMany({
          where: { rechnungId: rechnung.id },
          orderBy: [{ eingangAm: "asc" }],
          select: { id: true, betragCent: true, eingangAm: true, notiz: true },
        }),
        prisma.anzahlung.findMany({
          where: { veranstaltungId: rechnung.veranstaltung.id, rechnungId: null },
          orderBy: [{ eingangAm: "asc" }],
          select: { id: true, betragCent: true, eingangAm: true, notiz: true },
        }),
      ])
    : [[], []];

  // BR05-Hinweis nur für Restrechnungen.
  const restFrist =
    rechnung.art === "REST" && rechnung.richtung === "AUSGANG" && rechnung.veranstaltung.datum
      ? (() => {
          const stichtag = restrechnungsStichtag(rechnung.veranstaltung.datum as Date);
          const versand = rechnung.versandAm ? new Date(rechnung.versandAm) : null;
          const fristgerecht = versand ? kalenderTageZwischen(versand, stichtag) <= 0 : false;
          return { stichtag, versand, fristgerecht };
        })()
      : null;

  return (
    <div>
      <PageHeader
        eyebrow="Rechnung"
        title={rechnung.rechnungsnummer || optionLabel(RECHNUNGSART, rechnung.art)}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone={optionTone(RECHNUNGSRICHTUNG, rechnung.richtung)}>{optionLabel(RECHNUNGSRICHTUNG, rechnung.richtung)}</Badge>
            <Badge tone={optionTone(RECHNUNGSART, rechnung.art)}>{optionLabel(RECHNUNGSART, rechnung.art)}</Badge>
            <Badge tone={istEntwurf ? "neutral" : "success"}>{optionLabel(RECHNUNGSSTATUS, rechnung.status)}</Badge>
            <Badge tone={optionTone(ZAHLUNGSSTATUS_OPTIONEN, kennzahlen.status)}>{optionLabel(ZAHLUNGSSTATUS_OPTIONEN, kennzahlen.status)}</Badge>
            {kennzahlen.ueberfaellig ? <Badge tone="danger">Überfällig</Badge> : null}
            <span aria-hidden>·</span>
            <Link href={`/veranstaltungen/${rechnung.veranstaltung.id}?tab=finanzen`} className="font-medium text-brand-strong hover:underline">
              {rechnung.veranstaltung.bezeichnung}
            </Link>
          </span>
        }
        actions={
          <>
            <Link href="/rechnungen" className="btn btn-ghost">
              <ArrowLeft className="h-4 w-4" />
              Zurück
            </Link>
            {istEntwurf ? (
              <>
                <Link href={`/rechnungen/${rechnung.id}/bearbeiten`} className="btn btn-secondary">
                  <Pencil className="h-4 w-4" />
                  Bearbeiten
                </Link>
                <form action={festschreibenRechnung}>
                  <input type="hidden" name="id" value={rechnung.id} />
                  <input type="hidden" name="zurueck" value={zurueck} />
                  <button type="submit" className="btn btn-primary">
                    Festschreiben
                  </button>
                </form>
                <DeleteButton
                  action={deleteRechnung}
                  id={rechnung.id}
                  message="Diesen Rechnungsentwurf wirklich löschen? Dies kann nicht rückgängig gemacht werden."
                />
              </>
            ) : null}
          </>
        }
      />

      {fehler === "geschuetzt" ? (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-warn-line bg-warn-soft px-4 py-3 text-sm text-warn-ink">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>Festgeschriebene Rechnungen sind vor Löschung geschützt.</p>
        </div>
      ) : null}

      {kennzahlen.ueberzahltCent > 0 ? (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-warn-line bg-warn-soft px-4 py-3 text-sm text-warn-ink">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>Diese Rechnung ist um {formatCents(kennzahlen.ueberzahltCent)} überzahlt.</p>
        </div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card>
            <CardHeader title="Rechnungsinformationen" />
            <dl className="grid grid-cols-2 gap-5 px-5 py-5 sm:grid-cols-3">
              <DetailItem label="Rechnungsnummer">{rechnung.rechnungsnummer ?? "—"}</DetailItem>
              <DetailItem label="Richtung">{optionLabel(RECHNUNGSRICHTUNG, rechnung.richtung)}</DetailItem>
              <DetailItem label="Art">{optionLabel(RECHNUNGSART, rechnung.art)}</DetailItem>
              <DetailItem label={rechnung.richtung === "AUSGANG" ? "Kunde" : "Dienstleister"}>{gegenpartei}</DetailItem>
              <DetailItem label="Rechnungsdatum">{formatDate(rechnung.rechnungsdatum)}</DetailItem>
              <DetailItem label="Fälligkeit">{formatDate(rechnung.faelligkeit)}</DetailItem>
              <DetailItem label="Versanddatum">
                {rechnung.richtung === "AUSGANG" ? formatDate(rechnung.versandAm) : "—"}
              </DetailItem>
              <DetailItem label="Eingangsdatum">
                {rechnung.richtung === "EINGANG" ? formatDate(rechnung.eingangAm) : "—"}
              </DetailItem>
              <DetailItem label="Zahlungsdatum">{formatDate(kennzahlen.zahlungsdatum)}</DetailItem>
            </dl>
            {rechnung.beschreibung ? (
              <p className="border-t border-line px-5 py-4 text-sm text-ink-soft">{rechnung.beschreibung}</p>
            ) : null}
          </Card>

          <Card>
            <CardHeader title={istAnzahlung ? "Anzahlungen" : "Zahlungen"} description="Tatsächlich erfasste Zahlungen" />
            <div className="p-5">
              {istAnzahlung ? (
                <RechnungAnzahlungen
                  rechnungId={rechnung.id}
                  verknuepfte={verknuepfteAnzahlungen}
                  offene={offeneAnzahlungen}
                  zurueck={zurueck}
                />
              ) : istEntwurf ? (
                <p className="rounded-xl border border-dashed border-line bg-surface-inset px-4 py-3 text-sm text-muted">
                  Zahlungen können erst nach dem Festschreiben erfasst werden.
                </p>
              ) : (
                <RechnungZahlungen
                  rechnungId={rechnung.id}
                  zahlungen={rechnung.zahlungen}
                  formToken={randomUUID()}
                  zurueck={zurueck}
                />
              )}
            </div>
          </Card>

          <Card>
            <CardHeader title="Dokumente" description="PDF-Upload (max. 10 MB) oder externer Verweis" />
            <div className="p-5">
              <RechnungDokumente
                dokumente={rechnung.dokumente}
                zurueck={zurueck}
                rechnungId={rechnung.id}
                darfLoeschen
              />
            </div>
          </Card>
        </div>

        <div className="flex flex-col gap-6">
          <Card>
            <CardHeader title="Beträge" />
            <dl className="grid grid-cols-2 gap-5 px-5 py-5">
              <DetailItem label="Rechnungsbetrag">
                <span className="tabular-nums">{formatCents(kennzahlen.betragCent)}</span>
              </DetailItem>
              <DetailItem label="Bezahlt">
                <span className="tabular-nums">{formatCents(kennzahlen.bezahltCent)}</span>
              </DetailItem>
              <DetailItem label="Offen">
                <span className="tabular-nums">{formatCents(kennzahlen.offenCent)}</span>
              </DetailItem>
              <DetailItem label="Status">{optionLabel(ZAHLUNGSSTATUS_OPTIONEN, kennzahlen.status)}</DetailItem>
            </dl>
          </Card>

          {rechnung.status === "FESTGESCHRIEBEN" && rechnung.richtung === "AUSGANG" ? (
            <Card>
              <CardHeader title="Versand" description="Tatsächlicher Versand der Rechnung" />
              <div className="p-5">
                {rechnung.versandAm ? (
                  <p className="text-sm text-ink">
                    Versendet am <span className="tabular-nums">{formatDate(rechnung.versandAm)}</span>
                  </p>
                ) : (
                  <p className="mb-3 text-sm text-warn-ink">Noch nicht als versendet dokumentiert.</p>
                )}
                <RechnungVersandForm rechnungId={rechnung.id} />
              </div>
            </Card>
          ) : null}

          {restFrist ? (
            <Card>
              <CardHeader title="Restrechnungsfrist (BR05)" />
              <div className="p-5 text-sm">
                <p className="text-ink-soft">
                  Spätestens zu versenden bis <span className="tabular-nums">{formatDate(restFrist.stichtag)}</span> (14 Tage vor der
                  Veranstaltung).
                </p>
                {restFrist.versand ? (
                  <p className={restFrist.fristgerecht ? "mt-2 text-ok-ink" : "mt-2 text-warn-ink"}>
                    {restFrist.fristgerecht ? "Fristgerecht versendet." : "Verspätet versendet."}
                  </p>
                ) : (
                  <p className="mt-2 text-warn-ink">Versand noch nicht dokumentiert.</p>
                )}
              </div>
            </Card>
          ) : null}

          <Card>
            <CardHeader title="Historie" />
            <div className="p-5">
              {rechnung.ereignisse.length === 0 ? (
                <p className="text-sm text-muted">Keine Einträge.</p>
              ) : (
                <ul className="flex flex-col gap-3 text-sm">
                  {rechnung.ereignisse.map((ereignis) => (
                    <li key={ereignis.id} className="flex items-start gap-2">
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-muted" />
                      <div>
                        <p className="font-medium text-ink">{ereignis.aktion}</p>
                        <p className="text-xs text-muted">
                          {formatDateTime(ereignis.zeitpunkt)}
                          {ereignis.notiz ? ` · ${ereignis.notiz}` : ""}
                        </p>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </Card>

          <Card>
            <div className="flex items-center gap-3 p-5">
              <Receipt className="h-5 w-5 text-brand-strong" />
              <p className="text-xs leading-relaxed text-ink-soft">
                Rechnungsentwürfe zählen nicht als Forderung oder Verbindlichkeit. Rechnungsbeträge erzeugen keine
                zusätzlichen verbindlichen Buchungskosten.
              </p>
            </div>
          </Card>
        </div>
      </div>
    </div>
  );
}

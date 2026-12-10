import Link from "next/link";
import { AlertTriangle, CalendarClock, CheckCircle2, Info, Pencil, ShieldAlert } from "lucide-react";
import { Badge, Card, CardHeader, DetailItem } from "@/components/ui";
import { formatDate, formatDateTime } from "@/lib/format";
import { BUCHUNGSSTATUS, optionLabel, optionTone } from "@/lib/options";
import {
  cutoffStatusLabel,
  cutoffStatusTone,
  type VendorCutoffUebersicht,
} from "@/lib/cutoff";
import { RisikoakzeptanzForm, ZuruecknehmenButton } from "@/components/risikoakzeptanz-controls";
import { createRisikoakzeptanz, zuruecknehmenRisikoakzeptanz } from "@/app/buchungen/actions";

function verbleibendeZeitText(uebersicht: VendorCutoffUebersicht): string {
  if (uebersicht.verbleibendeTage === null) return "—";
  if (uebersicht.verbleibendeTage > 0) return `${uebersicht.verbleibendeTage} Tage`;
  if (uebersicht.verbleibendeTage === 0) return "heute erreicht";
  return `überschritten seit ${Math.abs(uebersicht.verbleibendeTage)} Tagen`;
}

const HINWEIS: Record<VendorCutoffUebersicht["status"], { tone: "info" | "warning" | "danger" | "success" | "neutral"; text: string }> = {
  KEINE_ERFASST: {
    tone: "neutral",
    text: "Es sind noch keine Dienstleister erfasst. Es ist nicht bekannt, welche Dienstleister benötigt werden – eine Aussage über die Vollständigkeit ist daher nicht möglich.",
  },
  KEIN_DATUM: {
    tone: "neutral",
    text: "Für diese Veranstaltung ist kein Datum hinterlegt. Die Buchungsfrist kann daher nicht berechnet werden.",
  },
  INAKTIV: {
    tone: "neutral",
    text: "Abgesagte, abgeschlossene oder vergangene Veranstaltungen werden nicht aktiv überwacht.",
  },
  KEINE_OFFENEN: {
    tone: "success",
    text: "Alle erfassten Dienstleisterbuchungen sind verbindlich bestätigt.",
  },
  OK: {
    tone: "info",
    text: "Es sind offene Buchungen erfasst, bis zur Buchungsfrist ist aber noch genügend Zeit.",
  },
  VORWARNUNG: {
    tone: "warning",
    text: "Die Buchungsfrist rückt näher. Bitte offene Buchungen verbindlich bestätigen, ersetzen oder das Risiko bewusst akzeptieren.",
  },
  HEUTE: {
    tone: "danger",
    text: "Die Buchungsfrist ist heute erreicht. Offene Buchungen sollten jetzt geklärt werden.",
  },
  UEBERSCHRITTEN: {
    tone: "danger",
    text: "Die Buchungsfrist ist überschritten. Verbindliche Buchungen sind weiterhin möglich, offene Buchungen sollten aber bewusst entschieden werden.",
  },
  RISIKO_AKZEPTIERT: {
    tone: "warning",
    text: "Alle offenen Buchungen sind bewusst als Risiko akzeptiert und bleiben unverbindlich. Das Restrisiko besteht weiter.",
  },
};

const HINWEIS_KLASSE: Record<string, string> = {
  neutral: "border-line bg-surface-muted/60 text-ink-soft",
  info: "border-sky-200 bg-sky-50 text-sky-900",
  success: "border-emerald-200 bg-emerald-50 text-emerald-900",
  warning: "border-amber-200 bg-amber-50 text-amber-900",
  danger: "border-red-200 bg-red-50 text-red-800",
};

/** Kompakte Kennzeichnung der Buchungsfrist fuer Liste und Dashboard. */
export function VendorCutoffBadge({ uebersicht }: { uebersicht: VendorCutoffUebersicht }) {
  return <Badge tone={cutoffStatusTone(uebersicht.status)}>{cutoffStatusLabel(uebersicht.status)}</Badge>;
}

export function VendorCutoffOverview({
  veranstaltungId,
  datum,
  uebersicht,
}: {
  veranstaltungId: string;
  datum: Date | null;
  uebersicht: VendorCutoffUebersicht;
}) {
  const hinweis = HINWEIS[uebersicht.status];
  const prozent =
    uebersicht.anzahlErfasst > 0
      ? Math.round((uebersicht.anzahlVerbindlich / uebersicht.anzahlErfasst) * 100)
      : 0;

  return (
    <Card className="mt-6 overflow-hidden">
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            <CalendarClock className="h-4 w-4 text-muted" />
            Dienstleister-Buchungsfrist
          </span>
        }
        description="21 Kalendertage vor der Veranstaltung sollen alle benötigten Dienstleister verbindlich bestätigt sein."
        actions={<Badge tone={cutoffStatusTone(uebersicht.status)}>{cutoffStatusLabel(uebersicht.status)}</Badge>}
      />

      <div className="grid gap-5 border-b border-line p-5 sm:grid-cols-2 lg:grid-cols-4">
        <DetailItem label="Veranstaltungsdatum">
          <span className="tabular-nums">{formatDate(datum)}</span>
        </DetailItem>
        <DetailItem label="Buchungsfrist">
          <span className="tabular-nums">{formatDate(uebersicht.cutoff)}</span>
        </DetailItem>
        <DetailItem label="Verbleibende Zeit">
          <span
            className={
              uebersicht.ueberschritten
                ? "tabular-nums font-medium text-red-700"
                : uebersicht.verbleibendeTage !== null && uebersicht.verbleibendeTage <= 7
                  ? "tabular-nums font-medium text-amber-800"
                  : "tabular-nums"
            }
          >
            {verbleibendeZeitText(uebersicht)}
          </span>
        </DetailItem>
        <DetailItem label="Buchungen (erfasst / verbindlich / offen)">
          <span className="tabular-nums">
            {uebersicht.anzahlErfasst} / {uebersicht.anzahlVerbindlich} / {uebersicht.anzahlOffen}
          </span>
        </DetailItem>
      </div>

      <div className="border-b border-line p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs font-medium uppercase tracking-wide text-muted">Verbindlich bestätigt</p>
          <p className="text-xs tabular-nums text-muted">
            {uebersicht.anzahlVerbindlich} von {uebersicht.anzahlErfasst} erfassten Buchungen
          </p>
        </div>
        <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-line">
          <div
            className={prozent >= 100 ? "h-full bg-emerald-500" : "h-full bg-accent"}
            style={{ width: `${prozent}%` }}
          />
        </div>
        {uebersicht.anzahlAkzeptiert > 0 ? (
          <p className="mt-2 text-xs text-amber-800">
            Davon {uebersicht.anzahlAkzeptiert} offene {uebersicht.anzahlAkzeptiert === 1 ? "Buchung" : "Buchungen"} mit
            bewusster Risikoakzeptanz.
          </p>
        ) : null}
      </div>

      <div className={`flex items-start gap-3 border-b border-line px-5 py-4 text-sm ${HINWEIS_KLASSE[hinweis.tone]}`}>
        {uebersicht.status === "KEINE_OFFENEN" ? (
          <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
        ) : uebersicht.status === "VORWARNUNG" || uebersicht.status === "RISIKO_AKZEPTIERT" ? (
          <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
        ) : uebersicht.status === "HEUTE" || uebersicht.status === "UEBERSCHRITTEN" ? (
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
        ) : (
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
        )}
        <p className="leading-relaxed">{hinweis.text}</p>
      </div>

      {uebersicht.offene.length > 0 ? (
        <div className="p-5">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">
            Offene Buchungen ({uebersicht.anzahlOffen})
          </p>
          <ul className="mt-3 space-y-3">
            {uebersicht.offene.map((buchung) => (
              <li key={buchung.id} className="rounded-xl border border-line bg-surface/70 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="font-medium text-ink">{buchung.dienstleister}</p>
                    <p className="text-sm text-ink-soft">{buchung.leistung}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge tone={optionTone(BUCHUNGSSTATUS, buchung.status)}>
                      {optionLabel(BUCHUNGSSTATUS, buchung.status)}
                    </Badge>
                    <Link
                      href={`/buchungen/${buchung.id}/bearbeiten`}
                      className="btn btn-secondary px-2.5 py-1 text-xs"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Buchung bearbeiten
                    </Link>
                  </div>
                </div>

                <p className="mt-2 text-xs leading-relaxed text-muted">
                  Über „Buchung bearbeiten“ können Sie den Dienstleister verbindlich bestätigen, ersetzen oder die
                  Buchung anpassen. Eine verbindliche Bestätigung setzt weiterhin die Anzahlung und den Vertragsnachweis
                  voraus.
                </p>

                {buchung.aktiveAkzeptanz ? (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2">
                    <div className="text-xs leading-relaxed text-amber-900">
                      <span className="font-semibold">Risiko bewusst akzeptiert</span> am{" "}
                      <span className="tabular-nums">{formatDateTime(buchung.aktiveAkzeptanz.zeitpunkt)}</span>
                      {buchung.aktiveAkzeptanz.begruendung ? ` · ${buchung.aktiveAkzeptanz.begruendung}` : ""}
                      <p className="mt-0.5">Die Buchung bleibt unverbindlich; das Risiko besteht weiter.</p>
                    </div>
                    <ZuruecknehmenButton
                      action={zuruecknehmenRisikoakzeptanz}
                      id={buchung.aktiveAkzeptanz.id}
                      message="Risikoentscheidung wirklich zurücknehmen? Die Buchung erscheint danach wieder als offener Handlungsbedarf."
                    />
                  </div>
                ) : (
                  <>
                    {buchung.abgelaufeneAkzeptanz ? (
                      <p className="mt-3 rounded-lg border border-line bg-surface-muted/60 px-3 py-2 text-xs leading-relaxed text-ink-soft">
                        Eine frühere Risikoakzeptanz vom{" "}
                        <span className="tabular-nums">{formatDateTime(buchung.abgelaufeneAkzeptanz.zeitpunkt)}</span> ist
                        nicht mehr gültig (Buchung oder Veranstaltungsdatum wurde geändert). Bitte erneut entscheiden.
                      </p>
                    ) : null}
                    <details className="mt-2">
                      <summary className="inline-flex cursor-pointer items-center gap-1.5 text-xs font-medium text-amber-800 hover:text-amber-900">
                        <ShieldAlert className="h-3.5 w-3.5" />
                        Risiko bewusst akzeptieren
                      </summary>
                      <RisikoakzeptanzForm action={createRisikoakzeptanz} buchungId={buchung.id} />
                    </details>
                  </>
                )}
              </li>
            ))}
          </ul>
        </div>
      ) : null}

      {uebersicht.status === "KEINE_ERFASST" ? (
        <div className="border-t border-line p-5">
          <Link
            href={`/veranstaltungen/${veranstaltungId}/dienstleister/neu`}
            className="btn btn-primary"
          >
            Dienstleister anfragen
          </Link>
        </div>
      ) : null}
    </Card>
  );
}

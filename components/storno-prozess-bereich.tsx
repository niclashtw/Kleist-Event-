import Link from "next/link";
import { AlertTriangle, ArrowRight, CheckCircle2, Info, ShieldAlert } from "lucide-react";
import { Badge, Card, CardHeader, EmptyState, ProgressBar, cn } from "@/components/ui";
import { AufgabeCheckbox } from "@/components/aufgabe-checkbox";
import { StornoBuchungForm } from "@/components/storno-buchung-form";
import { StornoPositionForm } from "@/components/storno-position-form";
import { erledigeAufgabe, oeffneAufgabe } from "@/app/aufgaben/actions";
import {
  STORNO_BUCHUNG_STATUS,
  STORNO_POSITION_RICHTUNG,
  STORNO_POSITION_STATUS,
  BUCHUNGSSTATUS,
  optionLabel,
  optionTone,
} from "@/lib/options";
import { centsToInput, formatCents } from "@/lib/money";
import { formatDate, formatDateTime, toDateInput } from "@/lib/format";
import { berechneChecklistenFortschritt, berechneStornoFinanzuebersicht, type StornoBuchungAnzeige } from "@/lib/storno";

type Prozess = {
  aktiv: {
    id: string;
    abgesagtAm: Date;
    erfasstAm: Date;
    grund: string;
    aufgaben: Array<{ id: string; bezeichnung: string; erledigt: boolean; beschreibung: string | null }>;
    buchungen: Array<{
      id: string;
      bearbeitungsstatus: string;
      kontaktAm: Date | null;
      geklaertAm: Date | null;
      vertragId: string | null;
      notiz: string | null;
      buchung: { id: string; leistung: string; status: string; dienstleister: { firma: string } };
    }>;
    positionen: Array<{
      id: string;
      richtung: string;
      status: string;
      betragCent: number;
      beschreibung: string | null;
      zeitpunkt: Date;
      buchung: { id: string; leistung: string } | null;
      rechnung: { id: string; rechnungsnummer: string | null; betragCent: number } | null;
    }>;
  } | null;
  historisch: Array<{ id: string; abgesagtAm: Date; erfasstAm: Date; grund: string; aufgehobenAm: Date | null }>;
};

export function StornoProzessBereich({
  veranstaltungId,
  veranstaltungsstatus,
  prozess,
  buchungen,
  rechnungen,
  vertraegeByBuchung,
  zurueck,
}: {
  veranstaltungId: string;
  veranstaltungsstatus: string;
  prozess: Prozess;
  buchungen: Array<{ id: string; label: string }>;
  rechnungen: Array<{ id: string; label: string }>;
  vertraegeByBuchung: Record<string, Array<{ id: string; bezeichnung: string; status: string }>>;
  zurueck: string;
}) {
  const aktiv = prozess.aktiv;

  if (!aktiv) {
    const abgesagt = veranstaltungsstatus === "ABGESAGT";
    return (
      <Card className="mt-6 overflow-hidden" testId="storno-bereich">
        <CardHeader
          title={
            <span className="flex items-center gap-2">
              {abgesagt ? <ShieldAlert className="h-4 w-4 text-danger-ink" /> : <Info className="h-4 w-4 text-muted" />}
              Stornierung
            </span>
          }
          description={
            abgesagt
              ? "Diese Veranstaltung ist als abgesagt markiert, aber noch nicht dokumentiert."
              : "Stornierungsprozess dieser Veranstaltung."
          }
        />
        <div className="p-5">
          {abgesagt ? (
            <div className="rounded-2xl border border-danger-line bg-danger-soft px-4 py-4 text-sm text-danger-ink">
              <p className="font-medium">Absage noch nicht dokumentiert</p>
              <p className="mt-1 leading-relaxed">
                Für diese Veranstaltung liegt noch kein Stornierungsvorgang mit Absagezeitpunkt, Absagegrund und
                Checkliste vor. Bitte dokumentieren Sie die Absage nachträglich, damit Stornokosten, offene Rechnungen
                und Rückzahlungen nachvollziehbar bearbeitet werden können.
              </p>
            </div>
          ) : (
            <EmptyState
              icon={ShieldAlert}
              title="Keine Absage dokumentiert"
              description="Eine Absage erfasst den tatsächlichen Absagezeitpunkt, den Grund, eine Stornierungscheckliste und die dienstleisterbezogene Bearbeitung. Verträge, Rechnungen und Zahlungen werden dabei nicht verändert."
            />
          )}
          <div className="mt-4 flex flex-wrap gap-2">
            <Link
              href={`/veranstaltungen/${veranstaltungId}/absagen?zurueck=${encodeURIComponent(zurueck)}`}
              className="btn btn-primary"
            >
              {abgesagt ? "Absage nachträglich dokumentieren" : "Veranstaltung absagen"}
            </Link>
          </div>
        </div>
        {prozess.historisch.length > 0 ? <HistorischeVorgaenge vorgaenge={prozess.historisch} /> : null}
      </Card>
    );
  }

  const fortschritt = berechneChecklistenFortschritt(aktiv.aufgaben);
  const finanz = berechneStornoFinanzuebersicht(aktiv.positionen);

  return (
    <Card className="mt-6 overflow-hidden" testId="storno-bereich">
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            <ShieldAlert className="h-4 w-4 text-danger-ink" />
            Stornierung
          </span>
        }
        description="Dokumentierte Absage mit Checkliste, dienstleisterbezogener Bearbeitung und finanziellen Auswirkungen."
        actions={
          <Link
            href={`/veranstaltungen/${veranstaltungId}/wiederaufnehmen?zurueck=${encodeURIComponent(zurueck)}`}
            className="btn btn-secondary px-3 py-1.5 text-xs"
          >
            Wiederaufnehmen
          </Link>
        }
      />

      <div className="grid gap-5 border-b border-line p-5 sm:grid-cols-3">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Tatsächlicher Absagezeitpunkt</p>
          <p className="mt-1 text-sm tabular-nums text-ink">{formatDate(aktiv.abgesagtAm)}</p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Erfasst am</p>
          <p className="mt-1 text-sm tabular-nums text-ink">{formatDateTime(aktiv.erfasstAm)}</p>
        </div>
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Absagegrund</p>
          <p className="mt-1 text-sm text-ink">{aktiv.grund}</p>
        </div>
      </div>

      <div className="border-b border-line p-5">
        <div className="flex items-center justify-between gap-3">
          <p className="text-sm font-semibold text-ink">Stornierungscheckliste</p>
          <span className="text-xs tabular-nums text-muted">
            {fortschritt.erledigt} von {fortschritt.gesamt} erledigt
          </span>
        </div>
        <div className="mt-2">
          <ProgressBar value={fortschritt.prozent} tone={fortschritt.offen === 0 ? "ok" : "brand"} />
        </div>
        <p className="mt-2 text-xs leading-relaxed text-muted">
          Eine vollständig abgehakte Checkliste bedeutet nicht automatisch, dass alle finanziellen Verpflichtungen
          erfüllt sind.
        </p>
        <ul className="mt-3 divide-y divide-line overflow-hidden rounded-xl border border-line">
          {aktiv.aufgaben.map((aufgabe) => (
            <li key={aufgabe.id} className="flex items-start gap-3 bg-surface px-3.5 py-3">
              <AufgabeCheckbox
                id={aufgabe.id}
                erledigt={aufgabe.erledigt}
                zurueck={zurueck}
                action={aufgabe.erledigt ? oeffneAufgabe : erledigeAufgabe}
              />
              <span className={cn("text-sm", aufgabe.erledigt ? "text-muted line-through" : "text-ink")}>
                {aufgabe.bezeichnung}
              </span>
            </li>
          ))}
        </ul>
      </div>

      <div className="border-b border-line p-5">
        <p className="text-sm font-semibold text-ink">Stornierungsbearbeitung je Dienstleister</p>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          Der ursprüngliche Buchungsstatus bleibt erhalten. Eine Absage storniert keine Verträge automatisch; eine
          tatsächlich bestätigte Vertragsstornierung wird über „Stornierung geklärt“ von einer nur intern erledigten
          Prüfung unterschieden.
        </p>
        {aktiv.buchungen.length === 0 ? (
          <p className="mt-3 rounded-xl border border-dashed border-line bg-surface-inset px-3 py-3 text-sm text-muted">
            Diese Veranstaltung hatte keine Dienstleisterbuchungen.
          </p>
        ) : (
          <ul className="mt-3 divide-y divide-line overflow-hidden rounded-xl border border-line">
            {aktiv.buchungen.map((eintrag) => {
              const vertraege = vertraegeByBuchung[eintrag.buchung.id] ?? [];
              return (
                <li key={eintrag.id} className="bg-surface px-3.5 py-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <Link
                        href={`/buchungen/${eintrag.buchung.id}/bearbeiten`}
                        className="text-sm font-medium text-ink hover:text-brand-strong"
                      >
                        {eintrag.buchung.dienstleister.firma} · {eintrag.buchung.leistung}
                      </Link>
                      <p className="mt-0.5 flex items-center gap-2 text-xs text-muted">
                        Buchungsstatus:{" "}
                        <Badge tone={optionTone(BUCHUNGSSTATUS, eintrag.buchung.status)}>
                          {optionLabel(BUCHUNGSSTATUS, eintrag.buchung.status)}
                        </Badge>
                      </p>
                    </div>
                    <Badge tone={optionTone(STORNO_BUCHUNG_STATUS, eintrag.bearbeitungsstatus)}>
                      {optionLabel(STORNO_BUCHUNG_STATUS, eintrag.bearbeitungsstatus)}
                    </Badge>
                  </div>
                  <StornoBuchungForm
                    eintrag={{
                      id: eintrag.id,
                      bearbeitungsstatus: eintrag.bearbeitungsstatus,
                      kontaktAm: toDateInput(eintrag.kontaktAm),
                      geklaertAm: toDateInput(eintrag.geklaertAm),
                      vertragId: eintrag.vertragId ?? "",
                      notiz: eintrag.notiz ?? "",
                    }}
                    vertraege={vertraege}
                    zurueck={zurueck}
                  />
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="border-b border-line p-5">
        <p className="text-sm font-semibold text-ink">Stornokosten und Rückzahlungen</p>
        <p className="mt-1 text-xs leading-relaxed text-muted">
          Dokumentation möglicher oder vereinbarter Beträge – kein zweites Zahlungssystem. Eine vereinbarte Rückzahlung
          ist keine tatsächlich ausgeführte Rückzahlung. Es werden keine Rechnungen oder Zahlungen verändert.
        </p>

        <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Kennzahl label="Stornogebühren möglich/geschätzt" wert={finanz.stornogebuehrenMoeglichCent} tone="info" />
          <Kennzahl label="Stornogebühren vereinbart" wert={finanz.stornogebuehrenVereinbartCent} tone="success" />
          <Kennzahl label="Rückzahlungen möglich/geschätzt" wert={finanz.rueckzahlungenMoeglichCent} tone="warning" />
          <Kennzahl label="Noch ungeklärt" wert={finanz.ungeklaerteCent} tone="danger" />
        </div>

        {aktiv.positionen.length > 0 ? (
          <ul className="mt-3 divide-y divide-line overflow-hidden rounded-xl border border-line">
            {aktiv.positionen.map((position) => (
              <li key={position.id} className="bg-surface px-3.5 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="flex flex-wrap items-center gap-2">
                    <Badge tone={optionTone(STORNO_POSITION_RICHTUNG, position.richtung)}>
                      {optionLabel(STORNO_POSITION_RICHTUNG, position.richtung)}
                    </Badge>
                    <Badge tone={optionTone(STORNO_POSITION_STATUS, position.status)}>
                      {optionLabel(STORNO_POSITION_STATUS, position.status)}
                    </Badge>
                    <span className="text-ink-soft">{position.beschreibung ?? "—"}</span>
                  </span>
                  <span className="tabular-nums font-medium text-ink">{formatCents(position.betragCent)}</span>
                </div>
                {position.buchung ? (
                  <p className="mt-1 text-xs text-muted">Bezug: {position.buchung.leistung}</p>
                ) : null}
                {position.rechnung ? (
                  <p className="mt-0.5 text-xs text-muted">
                    Rechnungsverweis:{" "}
                    <Link href={`/rechnungen/${position.rechnung.id}`} className="text-brand-strong hover:underline">
                      {position.rechnung.rechnungsnummer || "Rechnung"}
                    </Link>
                  </p>
                ) : null}
                <details className="mt-2">
                  <summary className="cursor-pointer text-xs font-medium text-muted hover:text-brand-strong">Bearbeiten</summary>
                  <div className="mt-2 rounded-xl border border-line bg-surface-inset p-3">
                    <StornoPositionForm
                      vorgangId={aktiv.id}
                      veranstaltungId={veranstaltungId}
                      buchungen={buchungen}
                      rechnungen={rechnungen}
                      zurueck={zurueck}
                      initial={{
                        id: position.id,
                        richtung: position.richtung,
                        status: position.status,
                        betrag: centsToInput(position.betragCent),
                        beschreibung: position.beschreibung ?? "",
                        buchungId: position.buchung?.id ?? "",
                        rechnungId: position.rechnung?.id ?? "",
                      }}
                    />
                  </div>
                </details>
              </li>
            ))}
          </ul>
        ) : null}

        <details className="mt-3">
          <summary className="btn btn-secondary w-fit list-none">Position erfassen</summary>
          <div className="mt-3 rounded-xl border border-line bg-surface-inset p-3">
            <StornoPositionForm
              vorgangId={aktiv.id}
              veranstaltungId={veranstaltungId}
              buchungen={buchungen}
              rechnungen={rechnungen}
              zurueck={zurueck}
            />
          </div>
        </details>
      </div>

      {prozess.historisch.length > 0 ? <HistorischeVorgaenge vorgaenge={prozess.historisch} /> : null}
    </Card>
  );
}

function Kennzahl({ label, wert, tone }: { label: string; wert: number; tone: "info" | "success" | "warning" | "danger" }) {
  return (
    <div className="rounded-xl border border-line bg-surface-inset px-3 py-3">
      <p className="text-xs font-medium text-muted">{label}</p>
      <p
        className={cn(
          "mt-1 font-display text-lg font-semibold tabular-nums",
          tone === "success" ? "text-ok-ink" : tone === "danger" ? "text-danger-ink" : tone === "warning" ? "text-warn-ink" : "text-info-ink",
        )}
      >
        {formatCents(wert)}
      </p>
    </div>
  );
}

function HistorischeVorgaenge({
  vorgaenge,
}: {
  vorgaenge: Array<{ id: string; abgesagtAm: Date; erfasstAm: Date; grund: string; aufgehobenAm: Date | null }>;
}) {
  return (
    <details className="border-t border-line">
      <summary className="flex cursor-pointer items-center justify-between px-5 py-3 text-xs font-semibold uppercase tracking-wide text-muted hover:bg-surface-muted/40">
        <span>Frühere Absagevorgänge ({vorgaenge.length})</span>
        <span aria-hidden className="text-muted">ein-/ausblenden</span>
      </summary>
      <ul className="divide-y divide-line">
        {vorgaenge.map((vorgang) => (
          <li key={vorgang.id} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 text-sm">
            <span className="flex items-center gap-2 text-ink-soft">
              <CheckCircle2 className="h-4 w-4 text-muted" />
              Abgesagt am <span className="tabular-nums text-ink">{formatDate(vorgang.abgesagtAm)}</span> · {vorgang.grund}
            </span>
            {vorgang.aufgehobenAm ? (
              <span className="text-xs text-muted">
                Aufgehoben am <span className="tabular-nums">{formatDate(vorgang.aufgehobenAm)}</span>
              </span>
            ) : null}
          </li>
        ))}
      </ul>
    </details>
  );
}

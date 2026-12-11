"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { ArrowRight, History } from "lucide-react";
import { Badge, Card, CardHeader, EmptyState, cn } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import {
  AENDERUNG_BUCHUNG_STATUS,
  AENDERUNG_PRUEFSTATUS,
  BUCHUNGSSTATUS,
  optionLabel,
  optionTone,
} from "@/lib/options";
import { formatDateTime } from "@/lib/format";
import {
  aktualisiereAenderungBuchung,
  bestaetigeKeineBetroffenenBuchungen,
  speichereBetroffeneBuchungen,
} from "@/app/veranstaltungen/aenderungen-actions";
import { emptyFormState, type FormState } from "@/lib/forms";
import type { AenderungsGruppe } from "@/lib/aenderungen";

export type AenderungBuchungOption = {
  id: string;
  dienstleister: string;
  leistung: string;
  status: string;
  verbindlichCent: string;
};

export function AenderungBereich({
  veranstaltungId,
  gruppen,
  buchungen,
  zurueck,
}: {
  veranstaltungId: string;
  gruppen: AenderungsGruppe[];
  buchungen: AenderungBuchungOption[];
  zurueck: string;
}) {
  return (
    <Card className="mt-6 overflow-hidden" testId="aenderung-bereich">
      <CardHeader
        title={
          <span className="flex items-center gap-2">
            <History className="h-4 w-4 text-muted" />
            Änderungsverlauf
          </span>
        }
        description="Wesentliche Änderungen an Teilnehmerzahl, Datum, Ort, Auftragswert und Status – mit optionaler Prüfung betroffener Buchungen."
      />

      {gruppen.length === 0 ? (
        <div className="p-5">
          <EmptyState
            title="Noch keine wesentlichen Änderungen"
            description="Sobald Sie Teilnehmerzahl, Datum, Ort, Auftragswert oder Status ändern, erscheint hier der nachvollziehbare Verlauf. Gewöhnliche Textkorrekturen werden bewusst nicht protokolliert."
          />
        </div>
      ) : (
        <ol className="divide-y divide-line">
          {gruppen.map((gruppe) => (
            <li key={gruppe.gruppe} className="px-5 py-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-semibold text-ink">
                  {gruppe.zeilen.map((zeile) => zeile.art).join(" · ") || "Änderung"}
                </p>
                <div className="flex items-center gap-2">
                  <Badge tone={optionTone(AENDERUNG_PRUEFSTATUS, gruppe.pruefungStatus)}>
                    {optionLabel(AENDERUNG_PRUEFSTATUS, gruppe.pruefungStatus)}
                  </Badge>
                  <span className="text-xs tabular-nums text-muted">{formatDateTime(gruppe.zeitpunkt)}</span>
                </div>
              </div>

              <ul className="mt-2 space-y-1 text-sm">
                {gruppe.zeilen.map((zeile) => (
                  <li key={zeile.id} className="flex flex-wrap items-baseline gap-x-2 text-ink-soft">
                    <span className="font-medium text-ink">{zeile.feld}</span>
                    <span className="tabular-nums text-muted line-through">{zeile.vorherWert ?? "—"}</span>
                    <ArrowRight className="h-3.5 w-3.5 text-muted" />
                    <span className="tabular-nums font-medium text-ink">{zeile.nachherWert ?? "—"}</span>
                  </li>
                ))}
              </ul>

              {gruppe.grund ? (
                <p className="mt-2 rounded-lg border border-line bg-surface-muted/50 px-3 py-2 text-xs text-ink-soft">
                  Grund: {gruppe.grund}
                </p>
              ) : null}

              {gruppe.pruefungStatus === "OFFEN" ? (
                <BetroffeneAuswahl
                  veranstaltungId={veranstaltungId}
                  gruppe={gruppe.gruppe}
                  buchungen={buchungen}
                  zurueck={zurueck}
                />
              ) : null}

              {gruppe.buchungen.length > 0 ? (
                <div className="mt-3 overflow-hidden rounded-xl border border-line">
                  <p className="border-b border-line bg-surface-muted/40 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-muted">
                    Betroffene Buchungen
                  </p>
                  <ul className="divide-y divide-line">
                    {gruppe.buchungen.map((eintrag) => (
                      <li key={eintrag.id} className="px-3 py-3">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="min-w-0">
                            <Link
                              href={`/buchungen/${eintrag.buchungId}/bearbeiten`}
                              className="text-sm font-medium text-ink hover:text-brand-strong"
                            >
                              {eintrag.dienstleister} · {eintrag.leistung}
                            </Link>
                            <p className="mt-0.5 text-xs text-muted">
                              Buchungsstatus:{" "}
                              <Badge tone={optionTone(BUCHUNGSSTATUS, eintrag.buchungsstatus)}>
                                {optionLabel(BUCHUNGSSTATUS, eintrag.buchungsstatus)}
                              </Badge>
                            </p>
                          </div>
                        </div>
                        <AenderungBuchungForm eintrag={eintrag} zurueck={zurueck} />
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
            </li>
          ))}
        </ol>
      )}
    </Card>
  );
}

function BetroffeneAuswahl({
  veranstaltungId,
  gruppe,
  buchungen,
  zurueck,
}: {
  veranstaltungId: string;
  gruppe: string;
  buchungen: AenderungBuchungOption[];
  zurueck: string;
}) {
  const [state, formAction] = useActionState(speichereBetroffeneBuchungen, emptyFormState as FormState);
  const [auswahl, setAuswahl] = useState<string[]>([]);

  function toggle(id: string) {
    setAuswahl((aktuell) => (aktuell.includes(id) ? aktuell.filter((wert) => wert !== id) : [...aktuell, id]));
  }

  if (buchungen.length === 0) {
    return (
      <div className="mt-3 rounded-xl border border-dashed border-line bg-surface-inset px-3 py-3 text-sm text-muted">
        Diese Veranstaltung hat noch keine Dienstleisterbuchungen. Eine Prüfung ist daher nicht erforderlich.
        <form action={bestaetigeKeineBetroffenenBuchungen} className="mt-2">
          <input type="hidden" name="gruppe" value={gruppe} />
          <input type="hidden" name="veranstaltungId" value={veranstaltungId} />
          <input type="hidden" name="zurueck" value={zurueck} />
          <SubmitButton className="btn btn-secondary px-3 py-1.5 text-xs">Keine Buchung betroffen</SubmitButton>
        </form>
      </div>
    );
  }

  return (
    <div className="mt-3 rounded-xl border border-warn-line bg-warn-soft/40 p-3">
      <p className="text-xs leading-relaxed text-warn-ink">
        Bitte prüfen Sie, welche Buchungen von dieser Änderung potenziell betroffen sind, oder bestätigen Sie
        ausdrücklich, dass keine Prüfung erforderlich ist. Die Anwendung verändert keine Preise oder Verträge.
      </p>
      <form action={formAction} className="mt-3 flex flex-col gap-2">
        <input type="hidden" name="gruppe" value={gruppe} />
        <input type="hidden" name="veranstaltungId" value={veranstaltungId} />
        <input type="hidden" name="zurueck" value={zurueck} />
        {auswahl.map((id) => (
          <input key={id} type="hidden" name="buchungIds" value={id} />
        ))}
        <ul className="flex flex-col gap-1">
          {buchungen.map((buchung) => (
            <li key={buchung.id}>
              <label className="flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm text-ink hover:bg-surface">
                <input
                  type="checkbox"
                  checked={auswahl.includes(buchung.id)}
                  onChange={() => toggle(buchung.id)}
                  className="h-4 w-4"
                />
                <span className="font-medium">{buchung.dienstleister}</span>
                <span className="text-ink-soft">· {buchung.leistung}</span>
                <Badge tone={optionTone(BUCHUNGSSTATUS, buchung.status)}>{optionLabel(BUCHUNGSSTATUS, buchung.status)}</Badge>
                <span className="ml-auto tabular-nums text-xs text-muted">{buchung.verbindlichCent}</span>
              </label>
            </li>
          ))}
        </ul>
        {state.errors.buchungIds ? (
          <p className="text-xs font-medium text-danger-ink" role="alert">
            {state.errors.buchungIds}
          </p>
        ) : null}
        {state.errors.gruppe ? (
          <p className="text-xs font-medium text-danger-ink" role="alert">
            {state.errors.gruppe}
          </p>
        ) : null}
        <div className="flex flex-wrap items-center gap-2">
          <SubmitButton className="btn btn-primary px-3 py-1.5 text-xs">Auswahl als betroffen markieren</SubmitButton>
        </div>
      </form>
      <form action={bestaetigeKeineBetroffenenBuchungen} className="mt-2">
        <input type="hidden" name="gruppe" value={gruppe} />
        <input type="hidden" name="veranstaltungId" value={veranstaltungId} />
        <input type="hidden" name="zurueck" value={zurueck} />
        <SubmitButton className="btn btn-ghost px-3 py-1.5 text-xs">Keine Buchung betroffen</SubmitButton>
      </form>
    </div>
  );
}

function AenderungBuchungForm({
  eintrag,
  zurueck,
}: {
  eintrag: AenderungsGruppe["buchungen"][number];
  zurueck: string;
}) {
  const [state, formAction] = useActionState(
    aktualisiereAenderungBuchung.bind(null, eintrag.id),
    emptyFormState as FormState,
  );

  return (
    <form action={formAction} className="mt-2 flex flex-wrap items-end gap-2">
      <input type="hidden" name="zurueck" value={zurueck} />
      <label className="flex flex-col text-xs font-medium uppercase tracking-wide text-muted">
        Bearbeitungsstand
        <select name="status" defaultValue={eintrag.bearbeitungsstatus} className="select mt-1 min-w-[14rem]">
          {AENDERUNG_BUCHUNG_STATUS.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
      <label className="flex flex-1 flex-col text-xs font-medium uppercase tracking-wide text-muted">
        Notiz (optional)
        <input name="notiz" defaultValue={eintrag.notiz ?? ""} className="input mt-1" autoComplete="off" />
      </label>
      <SubmitButton className="btn btn-secondary px-3 py-1.5 text-xs" pendingLabel="…">
        Speichern
      </SubmitButton>
      {state.errors.status ? (
        <p className="w-full text-xs font-medium text-danger-ink" role="alert">
          {state.errors.status}
        </p>
      ) : null}
    </form>
  );
}

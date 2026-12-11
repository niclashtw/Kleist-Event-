"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { Field } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";
import { emptyFormState, type FormState } from "@/lib/forms";
import { formatCents, parseEuroToCents } from "@/lib/money";
import { regulaererRestbetragCent } from "@/lib/br05";

export type RechnungFormWerte = {
  veranstaltungId?: string;
  buchungId?: string;
  richtung?: string;
  art?: string;
  rechnungsnummer?: string;
  betrag?: string;
  rechnungsdatum?: string;
  versandAm?: string;
  eingangAm?: string;
  faelligkeit?: string;
  beschreibung?: string;
};

export type RechnungFormBuchung = { id: string; label: string; veranstaltungId?: string };
export type RechnungFormVeranstaltung = {
  id: string;
  label: string;
  auftragswertCent?: number | null;
  fakturiertCent?: number;
};

export function RechnungForm({
  action,
  initial = emptyFormState,
  werte,
  veranstaltungen,
  buchungen,
  festeVeranstaltungId,
  festeBuchungId,
  zurueck,
  abbrechenHref,
  submitLabel = "Rechnung speichern",
}: {
  action: (prev: FormState, formData: FormData) => Promise<FormState>;
  initial?: FormState;
  werte?: RechnungFormWerte;
  veranstaltungen: RechnungFormVeranstaltung[];
  buchungen?: RechnungFormBuchung[];
  festeVeranstaltungId?: string;
  festeBuchungId?: string;
  zurueck: string;
  abbrechenHref: string;
  submitLabel?: string;
}) {
  const [state, formAction] = useActionState(action, initial);
  const v = state.values;

  const startRichtung = v.richtung || werte?.richtung || "AUSGANG";
  const [richtung, setRichtung] = useState(startRichtung);
  const startArt = v.art || werte?.art || (startRichtung === "EINGANG" ? "DIENSTLEISTER" : "REST");
  const [art, setArt] = useState(startArt);
  const [veranstaltungId, setVeranstaltungId] = useState(v.veranstaltungId ?? werte?.veranstaltungId ?? "");
  const [buchungId, setBuchungId] = useState(v.buchungId ?? werte?.buchungId ?? "");
  const [betrag, setBetrag] = useState(v.betrag ?? werte?.betrag ?? "");

  // Nach jeder Server-Action setzt React das Formular zurück. Damit Auswahl und Eingaben dabei
  // nicht auf leere bzw. veraltete Werte zurückspringen, wird das Formular bei jedem neuen Ergebnis
  // neu aufgebaut und aus den zurückgegebenen Werten initialisiert (Muster wie BuchungForm).
  const [prevState, setPrevState] = useState(state);
  const [formVersion, setFormVersion] = useState(0);
  if (prevState !== state) {
    setPrevState(state);
    setFormVersion(formVersion + 1);
    setVeranstaltungId(state.values.veranstaltungId ?? werte?.veranstaltungId ?? "");
    setBuchungId(state.values.buchungId ?? werte?.buchungId ?? "");
    setRichtung(state.values.richtung || werte?.richtung || "AUSGANG");
    setArt(state.values.art || werte?.art || "REST");
    setBetrag(state.values.betrag ?? werte?.betrag ?? "");
  }

  const istEingang = richtung === "EINGANG";
  const brauchtBuchung = art === "DIENSTLEISTER";
  const gewaehlteVeranstaltungId = festeVeranstaltungId ?? veranstaltungId;
  // Es werden nur Buchungen der gewählten Veranstaltung angeboten.
  const sichtbareBuchungen = (buchungen ?? []).filter(
    (eintrag) => !eintrag.veranstaltungId || eintrag.veranstaltungId === gewaehlteVeranstaltungId,
  );

  // BR05: regulärer Restrechnungsbetrag (70 % des Auftragswerts) und noch nicht fakturierter Wert.
  const istRest = art === "REST" && richtung === "AUSGANG";
  const gewaehlteVeranstaltung = veranstaltungen.find((eintrag) => eintrag.id === gewaehlteVeranstaltungId);
  const auftragswertCent = gewaehlteVeranstaltung?.auftragswertCent ?? null;
  const fakturiertCent = gewaehlteVeranstaltung?.fakturiertCent ?? 0;
  const regulaerCent = istRest ? regulaererRestbetragCent(auftragswertCent) : null;
  const nichtFakturiertCent =
    istRest && auftragswertCent && auftragswertCent > 0 ? Math.max(0, auftragswertCent - fakturiertCent) : null;
  const betragCents = parseEuroToCents(betrag);
  const restWeichtAb =
    regulaerCent !== null && betragCents !== null && !Number.isNaN(betragCents) && betragCents !== regulaerCent;

  return (
    <form key={formVersion} action={formAction} className="grid gap-5 sm:grid-cols-2">
      <input type="hidden" name="zurueck" value={zurueck} />

      {festeVeranstaltungId ? (
        <input type="hidden" name="veranstaltungId" value={festeVeranstaltungId} />
      ) : (
        <Field
          label="Veranstaltung"
          htmlFor="veranstaltungId"
          required
          error={state.errors.veranstaltungId}
          className="sm:col-span-2"
        >
          <select
            id="veranstaltungId"
            name="veranstaltungId"
            className="select"
            value={veranstaltungId}
            onChange={(event) => {
              setVeranstaltungId(event.target.value);
              setBuchungId("");
            }}
          >
            <option value="">Bitte wählen…</option>
            {veranstaltungen.map((eintrag) => (
              <option key={eintrag.id} value={eintrag.id}>
                {eintrag.label}
              </option>
            ))}
          </select>
        </Field>
      )}

      <Field label="Rechnungsrichtung" htmlFor="richtung" required error={state.errors.richtung}>
        <select
          id="richtung"
          name="richtung"
          className="select"
          value={richtung}
          onChange={(event) => {
            const neu = event.target.value;
            setRichtung(neu);
            setArt(neu === "EINGANG" ? "DIENSTLEISTER" : art === "DIENSTLEISTER" ? "REST" : art);
          }}
        >
          <option value="AUSGANG">Ausgangsrechnung (an Kunde)</option>
          <option value="EINGANG">Eingangsrechnung (von Dienstleister)</option>
        </select>
      </Field>

      <Field label="Rechnungsart" htmlFor="art" required error={state.errors.art}>
        <select id="art" name="art" className="select" value={art} onChange={(event) => setArt(event.target.value)}>
          {istEingang ? (
            <option value="DIENSTLEISTER">Dienstleisterrechnung</option>
          ) : (
            <>
              <option value="ANZAHLUNG">Anzahlungsrechnung</option>
              <option value="REST">Restrechnung</option>
            </>
          )}
        </select>
      </Field>

      {brauchtBuchung && !festeBuchungId ? (
        <Field
          label="Dienstleisterbuchung"
          htmlFor="buchungId"
          required
          error={state.errors.buchungId}
          className="sm:col-span-2"
          hint={gewaehlteVeranstaltungId ? undefined : "Bitte zuerst eine Veranstaltung wählen."}
        >
          <select
            id="buchungId"
            name="buchungId"
            className="select"
            value={buchungId}
            onChange={(event) => setBuchungId(event.target.value)}
          >
            <option value="">Bitte wählen…</option>
            {sichtbareBuchungen.map((eintrag) => (
              <option key={eintrag.id} value={eintrag.id}>
                {eintrag.label}
              </option>
            ))}
          </select>
        </Field>
      ) : null}
      {brauchtBuchung && festeBuchungId ? <input type="hidden" name="buchungId" value={festeBuchungId} /> : null}

      <Field label="Rechnungsnummer" htmlFor="rechnungsnummer" error={state.errors.rechnungsnummer} hint="Optional">
        <input
          id="rechnungsnummer"
          name="rechnungsnummer"
          className="input"
          defaultValue={v.rechnungsnummer ?? werte?.rechnungsnummer ?? ""}
        />
      </Field>

      <Field label="Rechnungsbetrag (€)" htmlFor="betrag" required error={state.errors.betrag}>
        <input
          id="betrag"
          name="betrag"
          className="input"
          inputMode="decimal"
          value={betrag}
          onChange={(event) => setBetrag(event.target.value)}
        />
      </Field>

      {istRest && regulaerCent !== null ? (
        <div className="sm:col-span-2 rounded-[var(--radius-card)] border border-line bg-info-soft px-4 py-3 text-sm">
          <p className="text-ink">
            Regulärer Restbetrag (70 % des Auftragswerts):{" "}
            <span className="font-medium tabular-nums">{formatCents(regulaerCent)}</span>
          </p>
          {nichtFakturiertCent !== null ? (
            <p className="mt-1 text-ink-soft">
              Noch nicht fakturierter Auftragswert:{" "}
              <span className="tabular-nums">{formatCents(nichtFakturiertCent)}</span>
            </p>
          ) : null}
          <p className="mt-1 text-xs text-muted">
            Die Restrechnung ist nicht automatisch der offene Zahlungsbetrag.
          </p>
        </div>
      ) : null}

      {restWeichtAb ? (
        <div className="sm:col-span-2 rounded-[var(--radius-card)] border border-warn-line bg-warn-soft px-4 py-3">
          <label className="flex items-start gap-2 text-sm text-ink-soft">
            <input
              id="abweichungBestaetigt"
              name="abweichungBestaetigt"
              type="checkbox"
              value="1"
              className="mt-1"
              defaultChecked={v.abweichungBestaetigt === "1"}
            />
            <span>
              <span className="font-medium text-ink">Abweichung bestätigen*</span> – Der Betrag weicht vom regulären
              Restbetrag (70 %) ab. Ich bestätige diese Abweichung ausdrücklich.
            </span>
          </label>
          {state.errors.abweichungBestaetigt ? (
            <p className="mt-1.5 text-xs font-medium text-danger-ink" role="alert">
              {state.errors.abweichungBestaetigt}
            </p>
          ) : null}
        </div>
      ) : null}

      <Field label="Rechnungsdatum" htmlFor="rechnungsdatum" error={state.errors.rechnungsdatum}>
        <input
          id="rechnungsdatum"
          name="rechnungsdatum"
          type="date"
          className="input"
          defaultValue={v.rechnungsdatum ?? werte?.rechnungsdatum ?? ""}
        />
      </Field>

      {istEingang ? (
        <Field label="Eingangsdatum" htmlFor="eingangAm" error={state.errors.eingangAm} hint="Tatsächlicher Eingang">
          <input
            id="eingangAm"
            name="eingangAm"
            type="date"
            className="input"
            defaultValue={v.eingangAm ?? werte?.eingangAm ?? ""}
          />
        </Field>
      ) : (
        <Field
          label="Versanddatum"
          htmlFor="versandAm"
          error={state.errors.versandAm}
          hint="Kann auch später dokumentiert werden"
        >
          <input
            id="versandAm"
            name="versandAm"
            type="date"
            className="input"
            defaultValue={v.versandAm ?? werte?.versandAm ?? ""}
          />
        </Field>
      )}

      <Field label="Fälligkeit" htmlFor="faelligkeit" error={state.errors.faelligkeit} hint="Optional – keine Standardfrist">
        <input
          id="faelligkeit"
          name="faelligkeit"
          type="date"
          className="input"
          defaultValue={v.faelligkeit ?? werte?.faelligkeit ?? ""}
        />
      </Field>

      <Field label="Beschreibung" htmlFor="beschreibung" error={state.errors.beschreibung} className="sm:col-span-2">
        <textarea
          id="beschreibung"
          name="beschreibung"
          rows={3}
          className="input"
          defaultValue={v.beschreibung ?? werte?.beschreibung ?? ""}
        />
      </Field>

      <div className="flex items-center gap-2 sm:col-span-2">
        <SubmitButton pendingLabel="Wird gespeichert…">{submitLabel}</SubmitButton>
        <Link href={abbrechenHref} className="btn btn-ghost">
          Abbrechen
        </Link>
      </div>
    </form>
  );
}

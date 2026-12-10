"use client";

import { useState } from "react";
import { Undo2 } from "lucide-react";
import { SubmitButton } from "@/components/submit-button";
import type { FormState } from "@/lib/forms";

type FormAction = (state: FormState, formData: FormData) => Promise<FormState>;

/**
 * Bewusste Risikoakzeptanz: ausdrueckliche Bestaetigung und kurze Pflichtbegruendung.
 * Kontrollierte Felder, damit Eingaben bei einem Fehler erhalten bleiben.
 */
export function RisikoakzeptanzForm({ action, buchungId }: { action: FormAction; buchungId: string }) {
  const [state, setState] = useState<FormState>({ errors: {}, values: {} });
  const [bestaetigung, setBestaetigung] = useState(false);
  const [begruendung, setBegruendung] = useState("");

  return (
    <form
      action={async (formData: FormData) => {
        setState(await action({ errors: {}, values: {} }, formData));
      }}
      className="mt-2 flex flex-col gap-2 rounded-lg border border-amber-200 bg-amber-50/60 p-3"
    >
      <input type="hidden" name="buchungId" value={buchungId} />
      <input type="hidden" name="bestaetigung" value={bestaetigung ? "on" : ""} />
      <label className="flex items-start gap-2 text-xs font-medium text-amber-900">
        <input
          type="checkbox"
          checked={bestaetigung}
          onChange={(event) => setBestaetigung(event.target.checked)}
          className="mt-0.5 h-4 w-4"
        />
        <span>Ich akzeptiere das Risiko bewusst und lasse die Buchung unverbindlich.</span>
      </label>
      {state.errors.bestaetigung ? (
        <p className="text-xs font-medium text-red-600" role="alert">
          {state.errors.bestaetigung}
        </p>
      ) : null}

      <textarea
        name="begruendung"
        rows={2}
        value={begruendung}
        onChange={(event) => setBegruendung(event.target.value)}
        placeholder="Kurze Begründung (Pflicht)"
        className="input"
      />
      {state.errors.begruendung ? (
        <p className="text-xs font-medium text-red-600" role="alert">
          {state.errors.begruendung}
        </p>
      ) : null}
      {state.errors.buchungId ? (
        <p className="text-xs font-medium text-red-600" role="alert">
          {state.errors.buchungId}
        </p>
      ) : null}

      <SubmitButton className="btn btn-secondary w-fit px-3 py-1.5 text-xs">Risiko akzeptieren</SubmitButton>
    </form>
  );
}

/** Nimmt eine Risikoakzeptanz zurueck; die Buchung erscheint wieder als offener Handlungsbedarf. */
export function ZuruecknehmenButton({
  action,
  id,
  message,
}: {
  action: (formData: FormData) => void | Promise<void>;
  id: string;
  message: string;
}) {
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <button
        type="submit"
        className="btn btn-ghost px-2 py-1 text-xs"
        onClick={(event) => {
          if (!window.confirm(message)) event.preventDefault();
        }}
      >
        <Undo2 className="h-3.5 w-3.5" />
        Risikoentscheidung zurücknehmen
      </button>
    </form>
  );
}

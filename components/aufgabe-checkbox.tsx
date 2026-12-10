"use client";

import { useFormStatus } from "react-dom";
import { Check } from "lucide-react";
import { cn } from "@/components/ui";

function Kasten({ erledigt }: { erledigt: boolean }) {
  const { pending } = useFormStatus();
  return (
    <button
      type="submit"
      role="checkbox"
      aria-checked={erledigt}
      aria-label={erledigt ? "Aufgabe wieder öffnen" : "Aufgabe als erledigt markieren"}
      title={erledigt ? "Wieder öffnen" : "Als erledigt markieren"}
      disabled={pending}
      className={cn(
        "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md border transition disabled:opacity-60",
        erledigt ? "border-accent bg-accent text-white" : "border-line bg-surface hover:border-accent",
      )}
    >
      {erledigt ? <Check className="h-3.5 w-3.5" strokeWidth={3} /> : null}
    </button>
  );
}

/**
 * Direktes Abhaken in der Liste. Je nach aktuellem Zustand wird die Aufgabe erledigt oder
 * wieder geoeffnet (getrennte Aktionen statt eines unklaren Toggles). Waehrend der
 * Verarbeitung ist der Kasten deaktiviert (Schutz vor Mehrfachuebermittlung).
 */
export function AufgabeCheckbox({
  id,
  erledigt,
  zurueck,
  action,
}: {
  id: string;
  erledigt: boolean;
  zurueck: string;
  action: (formData: FormData) => void | Promise<void>;
}) {
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="zurueck" value={zurueck} />
      <Kasten erledigt={erledigt} />
    </form>
  );
}

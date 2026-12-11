/**
 * Einfacher Schutz vor versehentlicher Mehrfachuebermittlung desselben Formulars.
 *
 * Das Formular traegt ein verstecktes Token; die Server-Action akzeptiert jedes Token nur
 * einmal innerhalb der Prozesslaufzeit. Legitime, wiederholte Zahlungen mit gleichem Betrag
 * und Datum bleiben erlaubt, weil jedes Absenden ein neues Token erzeugt.
 */

const verwendeteToken = new Set<string>();
const MAX_TOKENS = 5000;

/** Gibt true zurueck, wenn das Token neu ist; false bei einer Wiederholung. */
export function verbraucheToken(token: string | null | undefined): boolean {
  const wert = String(token ?? "").trim();
  if (!wert) return true; // ohne Token keine Blockade (z. B. in Tests)
  if (verwendeteToken.has(wert)) return false;
  if (verwendeteToken.size >= MAX_TOKENS) verwendeteToken.clear();
  verwendeteToken.add(wert);
  return true;
}

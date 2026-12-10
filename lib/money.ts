/**
 * Geldbetraege werden intern ganzzahlig in Cent gespeichert.
 * Das vermeidet Rundungsfehler, die bei Gleitkommazahlen entstehen.
 */

/** Liest eine Eingabe wie "1.234,56" und gibt Cent zurueck. null = leer, NaN = ungueltig. */
export function parseEuroToCents(raw: FormDataEntryValue | null | undefined): number | null {
  const cleaned = String(raw ?? "").trim().replace(/[€\s]/g, "");
  if (cleaned === "") return null;

  let normalized = cleaned;
  if (normalized.includes(",") && normalized.includes(".")) {
    normalized = normalized.replace(/\./g, "").replace(",", ".");
  } else if (normalized.includes(",")) {
    normalized = normalized.replace(",", ".");
  }

  if (!/^-?\d+(\.\d{1,2})?$/.test(normalized)) return Number.NaN;

  const negative = normalized.startsWith("-");
  const [intPart, decPart = ""] = normalized.replace("-", "").split(".");
  const cents = Number(intPart) * 100 + Number((decPart + "00").slice(0, 2));
  return negative ? -cents : cents;
}

/** Formatiert Cent als deutschen Euro-Betrag, z. B. 123456 -> "1.234,56 €". */
export function formatCents(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return "—";
  return new Intl.NumberFormat("de-DE", { style: "currency", currency: "EUR" }).format(cents / 100);
}

/** Formatiert Cent fuer ein Eingabefeld, z. B. 123456 -> "1234,56". */
export function centsToInput(cents: number | null | undefined): string {
  if (cents === null || cents === undefined) return "";
  return (cents / 100).toFixed(2).replace(".", ",");
}

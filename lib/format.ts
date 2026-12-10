const dateFormatter = new Intl.DateTimeFormat("de-DE", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

const dateTimeFormatter = new Intl.DateTimeFormat("de-DE", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
});

export function formatDateTime(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return dateTimeFormatter.format(date);
}

export function formatDate(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return dateFormatter.format(date);
}

/** Wandelt "YYYY-MM-DD" (Eingabefeld) in ein Date um. Leer -> null. */
export function parseDateInput(value: string | null | undefined): Date | null {
  const trimmed = String(value ?? "").trim();
  if (!trimmed) return null;
  const date = new Date(`${trimmed}T00:00:00`);
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Prueft ein Datum aus einem Eingabefeld streng.
 * Ungueltige Kalendertage wie "2027-02-31" werden abgelehnt (kein stilles Weiterrollen).
 */
export function isValidDateInput(value: string | null | undefined): boolean {
  const trimmed = String(value ?? "").trim();
  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;

  const [, year, month, day] = match;
  const date = new Date(`${trimmed}T00:00:00`);
  if (Number.isNaN(date.getTime())) return false;

  return (
    date.getFullYear() === Number(year) &&
    date.getMonth() + 1 === Number(month) &&
    date.getDate() === Number(day)
  );
}

/** Zieht eine Anzahl Tage von einem Datum ab (fuer den Vendor-Cutoff, BR04: 21 Tage). */
export function subtractDays(date: Date, days: number): Date {
  return new Date(date.getTime() - days * 24 * 60 * 60 * 1000);
}

/** Setzt eine Zeitangabe auf den Tagesbeginn (00:00 Uhr, lokal) zurück. */
export function toStartOfDay(value: Date): Date {
  return new Date(value.getFullYear(), value.getMonth(), value.getDate());
}

/**
 * Prueft, ob ein Datum nach dem heutigen Tag liegt (nur Kalendertag, ohne Uhrzeit).
 * Leere oder ungueltige Werte gelten als nicht zukuenftig.
 */
export function istZukunftsDatum(value: Date | string | null | undefined, heute: Date = new Date()): boolean {
  if (value === null || value === undefined) return false;
  const date = typeof value === "string" ? parseDateInput(value) : value;
  if (!date || Number.isNaN(date.getTime())) return false;
  return toStartOfDay(date).getTime() > toStartOfDay(heute).getTime();
}

/** Wandelt ein Date in "YYYY-MM-DD" fuer das Eingabefeld um. */
export function toDateInput(value: Date | string | null | undefined): string {
  if (!value) return "";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "";
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function padZahl(wert: number, laenge = 2): string {
  return String(wert).padStart(laenge, "0");
}

// Datum und Uhrzeit werden einheitlich mit vierstelligem Jahr ausgegeben (TT.MM.JJJJ).
// Intl liefert fuer Jahre unter 100 nur zweistellige Werte (z. B. 26 statt 0026); die
// manuelle Formatierung verhindert diese uneinheitliche Darstellung.
function formatiereDatum(date: Date): string {
  return `${padZahl(date.getDate())}.${padZahl(date.getMonth() + 1)}.${padZahl(date.getFullYear(), 4)}`;
}

export function formatDateTime(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return `${formatiereDatum(date)}, ${padZahl(date.getHours())}:${padZahl(date.getMinutes())}`;
}

export function formatDate(value: Date | string | null | undefined): string {
  if (!value) return "—";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "—";
  return formatiereDatum(date);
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
  // Unplausible Jahre (z. B. eine versehentlich zweistellig eingegebene Jahreszahl "0026")
  // werden abgelehnt, damit keine offensichtlich falschen Datumsangaben gespeichert werden.
  const jahr = Number(year);
  if (jahr < 1900 || jahr > 2200) return false;

  const date = new Date(`${trimmed}T00:00:00`);
  if (Number.isNaN(date.getTime())) return false;

  return (
    date.getFullYear() === jahr &&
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

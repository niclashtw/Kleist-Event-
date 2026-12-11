// Datums- und Zeithelfer.
//
// Grundsatz: Kalenderdaten (Veranstaltungsdatum, Buchungsfrist, Zahlungseingang) werden
// immer auf dem deutschen Kalendertag (Europe/Berlin) interpretiert und verglichen. Die
// Berechnung ist damit unabhaengig von der Zeitzone des Servers: Statt lokaler Getter/Setter
// wird explizit nach Europe/Berlin konvertiert und die Tagesarithmetik auf UTC-Basis
// durchgefuehrt. So entstehen keine Fehler durch Sommerzeit, Monats- oder Jahreswechsel.
//
// Zeitstempel (z. B. Statushistorie) werden weiterhin in der Serverzeit angezeigt.

export const ZEITZONE = "Europe/Berlin";

const tagFormatierer = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZEITZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

function padZahl(wert: number, laenge = 2): string {
  return String(wert).padStart(laenge, "0");
}

function alsDate(value: Date | string | null | undefined): Date | null {
  if (value === null || value === undefined) return null;
  const date = typeof value === "string" ? new Date(value) : value;
  return Number.isNaN(date.getTime()) ? null : date;
}

/** Liefert die Kalenderbestandteile eines Zeitpunkts auf dem deutschen Kalendertag. */
export function deutscherKalendertag(date: Date): { jahr: number; monat: number; tag: number } {
  const parts = tagFormatierer.formatToParts(date);
  const jahr = Number(parts.find((part) => part.type === "year")?.value ?? "NaN");
  const monat = Number(parts.find((part) => part.type === "month")?.value ?? "NaN");
  const tag = Number(parts.find((part) => part.type === "day")?.value ?? "NaN");
  return { jahr, monat, tag };
}

/** UTC-Mitternacht des deutschen Kalendertags eines Zeitpunkts (zeitzonenunabhaengig). */
function alsUtcTagesbeginn(date: Date): Date {
  const { jahr, monat, tag } = deutscherKalendertag(date);
  return new Date(Date.UTC(jahr, monat - 1, tag));
}

// Datum und Uhrzeit werden einheitlich mit vierstelligem Jahr ausgegeben (TT.MM.JJJJ).
export function formatDateTime(value: Date | string | null | undefined): string {
  const date = alsDate(value);
  if (!date) return "—";
  return `${padZahl(date.getDate())}.${padZahl(date.getMonth() + 1)}.${padZahl(date.getFullYear(), 4)}, ${padZahl(date.getHours())}:${padZahl(date.getMinutes())}`;
}

/**
 * Formatiert ein Kalenderdatum als TT.MM.JJJJ auf dem deutschen Kalendertag.
 * Intl liefert fuer Jahre unter 100 nur zweistellige Werte (z. B. 26 statt 0026); die
 * manuelle Formatierung verhindert diese uneinheitliche Darstellung.
 */
export function formatDate(value: Date | string | null | undefined): string {
  const date = alsDate(value);
  if (!date) return "—";
  const { jahr, monat, tag } = deutscherKalendertag(date);
  return `${padZahl(tag)}.${padZahl(monat)}.${padZahl(jahr, 4)}`;
}

/**
 * Wandelt "YYYY-MM-DD" (Eingabefeld) in ein Date um: UTC-Mitternacht des angegebenen
 * Kalendertags. Dadurch ist der gespeicherte Zeitpunkt unabhaengig von der Serverzeitzone.
 * Leer oder ungueltig -> null.
 */
export function parseDateInput(value: string | null | undefined): Date | null {
  const trimmed = String(value ?? "").trim();
  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return null;
  const date = new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
  return Number.isNaN(date.getTime()) ? null : date;
}

/**
 * Prueft ein Datum aus einem Eingabefeld streng (zeitzonenunabhaengig).
 * Ungueltige Kalendertage wie "2027-02-31" werden abgelehnt (kein stilles Weiterrollen).
 */
export function isValidDateInput(value: string | null | undefined): boolean {
  const trimmed = String(value ?? "").trim();
  const match = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (!match) return false;

  // Unplausible Jahre (z. B. eine versehentlich zweistellig eingegebene Jahreszahl "0026")
  // werden abgelehnt, damit keine offensichtlich falschen Datumsangaben gespeichert werden.
  const jahr = Number(match[1]);
  if (jahr < 1900 || jahr > 2200) return false;

  const date = new Date(Date.UTC(jahr, Number(match[2]) - 1, Number(match[3])));
  if (Number.isNaN(date.getTime())) return false;

  return (
    date.getUTCFullYear() === jahr &&
    date.getUTCMonth() + 1 === Number(match[2]) &&
    date.getUTCDate() === Number(match[3])
  );
}

/** Addiert Kalendertage auf dem deutschen Kalendertag (Sommerzeit-sicher). */
export function addDays(date: Date, days: number): Date {
  const { jahr, monat, tag } = deutscherKalendertag(date);
  return new Date(Date.UTC(jahr, monat - 1, tag + days));
}

/** Zieht Kalendertage von einem Datum ab (fuer den Vendor-Cutoff, BR04: 21 Tage). */
export function subtractDays(date: Date, days: number): Date {
  return addDays(date, -days);
}

/** Setzt eine Zeitangabe auf den Beginn des deutschen Kalendertags (UTC-Mitternacht). */
export function toStartOfDay(value: Date): Date {
  return alsUtcTagesbeginn(value);
}

/** Heutiger deutscher Kalendertag als UTC-Mitternacht (fuer stabile Tagesvergleiche). */
export function germanToday(now: Date = new Date()): Date {
  return alsUtcTagesbeginn(now);
}

/** Ganze Kalendertage zwischen zwei Zeitpunkten (ziel - basis), zeitzonenunabhaengig. */
export function kalenderTageZwischen(ziel: Date, basis: Date): number {
  return Math.round((alsUtcTagesbeginn(ziel).getTime() - alsUtcTagesbeginn(basis).getTime()) / 86_400_000);
}

/**
 * Prueft, ob ein Datum nach dem heutigen Kalendertag liegt (nur Kalendertag, ohne Uhrzeit).
 * Leere oder ungueltige Werte gelten als nicht zukuenftig.
 */
export function istZukunftsDatum(value: Date | string | null | undefined, heute: Date = new Date()): boolean {
  if (value === null || value === undefined) return false;
  const date = typeof value === "string" ? parseDateInput(value) : value;
  if (!date || Number.isNaN(date.getTime())) return false;
  return alsUtcTagesbeginn(date).getTime() > alsUtcTagesbeginn(heute).getTime();
}

/** Wandelt ein Date in "YYYY-MM-DD" (deutscher Kalendertag) fuer das Eingabefeld um. */
export function toDateInput(value: Date | string | null | undefined): string {
  const date = alsDate(value);
  if (!date) return "";
  const { jahr, monat, tag } = deutscherKalendertag(date);
  return `${padZahl(jahr, 4)}-${padZahl(monat)}-${padZahl(tag)}`;
}

// ---------------------------------------------------------------------------
// Uhrzeit-Helfer fuer Termine (F-007)
//
// Termine speichern Datum (deutscher Kalendertag, UTC-Mitternacht) und Uhrzeit getrennt
// als Minuten seit lokaler Mitternacht (Europe/Berlin). Fuer Vergleiche (vergangen,
// laufend, Ueberschneidungen) wird daraus ein echter UTC-Zeitpunkt berechnet. Die
// Umrechnung erfolgt ueber Intl mit der Zeitzone Europe/Berlin und ist damit unabhaengig
// von der Server-Zeitzone.
//
// Sommerzeit: Beim Wechsel zur Sommerzeit fehlen die lokalen Uhrzeiten 02:00-02:59.
// Solche Eingaben werden erkannt und abgelehnt (berlinerWanduhrZuUtc.grund =
// "NICHT_EXISTENT"). Beim Wechsel zur Winterzeit gibt es 02:00-02:59 zweimal; hier wird
// bewusst das erste Vorkommen (Sommerzeit, UTC+2) gewaehlt und als mehrdeutig markiert.
// ---------------------------------------------------------------------------

const berlinWanduhrFormatierer = new Intl.DateTimeFormat("en-CA", {
  timeZone: ZEITZONE,
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  hourCycle: "h23",
});

function berlinerWanduhr(instant: Date): { jahr: number; monat: number; tag: number; stunde: number; minute: number } {
  const parts = berlinWanduhrFormatierer.formatToParts(instant);
  const wert = (typ: string) => Number(parts.find((part) => part.type === typ)?.value ?? "NaN");
  return {
    jahr: wert("year"),
    monat: wert("month"),
    tag: wert("day"),
    stunde: wert("hour"),
    minute: wert("minute"),
  };
}

export type BerlinerZeitpunktErgebnis =
  | { ok: true; utc: Date; mehrdeutig: boolean }
  | { ok: false; grund: "NICHT_EXISTENT" };

/**
 * Wandelt eine lokale Berliner Wanduhrzeit (Jahr, Monat, Tag, Stunde, Minute) in einen
 * eindeutigen UTC-Zeitpunkt um. Existiert die Uhrzeit wegen der Sommerzeitumstellung nicht,
 * wird ok=false zurueckgegeben. Ist sie wegen der Winterzeitumstellung mehrdeutig, wird das
 * erste Vorkommen (Sommerzeit, UTC+2) gewaehlt und mehrdeutig=true gesetzt.
 */
export function berlinerWanduhrZuUtc(
  jahr: number,
  monat: number,
  tag: number,
  stunde: number,
  minute: number,
): BerlinerZeitpunktErgebnis {
  const wanduhrAlsUtc = Date.UTC(jahr, monat - 1, tag, stunde, minute);
  const treffer: number[] = [];
  // Berlin kennt nur UTC+1 (Winter) und UTC+2 (Sommer).
  for (const offsetMinuten of [120, 60]) {
    const kandidat = wanduhrAlsUtc - offsetMinuten * 60_000;
    const w = berlinerWanduhr(new Date(kandidat));
    if (w.jahr === jahr && w.monat === monat && w.tag === tag && w.stunde === stunde && w.minute === minute) {
      treffer.push(kandidat);
    }
  }
  if (treffer.length === 0) return { ok: false, grund: "NICHT_EXISTENT" };
  return { ok: true, utc: new Date(Math.min(...treffer)), mehrdeutig: treffer.length > 1 };
}

/** Prueft, ob eine lokale Berliner Uhrzeit am gegebenen Kalendertag existiert (Sommerzeitluecke). */
export function istBerlinerUhrzeitGueltig(datum: Date, minuten: number): boolean {
  const { jahr, monat, tag } = deutscherKalendertag(datum);
  const stunde = Math.floor(minuten / 60);
  const minute = minuten % 60;
  return berlinerWanduhrZuUtc(jahr, monat, tag, stunde, minute).ok;
}

/** Beginn eines Termins als echter UTC-Zeitpunkt (null bei Sommerzeitluecke). */
export function terminBeginnUtc(datum: Date, beginnMinuten: number): Date | null {
  const { jahr, monat, tag } = deutscherKalendertag(datum);
  const ergebnis = berlinerWanduhrZuUtc(jahr, monat, tag, Math.floor(beginnMinuten / 60), beginnMinuten % 60);
  return ergebnis.ok ? ergebnis.utc : null;
}

/** Ende eines Termins als echter UTC-Zeitpunkt (Tagesversatz fuer Termine ueber Mitternacht). */
export function terminEndeUtc(datum: Date, endeMinuten: number, tagesversatz = 0): Date | null {
  const { jahr, monat, tag } = deutscherKalendertag(datum);
  const basis = new Date(Date.UTC(jahr, monat - 1, tag + tagesversatz));
  const ergebnis = berlinerWanduhrZuUtc(
    basis.getUTCFullYear(),
    basis.getUTCMonth() + 1,
    basis.getUTCDate(),
    Math.floor(endeMinuten / 60),
    endeMinuten % 60,
  );
  return ergebnis.ok ? ergebnis.utc : null;
}

/** Aktuelle Berliner Uhrzeit als Minuten seit lokaler Mitternacht. */
export function berlinerUhrzeitMinuten(now: Date = new Date()): number {
  const w = berlinerWanduhr(now);
  return w.stunde * 60 + w.minute;
}

/** Prueft eine Uhrzeit im 24-Stunden-Format HH:mm. */
export function isValidTimeInput(value: string | null | undefined): boolean {
  return /^([01]\d|2[0-3]):[0-5]\d$/.test(String(value ?? "").trim());
}

/** Wandelt "HH:mm" in Minuten seit Mitternacht um (null bei ungueltiger Eingabe). */
export function parseTimeInput(value: string | null | undefined): number | null {
  const trimmed = String(value ?? "").trim();
  if (!isValidTimeInput(trimmed)) return null;
  const [stunde, minute] = trimmed.split(":").map(Number);
  return stunde * 60 + minute;
}

/** Formatiert Minuten seit Mitternacht als HH:mm. */
export function formatUhrzeit(minuten: number | null | undefined): string {
  if (minuten === null || minuten === undefined || Number.isNaN(minuten)) return "—";
  return `${padZahl(Math.floor(minuten / 60))}:${padZahl(minuten % 60)}`;
}

/** Formatiert Minuten seit Mitternacht als Eingabewert HH:mm (fuer das Uhrzeitfeld). */
export function toTimeInput(minuten: number | null | undefined): string {
  if (minuten === null || minuten === undefined || Number.isNaN(minuten)) return "";
  return formatUhrzeit(minuten);
}

/** Formatiert einen Termin als "TT.MM.JJJJ, HH:mm[-HH:mm]". */
export function formatTerminZeitpunkt(
  datum: Date | string | null | undefined,
  beginnMinuten: number | null | undefined,
  endeMinuten: number | null | undefined = null,
  endeTagesversatz = 0,
): string {
  const basis = `${formatDate(datum)}, ${formatUhrzeit(beginnMinuten)}`;
  if (endeMinuten === null || endeMinuten === undefined) return basis;
  const zusatz = endeTagesversatz > 0 ? " (Folgetag)" : "";
  return `${basis}–${formatUhrzeit(endeMinuten)}${zusatz}`;
}


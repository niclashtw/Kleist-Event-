import { describe, expect, it } from "vitest";
import {
  berlinerUhrzeitMinuten,
  berlinerWanduhrZuUtc,
  formatTerminZeitpunkt,
  formatUhrzeit,
  isValidTimeInput,
  parseDateInput,
  parseTimeInput,
  terminBeginnUtc,
  terminEndeUtc,
  toTimeInput,
} from "@/lib/format";

describe("Uhrzeit-Eingabe", () => {
  it("akzeptiert nur 24-Stunden-Zeiten HH:mm", () => {
    expect(isValidTimeInput("00:00")).toBe(true);
    expect(isValidTimeInput("09:05")).toBe(true);
    expect(isValidTimeInput("23:59")).toBe(true);
    expect(isValidTimeInput("24:00")).toBe(false);
    expect(isValidTimeInput("9:05")).toBe(false);
    expect(isValidTimeInput("09:60")).toBe(false);
    expect(isValidTimeInput("")).toBe(false);
  });

  it("wandelt HH:mm in Minuten um und zurueck", () => {
    expect(parseTimeInput("00:00")).toBe(0);
    expect(parseTimeInput("09:05")).toBe(545);
    expect(parseTimeInput("23:59")).toBe(1439);
    expect(parseTimeInput("25:00")).toBeNull();
    expect(formatUhrzeit(545)).toBe("09:05");
    expect(formatUhrzeit(null)).toBe("—");
    expect(toTimeInput(0)).toBe("00:00");
    expect(toTimeInput(null)).toBe("");
  });
});

describe("Berliner Wanduhrzeit zu UTC", () => {
  it("rechnet Winterzeit (UTC+1) korrekt um", () => {
    const ergebnis = berlinerWanduhrZuUtc(2026, 1, 15, 10, 0);
    expect(ergebnis.ok).toBe(true);
    if (ergebnis.ok) {
      expect(ergebnis.utc.toISOString()).toBe("2026-01-15T09:00:00.000Z");
      expect(ergebnis.mehrdeutig).toBe(false);
    }
  });

  it("rechnet Sommerzeit (UTC+2) korrekt um", () => {
    const ergebnis = berlinerWanduhrZuUtc(2026, 7, 15, 10, 0);
    expect(ergebnis.ok).toBe(true);
    if (ergebnis.ok) expect(ergebnis.utc.toISOString()).toBe("2026-07-15T08:00:00.000Z");
  });

  it("lehnt nicht existierende Uhrzeiten beim Wechsel zur Sommerzeit ab", () => {
    // 29.03.2026: 02:00-02:59 existiert nicht (Sprung 02:00 -> 03:00).
    expect(berlinerWanduhrZuUtc(2026, 3, 29, 2, 30)).toEqual({ ok: false, grund: "NICHT_EXISTENT" });
    // Direkt davor und danach existieren.
    expect(berlinerWanduhrZuUtc(2026, 3, 29, 1, 59).ok).toBe(true);
    expect(berlinerWanduhrZuUtc(2026, 3, 29, 3, 0).ok).toBe(true);
  });

  it("loest mehrdeutige Uhrzeiten beim Wechsel zur Winterzeit auf das erste Vorkommen auf", () => {
    // 25.10.2026: 02:00-02:59 existiert zweimal; gewaehlt wird Sommerzeit (UTC+2) = 00:30 UTC.
    const ergebnis = berlinerWanduhrZuUtc(2026, 10, 25, 2, 30);
    expect(ergebnis.ok).toBe(true);
    if (ergebnis.ok) {
      expect(ergebnis.mehrdeutig).toBe(true);
      expect(ergebnis.utc.toISOString()).toBe("2026-10-25T00:30:00.000Z");
    }
  });
});

describe("Termin-Zeitpunkte", () => {
  it("berechnet Beginn und Ende als echte UTC-Zeitpunkte", () => {
    const datum = parseDateInput("2026-07-15")!;
    expect(terminBeginnUtc(datum, 600)!.toISOString()).toBe("2026-07-15T08:00:00.000Z");
    expect(terminEndeUtc(datum, 660)!.toISOString()).toBe("2026-07-15T09:00:00.000Z");
  });

  it("beruecksichtigt den Tagesversatz fuer Termine ueber Mitternacht", () => {
    const datum = parseDateInput("2026-12-31")!;
    // 31.12.2026 22:00 bis 01.01.2027 02:00 (Winterzeit, UTC+1).
    expect(terminBeginnUtc(datum, 22 * 60)!.toISOString()).toBe("2026-12-31T21:00:00.000Z");
    expect(terminEndeUtc(datum, 2 * 60, 1)!.toISOString()).toBe("2027-01-01T01:00:00.000Z");
  });

  it("formatiert Termine einheitlich TT.MM.JJJJ, HH:mm", () => {
    const datum = parseDateInput("2026-12-31")!;
    expect(formatTerminZeitpunkt(datum, 22 * 60, 2 * 60, 1)).toBe("31.12.2026, 22:00–02:00 (Folgetag)");
    expect(formatTerminZeitpunkt(datum, 22 * 60)).toBe("31.12.2026, 22:00");
  });

  it("liefert die aktuelle Berliner Uhrzeit als Minuten", () => {
    const sommer = new Date("2026-07-15T08:00:00.000Z"); // 10:00 in Berlin
    expect(berlinerUhrzeitMinuten(sommer)).toBe(600);
    const winter = new Date("2026-01-15T09:00:00.000Z"); // 10:00 in Berlin
    expect(berlinerUhrzeitMinuten(winter)).toBe(600);
  });
});

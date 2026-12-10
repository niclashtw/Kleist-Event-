import { describe, expect, it } from "vitest";
import {
  addDays,
  formatDate,
  formatDateTime,
  isValidDateInput,
  kalenderTageZwischen,
  parseDateInput,
  subtractDays,
  toDateInput,
} from "@/lib/format";

describe("Datums-Helfer", () => {
  it("wandelt Eingabedatum in Date und zurueck", () => {
    const date = parseDateInput("2027-01-15");
    expect(date).not.toBeNull();
    expect(toDateInput(date)).toBe("2027-01-15");
  });

  it("behandelt leere Eingaben", () => {
    expect(parseDateInput("")).toBeNull();
    expect(toDateInput(null)).toBe("");
  });

  it("berechnet den Vendor-Cutoff 21 Tage vor dem Datum", () => {
    const datum = new Date("2027-01-15T00:00:00");
    expect(toDateInput(subtractDays(datum, 21))).toBe("2026-12-25");
  });

  it("lehnt ungueltige Kalendertage ab", () => {
    expect(isValidDateInput("2027-02-31")).toBe(false);
    expect(isValidDateInput("2027-13-01")).toBe(false);
    expect(isValidDateInput("15.06.2027")).toBe(false);
    expect(isValidDateInput("")).toBe(false);
    expect(isValidDateInput("2027-02-28")).toBe(true);
    expect(isValidDateInput("2028-02-29")).toBe(true);
  });

  it("lehnt unplausible Jahre ab (z. B. versehentlich zweistellig eingegeben)", () => {
    expect(isValidDateInput("0026-12-09")).toBe(false);
    expect(isValidDateInput("1899-12-09")).toBe(false);
    expect(isValidDateInput("2201-12-09")).toBe(false);
    expect(isValidDateInput("2026-12-09")).toBe(true);
  });
});

describe("Datumsdarstellung", () => {
  it("gibt das Jahr immer vierstellig aus", () => {
    expect(formatDate(new Date("2026-12-09T00:00:00"))).toBe("09.12.2026");
    expect(formatDate(new Date("2026-12-09T13:45:00"))).toBe("09.12.2026");
  });

  it("stellt auch kleine Jahre vierstellig dar statt zweistellig", () => {
    // Ursache des gemeldeten Fehlers: gespeichertes Jahr 0026 wurde als "26" angezeigt.
    expect(formatDate(new Date("0026-12-09T00:00:00"))).toBe("09.12.0026");
  });

  it("formatiert Datum und Uhrzeit einheitlich", () => {
    expect(formatDateTime(new Date("2026-12-09T08:05:00"))).toBe("09.12.2026, 08:05");
  });

  it("behandelt leere und ungueltige Werte", () => {
    expect(formatDate(null)).toBe("—");
    expect(formatDate("keine-datum")).toBe("—");
    expect(formatDateTime(undefined)).toBe("—");
  });
});

describe("Zeitzonenunabhaengige Kalenderlogik", () => {
  // Die Funktionen rechnen explizit auf dem deutschen Kalendertag (Europe/Berlin) und auf
  // UTC-Basis. Diese Tests liefern deshalb unter jeder Serverzeitzone dasselbe Ergebnis
  // (siehe zusaetzliche Testlaeufe unter TZ=UTC und TZ=Europe/Berlin).

  it("legt Eingabedaten auf UTC-Mitternacht des Kalendertags", () => {
    const datum = parseDateInput("2027-04-15");
    expect(datum?.getTime()).toBe(Date.UTC(2027, 3, 15));
  });

  it("berechnet Kalendertage ueber die Sommerzeitumstellung hinweg korrekt", () => {
    // Sommerzeitumstellung 2027-03-28: 21 Tage vor 2027-04-15 ist der 2027-03-25.
    expect(toDateInput(subtractDays(parseDateInput("2027-04-15")!, 21))).toBe("2027-03-25");
    // Herbstumstellung 2027-10-31: 21 Tage vor 2027-10-30 ist der 2027-10-09.
    expect(toDateInput(subtractDays(parseDateInput("2027-10-30")!, 21))).toBe("2027-10-09");
  });

  it("rechnet ueber Monats- und Jahreswechsel", () => {
    expect(toDateInput(subtractDays(parseDateInput("2027-01-15")!, 21))).toBe("2026-12-25");
  });

  it("behandelt Schaltjahre", () => {
    expect(toDateInput(subtractDays(parseDateInput("2028-03-01")!, 21))).toBe("2028-02-09");
    expect(toDateInput(addDays(parseDateInput("2028-02-28")!, 1))).toBe("2028-02-29");
  });

  it("erkennt den deutschen Kalendertag unabhaengig von der Serverzeitzone", () => {
    // Berlin-Mitternacht ist 22:00/23:00 UTC des Vortags und muss trotzdem richtig gelesen werden.
    expect(toDateInput(new Date("2027-01-14T23:00:00Z"))).toBe("2027-01-15");
    expect(toDateInput(new Date("2027-04-14T22:00:00Z"))).toBe("2027-04-15");
    expect(formatDate(new Date("2027-01-14T23:00:00Z"))).toBe("15.01.2027");
  });

  it("zaehlt ganze Kalendertage zwischen zwei Zeitpunkten", () => {
    expect(kalenderTageZwischen(parseDateInput("2027-05-22")!, parseDateInput("2027-05-15")!)).toBe(7);
    expect(kalenderTageZwischen(parseDateInput("2027-05-10")!, parseDateInput("2027-05-15")!)).toBe(-5);
  });
});

import { describe, expect, it } from "vitest";
import { formatDate, formatDateTime, isValidDateInput, parseDateInput, subtractDays, toDateInput } from "@/lib/format";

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

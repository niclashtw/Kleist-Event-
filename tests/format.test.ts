import { describe, expect, it } from "vitest";
import { isValidDateInput, parseDateInput, subtractDays, toDateInput } from "@/lib/format";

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
});

import { describe, expect, it } from "vitest";
import { centsToInput, formatCents, parseEuroToCents } from "@/lib/money";

describe("parseEuroToCents", () => {
  it("liest deutsche Betraege mit Komma", () => {
    expect(parseEuroToCents("1234,56")).toBe(123456);
    expect(parseEuroToCents("0,07")).toBe(7);
    expect(parseEuroToCents("0,10")).toBe(10);
  });

  it("liest Betraege mit Tausenderpunkt", () => {
    expect(parseEuroToCents("1.234,56")).toBe(123456);
    expect(parseEuroToCents("1.000.000,00")).toBe(100000000);
  });

  it("liest Betraege mit Punkt als Dezimaltrenner", () => {
    expect(parseEuroToCents("1234.56")).toBe(123456);
  });

  it("behandelt leere Eingaben als null", () => {
    expect(parseEuroToCents("")).toBeNull();
    expect(parseEuroToCents("   ")).toBeNull();
    expect(parseEuroToCents(null)).toBeNull();
  });

  it("erkennt ungueltige Eingaben", () => {
    expect(Number.isNaN(parseEuroToCents("abc") as number)).toBe(true);
    expect(Number.isNaN(parseEuroToCents("12,345") as number)).toBe(true);
  });

  it("vermeidet Rundungsfehler beim Aufsummieren", () => {
    const betraege = Array.from({ length: 10 }, () => parseEuroToCents("0,10") as number);
    const summe = betraege.reduce((a, b) => a + b, 0);
    expect(summe).toBe(100);
    expect(formatCents(summe)).toContain("1,00");
  });
});

describe("formatCents", () => {
  it("formatiert Cent als Euro", () => {
    expect(formatCents(123456)).toContain("1.234,56");
    expect(formatCents(0)).toContain("0,00");
  });

  it("zeigt einen Platzhalter ohne Wert", () => {
    expect(formatCents(null)).toBe("—");
    expect(formatCents(undefined)).toBe("—");
  });
});

describe("centsToInput", () => {
  it("gibt einen eingabefreundlichen Betrag zurueck", () => {
    expect(centsToInput(123456)).toBe("1234,56");
    expect(centsToInput(null)).toBe("");
  });
});

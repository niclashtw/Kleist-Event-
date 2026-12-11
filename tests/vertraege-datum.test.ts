import { describe, expect, it } from "vitest";
import { formatDate, isValidDateInput, parseDateInput, toDateInput } from "@/lib/format";

/**
 * Datumslogik für Vertrags-, Unterzeichnungs- und Nachtragsdatum (F-008).
 * Die Funktionen arbeiten explizit auf dem deutschen Kalendertag (Europe/Berlin) und sind
 * damit unabhängig von der Zeitzone des Servers (UTC oder Europe/Berlin).
 */
describe("Vertragsdatum-Zeitzonenlogik (F-008)", () => {
  it("speichert und liest einen deutschen Kalendertag verlustfrei", () => {
    const datum = parseDateInput("2026-05-01");
    expect(datum).not.toBeNull();
    expect(datum!.toISOString()).toBe("2026-05-01T00:00:00.000Z");
    expect(toDateInput(datum)).toBe("2026-05-01");
    expect(formatDate(datum)).toBe("01.05.2026");
  });

  it("verwirft ungültige Kalendertage", () => {
    expect(isValidDateInput("2026-02-31")).toBe(false);
    expect(isValidDateInput("2026-13-01")).toBe(false);
    expect(isValidDateInput("2026-05-01")).toBe(true);
  });

  it("wendet die Berliner Kalenderlogik auf UTC-Zeitstempel an", () => {
    // 22:30 UTC am 01.05. ist in Berlin (Sommerzeit) bereits der 02.05.
    expect(formatDate(new Date("2026-05-01T22:30:00Z"))).toBe("02.05.2026");
    // 10:00 UTC am 01.05. bleibt derselbe Kalendertag.
    expect(formatDate(new Date("2026-05-01T10:00:00Z"))).toBe("01.05.2026");
  });
});

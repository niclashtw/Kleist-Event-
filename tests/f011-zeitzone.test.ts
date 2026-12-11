import { describe, expect, it } from "vitest";
import { formatDate, addDays } from "@/lib/format";
import { berechneFaelligkeit, berechneTerminDatum } from "@/lib/vorlagen";

/**
 * Zeitzonenstabilität der F-011-Fristberechnung. Diese Tests müssen unter jeder Server-Zeitzone
 * identische Ergebnisse liefern (Aufruf u. a. mit TZ=UTC und TZ=Europe/Berlin).
 */

describe("F-011 Zeitzonenstabilität", () => {
  it("relative Aufgabenfristen bleiben über die Sommerzeitumstellung stabil", () => {
    const datum = new Date(Date.UTC(2027, 2, 28)); // 28.03.2027
    expect(formatDate(berechneFaelligkeit(datum, -14)!)).toBe("14.03.2027");
    expect(formatDate(berechneFaelligkeit(datum, 14)!)).toBe("11.04.2027");
  });

  it("relative Termindaten bleiben über Jahreswechsel stabil", () => {
    const datum = new Date(Date.UTC(2027, 0, 5)); // 05.01.2027
    expect(formatDate(berechneTerminDatum(datum, -10))).toBe("26.12.2026");
    expect(formatDate(berechneTerminDatum(datum, 10))).toBe("15.01.2027");
  });

  it("addDays arbeitet auf dem deutschen Kalendertag", () => {
    expect(formatDate(addDays(new Date(Date.UTC(2026, 11, 31)), 1))).toBe("01.01.2027");
  });
});

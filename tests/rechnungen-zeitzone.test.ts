import { describe, expect, it } from "vitest";
import { berechneBr05, restrechnungsStichtag } from "@/lib/br05";
import { berechneRechnungsKennzahlen } from "@/lib/rechnungen";
import { formatDate, istZukunftsDatum, kalenderTageZwischen } from "@/lib/format";

/**
 * Zeitzonenstabilität der F-009-Logik. Diese Tests müssen unter jeder Server-Zeitzone
 * identische Ergebnisse liefern (Aufruf u. a. mit TZ=UTC und TZ=Europe/Berlin).
 */

describe("F-009 Zeitzonenstabilität", () => {
  it("BR05-Stichtag ist unabhängig von der Serverzeitzone (Datum minus 14 Tage)", () => {
    const stichtag = restrechnungsStichtag(new Date(Date.UTC(2027, 5, 1)));
    expect(formatDate(stichtag)).toBe("18.05.2027");
  });

  it("formatDate interpretiert Zeitstempel auf dem deutschen Kalendertag", () => {
    expect(formatDate(new Date(Date.UTC(2026, 11, 11, 22, 30)))).toBe("11.12.2026");
    expect(formatDate(new Date(Date.UTC(2026, 11, 11, 0, 5)))).toBe("11.12.2026");
  });

  it("kalenderTageZwischen ist auf Kalendertagen stabil", () => {
    expect(kalenderTageZwischen(new Date(Date.UTC(2027, 5, 1)), new Date(Date.UTC(2027, 4, 18)))).toBe(14);
  });

  it("istZukunftsDatum vergleicht nur den Kalendertag", () => {
    const heute = new Date(Date.UTC(2026, 11, 11, 12, 0));
    expect(istZukunftsDatum(new Date(Date.UTC(2026, 11, 11, 6, 0)), heute)).toBe(false);
    expect(istZukunftsDatum(new Date(Date.UTC(2026, 11, 12, 6, 0)), heute)).toBe(true);
  });

  it("BR05 liefert am Stichtag fristgerecht und einen Tag später verspätet", () => {
    const datum = new Date(Date.UTC(2027, 5, 1));
    const heute = new Date(Date.UTC(2027, 5, 10));
    const stichtagVersand = restrechnungsStichtag(datum);
    const basis = {
      datum,
      veranstaltungsstatus: "BESTAETIGT",
      angebotsstatus: "ANGENOMMEN",
      heute,
    };
    const rest = (versandAm: Date) => ({
      id: "r",
      richtung: "AUSGANG",
      art: "REST",
      status: "FESTGESCHRIEBEN",
      betragCent: 1400000,
      versandAm,
    });
    expect(berechneBr05({ ...basis, rechnungen: [rest(stichtagVersand)] }).status).toBe("FRISTGERECHT");
    const verspaetet = new Date(stichtagVersand.getTime() + 86_400_000);
    expect(berechneBr05({ ...basis, rechnungen: [rest(verspaetet)] }).status).toBe("VERSPAETET");
  });

  it("Kennzahlen sind unabhängig von der Serverzeitzone", () => {
    const kennzahlen = berechneRechnungsKennzahlen(
      {
        id: "r",
        richtung: "AUSGANG",
        art: "REST",
        status: "FESTGESCHRIEBEN",
        betragCent: 100000,
        zahlungen: [{ betragCent: 100000, zahlungsdatum: new Date(Date.UTC(2026, 11, 5, 12, 0)) }],
      },
      new Date(Date.UTC(2026, 11, 11)),
    );
    expect(kennzahlen.status).toBe("BEZAHLT");
    expect(formatDate(kennzahlen.zahlungsdatum)).toBe("05.12.2026");
  });
});

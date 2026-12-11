import { describe, expect, it } from "vitest";
import { berechneVendorCutoff } from "@/lib/cutoff";
import { restrechnungsStichtag } from "@/lib/br05";
import { formatDate, istZukunftsDatum, kalenderTageZwischen } from "@/lib/format";
import { ermittleGebuehrOrientierung } from "@/lib/storno";
import { vergleicheVeranstaltung } from "@/lib/aenderungen";

/**
 * Zeitzonenstabilität der F-010-Datumslogik. Diese Tests müssen unter jeder Server-Zeitzone
 * identische Ergebnisse liefern (Aufruf u. a. mit TZ=UTC und TZ=Europe/Berlin).
 */

describe("F-010 Zeitzonenstabilität", () => {
  it("Vendor-Cutoff wird bei Datumsänderung stabil neu berechnet (Datum minus 21 Tage)", () => {
    expect(formatDate(berechneVendorCutoff(new Date(Date.UTC(2027, 5, 15)))!)).toBe("25.05.2027");
  });

  it("BR05-Stichtag bleibt bei Datumsänderung stabil (Datum minus 14 Tage)", () => {
    expect(formatDate(restrechnungsStichtag(new Date(Date.UTC(2027, 5, 15))))).toBe("01.06.2027");
  });

  it("Absagezeitpunkt wird auf dem deutschen Kalendertag verglichen", () => {
    const heute = new Date(Date.UTC(2026, 11, 11, 12, 0));
    expect(istZukunftsDatum(new Date(Date.UTC(2026, 11, 11, 22, 30)), heute)).toBe(false);
    expect(istZukunftsDatum(new Date(Date.UTC(2026, 11, 12, 6, 0)), heute)).toBe(true);
  });

  it("Gebührenorientierung ist unabhängig von der Serverzeitzone", () => {
    const ergebnis = ermittleGebuehrOrientierung({
      stufen: [{ id: "s1", bezeichnung: "Bis 30 Tage", fristTage: 30, gebuehrProzent: 20, gebuehrCent: null, bezugsgroesse: "Vertragswert" }],
      abgesagtAm: new Date(Date.UTC(2027, 4, 25)),
      veranstaltungsdatum: new Date(Date.UTC(2027, 5, 1)),
      vertragswertCent: 1_000_000,
      buchungswertCent: null,
      veranstaltungswertCent: null,
    });
    expect(ergebnis.status).toBe("ORIENTIERUNG");
    expect(ergebnis.gebuehrCent).toBe(200_000);
  });

  it("Änderungsvergleich formatiert das Datum zeitzonenstabil", () => {
    const alt = { teilnehmerzahl: 80, datum: new Date(Date.UTC(2027, 5, 1)), ort: "Berlin", budgetCent: 1_000_000, veranstaltungsstatus: "GEPLANT" };
    const neu = { ...alt, datum: new Date(Date.UTC(2027, 5, 15)) };
    const [aenderung] = vergleicheVeranstaltung(alt, neu);
    expect(aenderung.art).toBe("DATUM");
    expect(aenderung.vorherWert).toBe("01.06.2027");
    expect(aenderung.nachherWert).toBe("15.06.2027");
  });

  it("Kalendertage zwischen Absage und Veranstaltung sind stabil", () => {
    expect(kalenderTageZwischen(new Date(Date.UTC(2027, 5, 1)), new Date(Date.UTC(2027, 4, 25)))).toBe(7);
  });
});

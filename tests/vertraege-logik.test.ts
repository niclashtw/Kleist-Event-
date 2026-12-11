import { describe, expect, it } from "vitest";
import {
  effektiveBuchungskostenCent,
  summeUnverbindlicheNachtraegeCent,
  summeVerbindlicheNachtraegeCent,
  wuerdeKostenNegativ,
  type NachtragKosten,
} from "@/lib/nachtraege";
import { berechneBudget } from "@/lib/budget";
import { berechneVertragskennzahlen, istVertragGeschuetzt } from "@/lib/vertraege";

const v = (aenderungCent: number): NachtragKosten => ({ aenderungCent, status: "VERBINDLICH" });
const u = (aenderungCent: number): NachtragKosten => ({ aenderungCent, status: "UNVERBINDLICH" });

describe("Nachtrags-Finanzlogik (Delta-Ansatz)", () => {
  it("addiert nur verbindliche Nachträge", () => {
    expect(summeVerbindlicheNachtraegeCent([v(50000), u(20000), v(-10000)])).toBe(40000);
    expect(summeUnverbindlicheNachtraegeCent([v(50000), u(20000), u(5000)])).toBe(25000);
  });

  it("berechnet effektive Buchungskosten aus Grundwert plus verbindlichen Deltas", () => {
    expect(effektiveBuchungskostenCent(500000, [v(50000)])).toBe(550000);
    expect(effektiveBuchungskostenCent(500000, [v(50000), v(-30000)])).toBe(520000);
    expect(effektiveBuchungskostenCent(500000, [u(99999)])).toBe(500000);
  });

  it("verhindert negative effektive Kosten", () => {
    expect(wuerdeKostenNegativ(500000, [], -600000)).toBe(true);
    expect(wuerdeKostenNegativ(500000, [], -500000)).toBe(false);
    expect(wuerdeKostenNegativ(500000, [v(100000)], -700000)).toBe(true);
  });

  it("zaehlt ohne Nachträge wie bisher", () => {
    expect(effektiveBuchungskostenCent(123456, undefined)).toBe(123456);
  });
});

describe("Budget mit Nachträgen (BR03)", () => {
  const basis = { geplantCent: null as number | null, bestaetigtCent: 500000 as number | null };

  it("rechnet verbindliche Nachträge in die verbindlichen Kosten ein", () => {
    const uebersicht = berechneBudget(1000000, [
      { id: "b1", status: "BESTAETIGT", ...basis, nachtraege: [v(50000)] },
    ]);
    expect(uebersicht.verbindlichCent).toBe(550000);
    expect(uebersicht.prognoseCent).toBe(550000);
  });

  it("nimmt unverbindliche Nachträge nur in die Prognose auf", () => {
    const uebersicht = berechneBudget(1000000, [
      { id: "b1", status: "BESTAETIGT", ...basis, nachtraege: [u(120000)] },
    ]);
    expect(uebersicht.verbindlichCent).toBe(500000);
    expect(uebersicht.prognoseCent).toBe(620000);
  });

  it("zählt bei mehreren Verträgen die Nachträge genau einmal", () => {
    const uebersicht = berechneBudget(2000000, [
      { id: "b1", status: "BESTAETIGT", ...basis, nachtraege: [v(50000), v(30000)] },
    ]);
    expect(uebersicht.verbindlichCent).toBe(580000);
  });

  it("meldet eine Überschreitung erst über 100 Prozent", () => {
    const warn = berechneBudget(1000000, [
      { id: "b1", status: "BESTAETIGT", ...basis, nachtraege: [v(350000)] },
    ]);
    expect(warn.verbindlichCent).toBe(850000);
    expect(warn.warnung).toBe(true);
    expect(warn.freigabeErforderlich).toBe(false);

    const ueber = berechneBudget(1000000, [
      { id: "b1", status: "BESTAETIGT", ...basis, nachtraege: [v(600000)] },
    ]);
    expect(ueber.freigabeErforderlich).toBe(true);
  });
});

describe("Vertragskennzahlen und Löschschutz", () => {
  it("leitet ursprünglichen und aktuellen Wert sowie Nachträge ab", () => {
    const kennzahlen = berechneVertragskennzahlen({
      urspruenglichCent: 500000,
      bestaetigtCent: null,
      nachtraege: [v(50000), v(-20000), u(10000)],
      dokumente: [{ id: "d1" }],
    });
    expect(kennzahlen.urspruenglichCent).toBe(500000);
    expect(kennzahlen.verbindlichDeltaCent).toBe(30000);
    expect(kennzahlen.aktuellCent).toBe(530000);
    expect(kennzahlen.anzahlVerbindlicheNachtraege).toBe(2);
    expect(kennzahlen.anzahlUnverbindlicheNachtraege).toBe(1);
    expect(kennzahlen.hatUnterlagen).toBe(true);
  });

  it("nutzt den Buchungswert als Anzeigebasis, wenn kein Vertragswert gesetzt ist", () => {
    const kennzahlen = berechneVertragskennzahlen({
      urspruenglichCent: null,
      bestaetigtCent: 250000,
      nachtraege: [],
      dokumente: [],
    });
    expect(kennzahlen.urspruenglichCent).toBe(250000);
    expect(kennzahlen.aktuellCent).toBe(250000);
    expect(kennzahlen.hatUnterlagen).toBe(false);
  });

  it("schützt unterzeichnete und ersetzte Verträge vor Löschung", () => {
    expect(istVertragGeschuetzt("ENTWURF")).toBe(false);
    expect(istVertragGeschuetzt("UNTERSCHRIFT_AUSSTEHEND")).toBe(false);
    expect(istVertragGeschuetzt("UNTERSCHRIEBEN")).toBe(true);
    expect(istVertragGeschuetzt("ERSETZT")).toBe(true);
  });
});

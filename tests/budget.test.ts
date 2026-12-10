import { describe, expect, it } from "vitest";
import {
  BUDGET_WARNSCHWELLE_PROZENT,
  berechneBudget,
  freigabeErforderlichFuer,
  istGueltigesBudget,
  zeigtPrognoseUeberschreitung,
  type BuchungKosten,
} from "@/lib/budget";

let laufendeId = 0;
function buchung(over: Partial<BuchungKosten> = {}): BuchungKosten {
  laufendeId += 1;
  return {
    id: `b-${laufendeId}`,
    status: "ANGEFRAGT",
    geplantCent: null,
    bestaetigtCent: null,
    ...over,
  };
}

const BUDGET = 1_000_000; // 10.000,00 €

describe("istGueltigesBudget", () => {
  it("akzeptiert nur positive, endliche Betraege", () => {
    expect(istGueltigesBudget(1)).toBe(true);
    expect(istGueltigesBudget(0)).toBe(false);
    expect(istGueltigesBudget(-5)).toBe(false);
    expect(istGueltigesBudget(null)).toBe(false);
    expect(istGueltigesBudget(undefined)).toBe(false);
    expect(istGueltigesBudget(Number.NaN)).toBe(false);
    expect(istGueltigesBudget(Number.POSITIVE_INFINITY)).toBe(false);
  });
});

describe("Budgetauslastung und Warnschwelle (BR03)", () => {
  it("ist unter 85 % gruen ohne Warnung und ohne Freigabe", () => {
    const uebersicht = berechneBudget(BUDGET, [buchung({ status: "BESTAETIGT", bestaetigtCent: 800_000 })]);
    expect(uebersicht.status).toBe("GRUEN");
    expect(uebersicht.warnung).toBe(false);
    expect(uebersicht.freigabeErforderlich).toBe(false);
    expect(uebersicht.verbleibendCent).toBe(200_000);
    expect(uebersicht.ueberschreitungCent).toBe(0);
  });

  it("warnt ab genau 85 % (inklusive)", () => {
    const uebersicht = berechneBudget(BUDGET, [buchung({ status: "BESTAETIGT", bestaetigtCent: 850_000 })]);
    expect(uebersicht.status).toBe("WARNUNG");
    expect(uebersicht.warnung).toBe(true);
    expect(uebersicht.freigabeErforderlich).toBe(false);
    expect(uebersicht.auslastungProzent).toBeCloseTo(BUDGET_WARNSCHWELLE_PROZENT, 5);
  });

  it("warnt zwischen 85 % und 100 %", () => {
    const uebersicht = berechneBudget(BUDGET, [buchung({ status: "BESTAETIGT", bestaetigtCent: 950_000 })]);
    expect(uebersicht.status).toBe("WARNUNG");
    expect(uebersicht.freigabeErforderlich).toBe(false);
    expect(uebersicht.verbleibendCent).toBe(50_000);
  });

  it("erlaubt genau 100 % ohne zusaetzliche Freigabe", () => {
    const uebersicht = berechneBudget(BUDGET, [buchung({ status: "BESTAETIGT", bestaetigtCent: 1_000_000 })]);
    expect(uebersicht.status).toBe("WARNUNG");
    expect(uebersicht.warnung).toBe(true);
    expect(uebersicht.freigabeErforderlich).toBe(false);
    expect(uebersicht.verbleibendCent).toBe(0);
    expect(uebersicht.ueberschreitungCent).toBe(0);
  });

  it("verlangt ueber 100 % eine Freigabe und zeigt die Ueberschreitung", () => {
    const uebersicht = berechneBudget(BUDGET, [buchung({ status: "BESTAETIGT", bestaetigtCent: 1_100_000 })]);
    expect(uebersicht.status).toBe("UEBERSCHRITTEN");
    expect(uebersicht.freigabeErforderlich).toBe(true);
    expect(uebersicht.ueberschreitungCent).toBe(100_000);
    expect(uebersicht.verbleibendCent).toBe(-100_000);
  });

  it("rechnet die Warnschwelle ganzzahlig ohne Rundungsfehler", () => {
    const uebersicht = berechneBudget(700_000, [buchung({ status: "BESTAETIGT", bestaetigtCent: 595_000 })]);
    expect(uebersicht.warnung).toBe(true);
  });
});

describe("Kostenarten ohne Doppelzaehlung (BR03)", () => {
  it("trennt geplante, bestaetigte und bezahlte Kosten", () => {
    const uebersicht = berechneBudget(BUDGET, [
      buchung({ status: "ANGEFRAGT", geplantCent: 300_000 }),
      buchung({ status: "BESTAETIGT", geplantCent: 550_000, bestaetigtCent: 600_000 }),
    ]);
    expect(uebersicht.geplantCent).toBe(300_000);
    expect(uebersicht.verbindlichCent).toBe(600_000);
    expect(uebersicht.bezahltCent).toBe(0);
    expect(uebersicht.prognoseCent).toBe(900_000);
  });

  it("zaehlt bezahlte Buchungen nicht zusaetzlich zu den bestaetigten Kosten", () => {
    const uebersicht = berechneBudget(BUDGET, [
      buchung({ status: "BESTAETIGT", bestaetigtCent: 600_000 }),
      buchung({ status: "BEZAHLT", bestaetigtCent: 200_000 }),
    ]);
    // Summe der verbindlichen Kosten = 800.000, NICHT 1.000.000.
    expect(uebersicht.verbindlichCent).toBe(800_000);
    // Bezahlt ist eine Teilmenge der verbindlichen Kosten.
    expect(uebersicht.bezahltCent).toBe(200_000);
    expect(uebersicht.prognoseCent).toBe(800_000);
  });

  it("beruecksichtigt durchgefuehrte Buchungen weiterhin", () => {
    const uebersicht = berechneBudget(BUDGET, [buchung({ status: "DURCHGEFUEHRT", bestaetigtCent: 400_000 })]);
    expect(uebersicht.verbindlichCent).toBe(400_000);
    expect(uebersicht.bezahltCent).toBe(0);
  });
});

describe("Prognose (informativ)", () => {
  it("zeigt eine prognostizierte Ueberschreitung ohne Freigabepflicht", () => {
    const uebersicht = berechneBudget(BUDGET, [
      buchung({ status: "ANGEFRAGT", geplantCent: 300_000 }),
      buchung({ status: "BESTAETIGT", bestaetigtCent: 800_000 }),
    ]);
    // Verbindlich 80 % -> gruen und ohne Freigabe.
    expect(uebersicht.status).toBe("GRUEN");
    expect(uebersicht.freigabeErforderlich).toBe(false);
    // Prognose 1.100.000 -> informative Ueberschreitung.
    expect(uebersicht.prognoseCent).toBe(1_100_000);
    expect(uebersicht.prognoseUeberschreitungCent).toBe(100_000);
  });
});

describe("Fehlendes und ungueltiges Budget", () => {
  it("meldet KEIN_BUDGET ohne Auslastung und ohne Freigabe", () => {
    const uebersicht = berechneBudget(null, [buchung({ status: "BESTAETIGT", bestaetigtCent: 500_000 })]);
    expect(uebersicht.status).toBe("KEIN_BUDGET");
    expect(uebersicht.auslastungProzent).toBeNull();
    expect(uebersicht.verbleibendCent).toBeNull();
    expect(uebersicht.freigabeErforderlich).toBe(false);
    expect(uebersicht.warnung).toBe(false);
    // Die Kosten selbst werden trotzdem ausgewiesen.
    expect(uebersicht.verbindlichCent).toBe(500_000);
  });

  it("behandelt negative und ungueltige Budgets als kein Budget", () => {
    expect(berechneBudget(-1, []).status).toBe("KEIN_BUDGET");
    expect(berechneBudget(Number.NaN, []).status).toBe("KEIN_BUDGET");
  });

  it("ignoriert ungueltige Betraege, ohne NaN zu erzeugen", () => {
    const uebersicht = berechneBudget(BUDGET, [
      buchung({ status: "BESTAETIGT", bestaetigtCent: Number.NaN }),
      buchung({ status: "ANGEFRAGT", geplantCent: 100_000 }),
    ]);
    expect(uebersicht.verbindlichCent).toBe(0);
    expect(uebersicht.geplantCent).toBe(100_000);
    expect(Number.isNaN(uebersicht.prognoseCent)).toBe(false);
  });
});

describe("freigabeErforderlichFuer", () => {
  it("greift erst strikt ueber 100 %", () => {
    expect(freigabeErforderlichFuer(BUDGET, 900_000, 100_000)).toBe(false);
    expect(freigabeErforderlichFuer(BUDGET, 900_000, 100_001)).toBe(true);
    expect(freigabeErforderlichFuer(BUDGET, 1_100_000, 0)).toBe(true);
  });

  it("ist ohne gueltiges Budget nie freigabepflichtig", () => {
    expect(freigabeErforderlichFuer(null, 0, 500_000)).toBe(false);
  });
});

describe("zeigtPrognoseUeberschreitung", () => {
  it("zeigt die Prognose-Ueberschreitung nur bei offenen Anfragen", () => {
    const mitAnfrage = berechneBudget(BUDGET, [
      buchung({ status: "ANGEFRAGT", geplantCent: 300_000 }),
      buchung({ status: "BESTAETIGT", bestaetigtCent: 800_000 }),
    ]);
    expect(zeigtPrognoseUeberschreitung(mitAnfrage)).toBe(true);
  });

  it("zeigt die Prognose-Ueberschreitung nicht, wenn sie die verbindliche Ueberschreitung nur doppeln wuerde", () => {
    const ohneAnfrage = berechneBudget(BUDGET, [buchung({ status: "BESTAETIGT", bestaetigtCent: 1_100_000 })]);
    expect(ohneAnfrage.prognoseUeberschreitungCent).toBe(100_000);
    expect(zeigtPrognoseUeberschreitung(ohneAnfrage)).toBe(false);
  });

  it("zeigt keine Prognose-Ueberschreitung ohne Ueberschreitung", () => {
    const unkritisch = berechneBudget(BUDGET, [
      buchung({ status: "ANGEFRAGT", geplantCent: 100_000 }),
      buchung({ status: "BESTAETIGT", bestaetigtCent: 400_000 }),
    ]);
    expect(zeigtPrognoseUeberschreitung(unkritisch)).toBe(false);
  });
});

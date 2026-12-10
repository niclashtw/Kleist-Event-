import { describe, expect, it } from "vitest";
import { berechneAnzahlung, erforderlicheAnzahlungCent, summeAnzahlungenCent } from "@/lib/anzahlung";

describe("erforderlicheAnzahlungCent (BR01: 30 %)", () => {
  it("berechnet 30 % des Auftragswerts", () => {
    expect(erforderlicheAnzahlungCent(100000)).toBe(30000);
    expect(erforderlicheAnzahlungCent(2450000)).toBe(735000);
  });

  it("rundet kaufmaennisch auf Cent", () => {
    expect(erforderlicheAnzahlungCent(333)).toBe(100);
    expect(erforderlicheAnzahlungCent(5)).toBe(2);
    expect(erforderlicheAnzahlungCent(1)).toBe(0);
  });

  it("gibt ohne gueltiges Budget null zurueck", () => {
    expect(erforderlicheAnzahlungCent(null)).toBeNull();
    expect(erforderlicheAnzahlungCent(undefined)).toBeNull();
    expect(erforderlicheAnzahlungCent(0)).toBeNull();
    expect(erforderlicheAnzahlungCent(-100)).toBeNull();
    expect(erforderlicheAnzahlungCent(Number.NaN)).toBeNull();
  });
});

describe("summeAnzahlungenCent", () => {
  it("addiert Teilzahlungen centgenau", () => {
    expect(summeAnzahlungenCent([{ betragCent: 100000 }, { betragCent: 25000 }])).toBe(125000);
    expect(summeAnzahlungenCent([])).toBe(0);
  });

  it("rechnet zukuenftige Zahlungen noch nicht an", () => {
    const heute = new Date("2027-05-10T08:00:00");
    const anzahlungen = [
      { betragCent: 100000, eingangAm: new Date("2027-05-01T00:00:00") },
      { betragCent: 200000, eingangAm: new Date("2027-05-20T00:00:00") },
    ];
    expect(summeAnzahlungenCent(anzahlungen, heute)).toBe(100000);
    // Heutiges Datum zaehlt mit.
    expect(summeAnzahlungenCent([{ betragCent: 50000, eingangAm: new Date("2027-05-10T00:00:00") }], heute)).toBe(50000);
  });
});

describe("berechneAnzahlung (BR01)", () => {
  it("ist ohne Zahlung offen und gesperrt", () => {
    const uebersicht = berechneAnzahlung(1000000, 0);
    expect(uebersicht.status).toBe("OFFEN");
    expect(uebersicht.erforderlicheCent).toBe(300000);
    expect(uebersicht.fehlendCent).toBe(300000);
    expect(uebersicht.freigegeben).toBe(false);
  });

  it("ist unter 30 % angezahlt und weiter gesperrt", () => {
    const uebersicht = berechneAnzahlung(1000000, 299999);
    expect(uebersicht.status).toBe("ANGEZAHLT");
    expect(uebersicht.fehlendCent).toBe(1);
    expect(uebersicht.freigegeben).toBe(false);
  });

  it("gibt exakt bei 30 % frei", () => {
    const uebersicht = berechneAnzahlung(1000000, 300000);
    expect(uebersicht.status).toBe("BEZAHLT");
    expect(uebersicht.fehlendCent).toBe(0);
    expect(uebersicht.freigegeben).toBe(true);
  });

  it("bleibt ueber 30 % freigegeben", () => {
    const uebersicht = berechneAnzahlung(1000000, 500000);
    expect(uebersicht.status).toBe("BEZAHLT");
    expect(uebersicht.freigegeben).toBe(true);
  });

  it("sperrt ohne gueltiges Budget trotz Zahlung", () => {
    const uebersicht = berechneAnzahlung(null, 500000);
    expect(uebersicht.erforderlicheCent).toBeNull();
    expect(uebersicht.freigegeben).toBe(false);
    expect(uebersicht.sperrgrund).toBeTruthy();
  });
});

describe("berechneAnzahlung: Kundenueberzahlung", () => {
  it("weist eine Ueberzahlung ueber dem Auftragswert aus", () => {
    const uebersicht = berechneAnzahlung(1000000, 1200000);
    expect(uebersicht.ueberzahlungCent).toBe(200000);
    expect(uebersicht.freigegeben).toBe(true);
  });

  it("ist ohne Ueberzahlung 0", () => {
    expect(berechneAnzahlung(1000000, 1000000).ueberzahlungCent).toBe(0);
    expect(berechneAnzahlung(1000000, 400000).ueberzahlungCent).toBe(0);
  });

  it("ist ohne gueltiges Budget 0", () => {
    expect(berechneAnzahlung(null, 500000).ueberzahlungCent).toBe(0);
    expect(berechneAnzahlung(0, 500000).ueberzahlungCent).toBe(0);
  });
});

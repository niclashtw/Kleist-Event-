import { describe, expect, it } from "vitest";
import { berechneBuchungZahlungsstand, berechneFinanzuebersicht } from "@/lib/finanzen";
import type { RechnungBasis } from "@/lib/rechnungen";

const HEUTE = new Date(Date.UTC(2026, 11, 11));

function rechnung(over: Partial<RechnungBasis> & { id: string }): RechnungBasis {
  return { richtung: "AUSGANG", art: "REST", status: "FESTGESCHRIEBEN", betragCent: 0, ...over };
}

describe("berechneBuchungZahlungsstand", () => {
  it("Beispiel: historisch bezahlt 5.000 € + Nachtrag 500 € + neue Zahlung 500 €", () => {
    const stand = berechneBuchungZahlungsstand({
      status: "BEZAHLT",
      bestaetigtCent: 500000,
      verbindlicheKostenCent: 550000,
      dokumentierteZahlungenCent: 50000,
    });
    expect(stand.historischerStandCent).toBe(500000);
    expect(stand.beruecksichtigterStandCent).toBe(550000);
    expect(stand.differenzCent).toBe(0);
  });

  it("steigt nicht auf 10.500 €, wenn später auch die ursprüngliche Zahlung dokumentiert wird", () => {
    const stand = berechneBuchungZahlungsstand({
      status: "BEZAHLT",
      bestaetigtCent: 500000,
      verbindlicheKostenCent: 550000,
      dokumentierteZahlungenCent: 550000,
    });
    expect(stand.beruecksichtigterStandCent).toBe(550000);
    expect(stand.verbleibenderHistorischerCent).toBe(0);
  });

  it("ohne manuellen Bezahlt-Status zählt nur die dokumentierte Zahlung", () => {
    const stand = berechneBuchungZahlungsstand({
      status: "BESTAETIGT",
      bestaetigtCent: 500000,
      verbindlicheKostenCent: 500000,
      dokumentierteZahlungenCent: 200000,
    });
    expect(stand.historischerStandCent).toBe(0);
    expect(stand.beruecksichtigterStandCent).toBe(200000);
    expect(stand.differenzCent).toBe(300000);
  });

  it("weist Überzahlung oberhalb der verbindlichen Kosten aus", () => {
    const stand = berechneBuchungZahlungsstand({
      status: "BESTAETIGT",
      bestaetigtCent: 500000,
      verbindlicheKostenCent: 500000,
      dokumentierteZahlungenCent: 550000,
    });
    expect(stand.beruecksichtigterStandCent).toBe(500000);
    expect(stand.ueberzahlungCent).toBe(50000);
  });
});

describe("berechneFinanzuebersicht", () => {
  const rechnungen: RechnungBasis[] = [
    rechnung({ id: "a", art: "ANZAHLUNG", betragCent: 600000, anzahlungen: [{ betragCent: 600000, eingangAm: HEUTE, rechnungId: "a" }] }),
    rechnung({ id: "r", art: "REST", betragCent: 1400000, zahlungen: [{ betragCent: 500000, zahlungsdatum: HEUTE }] }),
    rechnung({ id: "d1", richtung: "EINGANG", art: "DIENSTLEISTER", betragCent: 300000, zahlungen: [{ betragCent: 100000, zahlungsdatum: HEUTE }] }),
    rechnung({ id: "entwurf", art: "REST", status: "ENTWURF", betragCent: 999999 }),
  ];

  const uebersicht = berechneFinanzuebersicht({
    auftragswertCent: 2000000,
    verbindlicheDienstleisterkostenCent: 500000,
    rechnungen,
    anzahlungen: [
      { betragCent: 600000, eingangAm: HEUTE, rechnungId: "a" },
      { betragCent: 150000, eingangAm: HEUTE, rechnungId: null },
    ],
    buchungen: [],
    heute: HEUTE,
  });

  it("zählt Entwürfe nicht als Forderung/Verbindlichkeit", () => {
    expect(uebersicht.gestellteKundenrechnungenCent).toBe(2000000);
    expect(uebersicht.eingegangeneDienstleisterrechnungenCent).toBe(300000);
  });

  it("vereinigt Anzahlungen und Zahlungen ohne Doppelzählung", () => {
    expect(uebersicht.erhalteneKundenzahlungenCent).toBe(600000 + 150000 + 500000);
  });

  it("weist nicht zugeordnete Zahlungseingänge getrennt aus", () => {
    expect(uebersicht.nichtZugeordneteKundenzahlungenCent).toBe(150000);
  });

  it("berechnet offene Forderungen nur aus festgeschriebenen Rechnungen", () => {
    // Anzahlung 600.000 vollständig beglichen (0 offen), Rest 1.400.000 - 500.000 = 900.000 offen.
    expect(uebersicht.offeneKundenrechnungenCent).toBe(900000);
  });

  it("lässt Überzahlungen und nicht zugeordnete Anzahlungen andere offene Rechnungen nicht ausgleichen", () => {
    const uebersicht = berechneFinanzuebersicht({
      auftragswertCent: 2000000,
      verbindlicheDienstleisterkostenCent: 0,
      rechnungen: [
        rechnung({ id: "ueberzahlt", betragCent: 100000, zahlungen: [{ betragCent: 150000, zahlungsdatum: HEUTE }] }),
        rechnung({ id: "offen", betragCent: 200000 }),
      ],
      anzahlungen: [{ betragCent: 500000, eingangAm: HEUTE, rechnungId: null }],
      buchungen: [],
      heute: HEUTE,
    });
    // Nur "offen" ist offen; die Überzahlung von "ueberzahlt" und die nicht zugeordnete Anzahlung
    // gleichen sie nicht aus und werden getrennt ausgewiesen.
    expect(uebersicht.offeneKundenrechnungenCent).toBe(200000);
    expect(uebersicht.nichtZugeordneteKundenzahlungenCent).toBe(500000);
  });

  it("berechnet offene Dienstleisterrechnungen", () => {
    expect(uebersicht.offeneDienstleisterrechnungenCent).toBe(200000);
  });

  it("berechnet kalkulatorische Marge und Zahlungsüberschuss", () => {
    expect(uebersicht.kalkulatorischeMargeCent).toBe(2000000 - 500000);
    expect(uebersicht.dokumentierterZahlungsueberschussCent).toBe(600000 + 150000 + 500000 - 100000);
  });

  it("berechnet noch nicht abgerechnete verbindliche Kosten", () => {
    expect(uebersicht.nochNichtAbgerechneteKostenCent).toBe(200000);
  });

  it("gibt historische manuelle Zahlungsstände nicht als dokumentierte Zahlungen aus", () => {
    const mitHistorisch = berechneFinanzuebersicht({
      auftragswertCent: 2000000,
      verbindlicheDienstleisterkostenCent: 500000,
      rechnungen: [],
      anzahlungen: [],
      buchungen: [
        { id: "b", status: "BEZAHLT", bestaetigtCent: 500000, verbindlicheKostenCent: 500000, dokumentierteZahlungenCent: 0 },
      ],
      heute: HEUTE,
    });
    expect(mitHistorisch.dokumentierteDienstleisterzahlungenCent).toBe(0);
    expect(mitHistorisch.historischeManuelleZahlungsstaendeCent).toBe(500000);
  });
});

import { describe, expect, it } from "vitest";
import {
  bezahlterBetragCent,
  berechneRechnungsKennzahlen,
  berechneZahlungsstatus,
  istUeberfaellig,
  pruefeRechnungsKonsistenz,
  summeZahlungenCent,
} from "@/lib/rechnungen";

const HEUTE = new Date(Date.UTC(2026, 11, 11)); // 11.12.2026

describe("Rechnungs-Zahlungsstatus", () => {
  it("leitet Offen/Teilweise/Bezahlt/Überzahlt korrekt ab", () => {
    expect(berechneZahlungsstatus(10000, 0)).toBe("OFFEN");
    expect(berechneZahlungsstatus(10000, 4000)).toBe("TEILWEISE_BEZAHLT");
    expect(berechneZahlungsstatus(10000, 10000)).toBe("BEZAHLT");
    expect(berechneZahlungsstatus(10000, 12000)).toBe("UEBERZAHLT");
  });
});

describe("bezahlterBetragCent", () => {
  it("nutzt für Anzahlungsrechnungen die Anzahlungen (zentrale Quelle)", () => {
    const betrag = bezahlterBetragCent(
      {
        id: "r1",
        richtung: "AUSGANG",
        art: "ANZAHLUNG",
        status: "FESTGESCHRIEBEN",
        betragCent: 600000,
        anzahlungen: [{ betragCent: 400000, eingangAm: HEUTE }],
        zahlungen: [{ betragCent: 999999, zahlungsdatum: HEUTE }],
      },
      HEUTE,
    );
    expect(betrag).toBe(400000);
  });

  it("nutzt für alle übrigen Rechnungen die Zahlungen", () => {
    const betrag = bezahlterBetragCent(
      {
        id: "r2",
        richtung: "EINGANG",
        art: "DIENSTLEISTER",
        status: "FESTGESCHRIEBEN",
        betragCent: 500000,
        anzahlungen: [{ betragCent: 123, eingangAm: HEUTE }],
        zahlungen: [
          { betragCent: 200000, zahlungsdatum: HEUTE },
          { betragCent: 100000, zahlungsdatum: HEUTE },
        ],
      },
      HEUTE,
    );
    expect(betrag).toBe(300000);
  });

  it("zählt zukünftige Zahlungen nicht als tatsächlich geleistet", () => {
    const zukunft = new Date(Date.UTC(2099, 0, 1));
    expect(summeZahlungenCent([{ betragCent: 1000, zahlungsdatum: zukunft }], HEUTE)).toBe(0);
    expect(summeZahlungenCent([{ betragCent: 1000, zahlungsdatum: HEUTE }], HEUTE)).toBe(1000);
  });
});

describe("Überfälligkeit", () => {
  const rechnung = { status: "FESTGESCHRIEBEN", faelligkeit: new Date(Date.UTC(2026, 11, 1)) };

  it("ist überfällig, wenn Fälligkeit überschritten und offen", () => {
    expect(istUeberfaellig(rechnung, 10000, 0, HEUTE)).toBe(true);
  });

  it("ist nicht überfällig, wenn bezahlt", () => {
    expect(istUeberfaellig(rechnung, 10000, 10000, HEUTE)).toBe(false);
  });

  it("ist ohne Fälligkeit nie überfällig (keine erfundene Frist)", () => {
    expect(istUeberfaellig({ status: "FESTGESCHRIEBEN", faelligkeit: null }, 10000, 0, HEUTE)).toBe(false);
  });

  it("ist im Entwurf nie überfällig", () => {
    expect(istUeberfaellig({ status: "ENTWURF", faelligkeit: rechnung.faelligkeit }, 10000, 0, HEUTE)).toBe(false);
  });
});

describe("Konsistenzregeln (Richtung/Art/Buchung)", () => {
  it("erlaubt Ausgangsrechnung ohne Buchung", () => {
    expect(pruefeRechnungsKonsistenz({ richtung: "AUSGANG", art: "ANZAHLUNG", buchungId: null })).toBeNull();
    expect(pruefeRechnungsKonsistenz({ richtung: "AUSGANG", art: "REST", buchungId: null })).toBeNull();
  });
  it("verlangt für Dienstleisterrechnungen eine Buchung", () => {
    expect(pruefeRechnungsKonsistenz({ richtung: "EINGANG", art: "DIENSTLEISTER", buchungId: null })).not.toBeNull();
    expect(pruefeRechnungsKonsistenz({ richtung: "EINGANG", art: "DIENSTLEISTER", buchungId: "b1" })).toBeNull();
  });
  it("lehnt widersprüchliche Kombinationen ab", () => {
    expect(pruefeRechnungsKonsistenz({ richtung: "EINGANG", art: "REST", buchungId: null })).not.toBeNull();
    expect(pruefeRechnungsKonsistenz({ richtung: "AUSGANG", art: "DIENSTLEISTER", buchungId: "b1" })).not.toBeNull();
    expect(pruefeRechnungsKonsistenz({ richtung: "AUSGANG", art: "REST", buchungId: "b1" })).not.toBeNull();
  });
});

describe("Rechnungs-Kennzahlen", () => {
  it("berechnet offen, überzahlt und Zahlungsdatum", () => {
    const kennzahlen = berechneRechnungsKennzahlen(
      {
        id: "r",
        richtung: "EINGANG",
        art: "DIENSTLEISTER",
        status: "FESTGESCHRIEBEN",
        betragCent: 500000,
        versandAm: null,
        faelligkeit: new Date(Date.UTC(2026, 11, 20)),
        zahlungen: [
          { betragCent: 200000, zahlungsdatum: new Date(Date.UTC(2026, 11, 5)) },
          { betragCent: 100000, zahlungsdatum: new Date(Date.UTC(2026, 11, 10)) },
        ],
      },
      HEUTE,
    );
    expect(kennzahlen.bezahltCent).toBe(300000);
    expect(kennzahlen.offenCent).toBe(200000);
    expect(kennzahlen.status).toBe("TEILWEISE_BEZAHLT");
    expect(kennzahlen.ueberfaellig).toBe(false);
    expect(kennzahlen.zahlungsdatum?.toISOString()).toBe(new Date(Date.UTC(2026, 11, 10)).toISOString());
  });
});

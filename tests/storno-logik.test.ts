import { describe, expect, it } from "vitest";
import { berechneChecklistenFortschritt, berechneStornoFinanzuebersicht, ermittleGebuehrOrientierung } from "@/lib/storno";

const kontext = {
  vertragswertCent: 1_000_000,
  buchungswertCent: 1_000_000,
  veranstaltungswertCent: 2_000_000,
};

describe("Stornogebühren – rechnerische Orientierung", () => {
  it("berechnet eine eindeutige prozentuale Gebühr auf den Vertragswert", () => {
    const ergebnis = ermittleGebuehrOrientierung({
      stufen: [{ id: "s1", bezeichnung: "Bis 30 Tage", fristTage: 30, gebuehrProzent: 20, gebuehrCent: null, bezugsgroesse: "Vertragswert" }],
      abgesagtAm: new Date("2027-05-25T00:00:00Z"),
      veranstaltungsdatum: new Date("2027-06-01T00:00:00Z"),
      ...kontext,
    });
    expect(ergebnis.status).toBe("ORIENTIERUNG");
    expect(ergebnis.gebuehrCent).toBe(200_000);
    expect(ergebnis.bezugsbasisLabel).toBe("Vertragswert");
  });

  it("berechnet keine Zahl bei unklarer Bezugsgröße", () => {
    const ergebnis = ermittleGebuehrOrientierung({
      stufen: [{ id: "s1", bezeichnung: null, fristTage: 30, gebuehrProzent: 20, gebuehrCent: null, bezugsgroesse: "nach Aufwand" }],
      abgesagtAm: new Date("2027-05-25T00:00:00Z"),
      veranstaltungsdatum: new Date("2027-06-01T00:00:00Z"),
      ...kontext,
    });
    expect(ergebnis.status).toBe("MEHRDEUTIG");
    expect(ergebnis.gebuehrCent).toBeNull();
  });

  it("verweigert die Berechnung bei mehrdeutigen gleichzeitigen Stufen", () => {
    const ergebnis = ermittleGebuehrOrientierung({
      stufen: [
        { id: "s1", bezeichnung: "A", fristTage: 14, gebuehrProzent: 50, gebuehrCent: null, bezugsgroesse: "Vertragswert" },
        { id: "s2", bezeichnung: "B", fristTage: 14, gebuehrProzent: 80, gebuehrCent: null, bezugsgroesse: "Vertragswert" },
      ],
      abgesagtAm: new Date("2027-05-28T00:00:00Z"),
      veranstaltungsdatum: new Date("2027-06-01T00:00:00Z"),
      ...kontext,
    });
    expect(ergebnis.status).toBe("MEHRDEUTIG");
  });

  it("berechnet einen Festbetrag ohne Bezugsgröße", () => {
    const ergebnis = ermittleGebuehrOrientierung({
      stufen: [{ id: "s1", bezeichnung: null, fristTage: 30, gebuehrProzent: null, gebuehrCent: 250_00, bezugsgroesse: null }],
      abgesagtAm: new Date("2027-05-25T00:00:00Z"),
      veranstaltungsdatum: new Date("2027-06-01T00:00:00Z"),
      ...kontext,
    });
    expect(ergebnis.status).toBe("ORIENTIERUNG");
    expect(ergebnis.gebuehrCent).toBe(250_00);
  });

  it("liefert keine Grundlage, wenn zum Absagezeitpunkt keine Stufe greift", () => {
    const ergebnis = ermittleGebuehrOrientierung({
      stufen: [{ id: "s1", bezeichnung: null, fristTage: 3, gebuehrProzent: 50, gebuehrCent: null, bezugsgroesse: "Vertragswert" }],
      abgesagtAm: new Date("2027-05-01T00:00:00Z"),
      veranstaltungsdatum: new Date("2027-06-01T00:00:00Z"),
      ...kontext,
    });
    expect(ergebnis.status).toBe("KEINE_GRUNDLAGE");
  });
});

describe("Stornierungscheckliste und Finanzen", () => {
  it("berechnet den Fortschritt der Checkliste", () => {
    const fortschritt = berechneChecklistenFortschritt([
      { erledigt: true },
      { erledigt: false },
      { erledigt: false },
      { erledigt: false },
    ]);
    expect(fortschritt).toMatchObject({ gesamt: 4, erledigt: 1, offen: 3, prozent: 25 });
  });

  it("zählt Stornokosten und Rückzahlungen getrennt ohne Doppelzählung", () => {
    const finanz = berechneStornoFinanzuebersicht([
      { richtung: "STORNOGEBUEHR_DIENSTLEISTER", status: "VEREINBART", betragCent: 200_000 },
      { richtung: "STORNOGEBUEHR_DIENSTLEISTER", status: "GESCHAETZT", betragCent: 50_000 },
      { richtung: "RUECKZAHLUNG_KUNDE", status: "VEREINBART", betragCent: 30_000 },
      { richtung: "SONSTIGES", status: "UNGEPRUEFT", betragCent: 10_000 },
    ]);
    expect(finanz.stornogebuehrenVereinbartCent).toBe(200_000);
    expect(finanz.stornogebuehrenMoeglichCent).toBe(50_000);
    expect(finanz.rueckzahlungenVereinbartCent).toBe(30_000);
    expect(finanz.ungeklaerteCent).toBe(10_000);
  });
});

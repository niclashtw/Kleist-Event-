import { describe, expect, it } from "vitest";
import {
  berechneDashboardKennzahlen,
  erkenneStatusKonflikte,
  istAktiveVeranstaltung,
  istPotenzielleVeranstaltung,
  waehleNaechsteVeranstaltungen,
  type DashboardVeranstaltung,
} from "@/lib/dashboard";

function veranstaltung(
  veranstaltungsstatus: string,
  angebotsstatus = "OFFEN",
  budgetCent: number | null = 1_000_00,
): DashboardVeranstaltung {
  return { veranstaltungsstatus, angebotsstatus, budgetCent };
}

describe("Dashboard-Kennzahlen", () => {
  it("zaehlt nur bestaetigte Veranstaltungen zum gesicherten Auftragsvolumen", () => {
    const kennzahlen = berechneDashboardKennzahlen({
      kundenAnzahl: 3,
      veranstaltungen: [
        veranstaltung("BESTAETIGT", "ANGENOMMEN", 1_000_000),
        veranstaltung("GEPLANT", "OFFEN", 500_000),
      ],
    });

    expect(kennzahlen.kundenAnzahl).toBe(3);
    expect(kennzahlen.gesichertesAuftragsvolumenCent).toBe(1_000_000);
    expect(kennzahlen.gesicherteVeranstaltungen).toBe(1);
    expect(kennzahlen.unverbindlichesPotenzialCent).toBe(500_000);
    expect(kennzahlen.potenzialVeranstaltungen).toBe(1);
    expect(kennzahlen.aktiveVeranstaltungen).toBe(2);
  });

  it("zählt geplante Veranstaltungen mit offenem, versendetem oder angenommenem Angebot nur als Potenzial", () => {
    for (const angebotsstatus of ["OFFEN", "VERSENDET", "ANGENOMMEN"]) {
      const kennzahlen = berechneDashboardKennzahlen({
        kundenAnzahl: 0,
        veranstaltungen: [veranstaltung("GEPLANT", angebotsstatus, 250_000)],
      });
      expect(kennzahlen.unverbindlichesPotenzialCent).toBe(250_000);
      expect(kennzahlen.gesichertesAuftragsvolumenCent).toBe(0);
    }
  });

  it("zaehlt geplante Veranstaltungen mit abgelehntem Angebot weder zum Volumen noch zum Potenzial", () => {
    const kennzahlen = berechneDashboardKennzahlen({
      kundenAnzahl: 0,
      veranstaltungen: [veranstaltung("GEPLANT", "ABGELEHNT", 400_000)],
    });
    expect(kennzahlen.unverbindlichesPotenzialCent).toBe(0);
    expect(kennzahlen.gesichertesAuftragsvolumenCent).toBe(0);
    expect(kennzahlen.potenzialVeranstaltungen).toBe(0);
    // Abgelehntes Angebot: weder Volumen noch aktiv gezaehlt (Daten bleiben erhalten).
    expect(kennzahlen.aktiveVeranstaltungen).toBe(0);
  });

  it("zählt eine geplante Veranstaltung wieder als aktiv, sobald das Angebot erneut geoeffnet ist", () => {
    expect(istAktiveVeranstaltung(veranstaltung("GEPLANT", "ABGELEHNT"))).toBe(false);
    expect(istAktiveVeranstaltung(veranstaltung("GEPLANT", "OFFEN"))).toBe(true);
    expect(istAktiveVeranstaltung(veranstaltung("GEPLANT", "VERSENDET"))).toBe(true);
    expect(istAktiveVeranstaltung(veranstaltung("GEPLANT", "ANGENOMMEN"))).toBe(true);
    expect(istAktiveVeranstaltung(veranstaltung("BESTAETIGT", "ABGELEHNT"))).toBe(true);

    const wiederAktiv = berechneDashboardKennzahlen({
      kundenAnzahl: 0,
      veranstaltungen: [veranstaltung("GEPLANT", "OFFEN", 400_000)],
    });
    expect(wiederAktiv.aktiveVeranstaltungen).toBe(1);
  });

  it("schliesst abgesagte Veranstaltungen aus allen aktiven Kennzahlen aus", () => {
    const kennzahlen = berechneDashboardKennzahlen({
      kundenAnzahl: 0,
      veranstaltungen: [veranstaltung("ABGESAGT", "ANGENOMMEN", 900_000)],
    });
    expect(kennzahlen.aktiveVeranstaltungen).toBe(0);
    expect(kennzahlen.gesichertesAuftragsvolumenCent).toBe(0);
    expect(kennzahlen.unverbindlichesPotenzialCent).toBe(0);
    expect(kennzahlen.abgeschlossenesAuftragsvolumenCent).toBe(0);
    expect(kennzahlen.abgesagteVeranstaltungen).toBe(1);
  });

  it("weist durchgefuehrte Veranstaltungen separat als abgeschlossenes Auftragsvolumen aus", () => {
    const kennzahlen = berechneDashboardKennzahlen({
      kundenAnzahl: 0,
      veranstaltungen: [veranstaltung("DURCHGEFUEHRT", "ANGENOMMEN", 700_000)],
    });
    expect(kennzahlen.abgeschlossenesAuftragsvolumenCent).toBe(700_000);
    expect(kennzahlen.abgeschlosseneVeranstaltungen).toBe(1);
    expect(kennzahlen.aktiveVeranstaltungen).toBe(0);
    expect(kennzahlen.gesichertesAuftragsvolumenCent).toBe(0);
    expect(kennzahlen.unverbindlichesPotenzialCent).toBe(0);
  });

  it("zaehlt jede Veranstaltung genau einmal (keine Doppelzaehlung)", () => {
    const kennzahlen = berechneDashboardKennzahlen({
      kundenAnzahl: 0,
      veranstaltungen: [
        veranstaltung("BESTAETIGT", "ANGENOMMEN", 100_000),
        veranstaltung("GEPLANT", "OFFEN", 200_000),
        veranstaltung("GEPLANT", "ABGELEHNT", 300_000),
        veranstaltung("DURCHGEFUEHRT", "ANGENOMMEN", 400_000),
        veranstaltung("ABGESAGT", "ANGENOMMEN", 500_000),
      ],
    });

    // Gesichert + Potenzial + Abgeschlossen + Abgesagt = eindeutige Kategorien.
    expect(kennzahlen.gesichertesAuftragsvolumenCent).toBe(100_000);
    expect(kennzahlen.unverbindlichesPotenzialCent).toBe(200_000);
    expect(kennzahlen.abgeschlossenesAuftragsvolumenCent).toBe(400_000);
    expect(kennzahlen.abgesagteVeranstaltungen).toBe(1);
    // Das abgelehnte geplante Projekt steuert kein Volumen bei.
    expect(kennzahlen.potenzialVeranstaltungen).toBe(1);
  });

  it("behandelt fehlende Budgets als 0", () => {
    const kennzahlen = berechneDashboardKennzahlen({
      kundenAnzahl: 0,
      veranstaltungen: [veranstaltung("BESTAETIGT", "ANGENOMMEN", null)],
    });
    expect(kennzahlen.gesichertesAuftragsvolumenCent).toBe(0);
    expect(kennzahlen.gesicherteVeranstaltungen).toBe(1);
  });

  it("liefert bei leerem Datenbestand nur Nullen", () => {
    const kennzahlen = berechneDashboardKennzahlen({ kundenAnzahl: 0, veranstaltungen: [] });
    expect(kennzahlen).toEqual({
      kundenAnzahl: 0,
      aktiveVeranstaltungen: 0,
      gesichertesAuftragsvolumenCent: 0,
      gesicherteVeranstaltungen: 0,
      unverbindlichesPotenzialCent: 0,
      potenzialVeranstaltungen: 0,
      abgeschlossenesAuftragsvolumenCent: 0,
      abgeschlosseneVeranstaltungen: 0,
      abgesagteVeranstaltungen: 0,
      statusKonflikte: 0,
    });
  });

  it("meldet widerspruechliche Statuskombinationen, ohne die Zuordnung zu aendern", () => {
    const konflikt = veranstaltung("BESTAETIGT", "ABGELEHNT", 100_000);
    expect(erkenneStatusKonflikte(konflikt)).toContain("BESTAETIGT_ODER_DURCHGEFUEHRT_MIT_ABGELEHNTEM_ANGEBOT");

    const kennzahlen = berechneDashboardKennzahlen({ kundenAnzahl: 0, veranstaltungen: [konflikt] });
    expect(kennzahlen.statusKonflikte).toBe(1);
    // Der Veranstaltungsstatus bleibt massgeblich: bestaetigt -> gesichert.
    expect(kennzahlen.gesichertesAuftragsvolumenCent).toBe(100_000);
  });

  it("erkennt Potenzial nur fuer geplante, nicht abgelehnte Veranstaltungen", () => {
    expect(istPotenzielleVeranstaltung(veranstaltung("GEPLANT", "VERSENDET"))).toBe(true);
    expect(istPotenzielleVeranstaltung(veranstaltung("GEPLANT", "ABGELEHNT"))).toBe(false);
    expect(istPotenzielleVeranstaltung(veranstaltung("BESTAETIGT", "ANGENOMMEN"))).toBe(false);
  });
});

describe("Naechste Veranstaltungen", () => {
  const heute = new Date(Date.UTC(2027, 5, 1)); // 2027-06-01

  function eintrag(
    bezeichnung: string,
    datumIso: string,
    veranstaltungsstatus: string,
    angebotsstatus = "ANGENOMMEN",
  ) {
    return {
      id: bezeichnung,
      bezeichnung,
      datum: new Date(`${datumIso}T00:00:00Z`),
      veranstaltungsstatus,
      angebotsstatus,
    };
  }

  it("filtert vergangene, abgesagte, durchgefuehrte und abgelehnte Projekte", () => {
    const liste = [
      eintrag("Vergangen", "2027-05-01", "GEPLANT"),
      eintrag("Abgesagt", "2027-06-10", "ABGESAGT"),
      eintrag("Durchgefuehrt", "2027-06-12", "DURCHGEFUEHRT"),
      eintrag("Abgelehnt", "2027-06-15", "GEPLANT", "ABGELEHNT"),
      eintrag("Bestaetigt", "2027-06-20", "BESTAETIGT"),
      eintrag("Geplant", "2027-06-05", "GEPLANT", "OFFEN"),
    ];

    const naechste = waehleNaechsteVeranstaltungen(liste, heute);
    expect(naechste.map((veranstaltung) => veranstaltung.bezeichnung)).toEqual(["Geplant", "Bestaetigt"]);
  });

  it("sortiert nach Datum und begrenzt die Anzahl", () => {
    const liste = [
      eintrag("C", "2027-07-01", "GEPLANT"),
      eintrag("A", "2027-06-05", "GEPLANT"),
      eintrag("B", "2027-06-20", "BESTAETIGT"),
    ];
    const naechste = waehleNaechsteVeranstaltungen(liste, heute, 2);
    expect(naechste.map((veranstaltung) => veranstaltung.bezeichnung)).toEqual(["A", "B"]);
  });
});

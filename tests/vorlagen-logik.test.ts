import { describe, expect, it } from "vitest";
import { berechneBudget } from "@/lib/budget";
import { berechneVendorCutoffUebersicht } from "@/lib/cutoff";
import { BUCHUNGSSTATUS, istStatusWechselErlaubt, istUnverbindlich, optionLabel } from "@/lib/options";
import { berechneFaelligkeit, berechneTerminDatum, formatVersatz, zaehleVorlagenElemente } from "@/lib/vorlagen";
import {
  istAbgeschlosseneVeranstaltung,
  istAbgesagteVeranstaltung,
  istAktiveVeranstaltung,
} from "@/lib/dashboard";
import { formatDate } from "@/lib/format";

describe("F-011 Buchungsstatus GEPLANT", () => {
  it("ist ein unverbindlicher Ausgangsstatus mit klarer Beschriftung", () => {
    expect(istUnverbindlich("GEPLANT")).toBe(true);
    expect(optionLabel(BUCHUNGSSTATUS, "GEPLANT")).toBe("Geplant – noch nicht angefragt");
  });

  it("entwickelt sich regulär zu Angefragt, Zugesagt und (über die bestehende Logik) verbindlich weiter", () => {
    expect(istStatusWechselErlaubt("GEPLANT", "ANGEFRAGT")).toBe(true);
    expect(istStatusWechselErlaubt("GEPLANT", "ZUGESAGT")).toBe(true);
    expect(istStatusWechselErlaubt("ANGEFRAGT", "BESTAETIGT")).toBe(true);
    // Kein Rücksprung von einem angefragten Status zurück in die reine Planung.
    expect(istStatusWechselErlaubt("ANGEFRAGT", "GEPLANT")).toBe(false);
  });

  it("zählt in der Budgetprognose, aber nie als verbindlicher Kostenbestandteil", () => {
    const budget = berechneBudget(1_000_00, [
      { id: "b1", status: "GEPLANT", geplantCent: 300_00, bestaetigtCent: null },
    ]);
    expect(budget.geplantCent).toBe(300_00);
    expect(budget.verbindlichCent).toBe(0);
    expect(budget.status).toBe("GRUEN");
  });

  it("wird bei der Cutoff-Überwachung als offene Buchung berücksichtigt", () => {
    const cutoff = berechneVendorCutoffUebersicht({
      datum: new Date(Date.UTC(2027, 5, 15)),
      veranstaltungsstatus: "GEPLANT",
      buchungen: [
        { id: "b1", status: "GEPLANT", leistung: "Catering", geaendertAm: new Date(Date.UTC(2026, 0, 1)), dienstleister: { firma: "Tafelwerk" } },
      ],
      akzeptanzen: [],
      heute: new Date(Date.UTC(2027, 5, 10)),
    });
    expect(cutoff.anzahlOffen).toBe(1);
    expect(cutoff.anzahlOffenOhneAkzeptanz).toBe(1);
    expect(cutoff.status).toBe("UEBERSCHRITTEN");
  });
});

describe("F-011 Vorlagen-Fristen", () => {
  it("berechnet Aufgabenfristen relativ zum neuen Veranstaltungsdatum", () => {
    const datum = new Date(Date.UTC(2027, 5, 15));
    expect(formatDate(berechneFaelligkeit(datum, -14)!)).toBe("01.06.2027");
    expect(formatDate(berechneFaelligkeit(datum, 0)!)).toBe("15.06.2027");
    expect(berechneFaelligkeit(datum, null)).toBeNull();
    expect(berechneFaelligkeit(null, -14)).toBeNull();
  });

  it("berechnet Termindaten relativ und sommerzeitstabil", () => {
    const datum = new Date(Date.UTC(2027, 2, 28)); // kurz vor Sommerzeitbeginn
    expect(formatDate(berechneTerminDatum(datum, -7))).toBe("21.03.2027");
    expect(formatDate(berechneTerminDatum(datum, 7))).toBe("04.04.2027");
  });

  it("beschreibt relative Versätze verständlich", () => {
    expect(formatVersatz(-14)).toBe("14 Tage vor dem Event");
    expect(formatVersatz(3)).toBe("3 Tage nach dem Event");
    expect(formatVersatz(0)).toBe("am Veranstaltungstag");
    expect(formatVersatz(null)).toBe("ohne Frist");
  });

  it("zählt die Planungselemente einer Vorlage", () => {
    expect(
      zaehleVorlagenElemente({ dienstleister: [1, 2], aufgaben: [1], termine: [] }),
    ).toEqual({ dienstleister: 2, aufgaben: 1, termine: 0, gesamt: 3 });
  });
});

describe("F-011 Kundenhistorie-Gruppierung", () => {
  it("trennt aktiv, durchgeführt und abgesagt", () => {
    expect(istAktiveVeranstaltung({ veranstaltungsstatus: "GEPLANT", angebotsstatus: "OFFEN" })).toBe(true);
    expect(istAktiveVeranstaltung({ veranstaltungsstatus: "BESTAETIGT", angebotsstatus: "ANGENOMMEN" })).toBe(true);
    expect(istAbgeschlosseneVeranstaltung({ veranstaltungsstatus: "DURCHGEFUEHRT" })).toBe(true);
    expect(istAbgesagteVeranstaltung({ veranstaltungsstatus: "ABGESAGT" })).toBe(true);
  });

  it("zählt ein abgelehntes Angebot nicht als aktive Veranstaltung", () => {
    expect(istAktiveVeranstaltung({ veranstaltungsstatus: "GEPLANT", angebotsstatus: "ABGELEHNT" })).toBe(false);
  });
});

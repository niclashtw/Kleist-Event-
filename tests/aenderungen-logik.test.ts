import { describe, expect, it } from "vitest";
import { erfordertPruefung, gruppiereAenderungen, vergleicheVeranstaltung } from "@/lib/aenderungen";

const basis = {
  teilnehmerzahl: 80,
  datum: new Date("2027-06-01T00:00:00Z"),
  ort: "Berlin",
  budgetCent: 1_000_000,
  veranstaltungsstatus: "GEPLANT",
};

describe("Veranstaltungsänderungen – Vergleich", () => {
  it("dokumentiert eine Änderung der Teilnehmerzahl von 80 auf 110", () => {
    const aenderungen = vergleicheVeranstaltung(basis, { ...basis, teilnehmerzahl: 110 });
    expect(aenderungen).toHaveLength(1);
    expect(aenderungen[0]).toMatchObject({ art: "TEILNEHMERZAHL", vorherWert: "80", nachherWert: "110" });
  });

  it("erzeugt keine Einträge bei unveränderten Werten", () => {
    expect(vergleicheVeranstaltung(basis, { ...basis })).toEqual([]);
  });

  it("erkennt mehrere gleichzeitig geänderte Felder", () => {
    const aenderungen = vergleicheVeranstaltung(basis, {
      ...basis,
      teilnehmerzahl: 110,
      budgetCent: 1_500_000,
      ort: "Potsdam",
    });
    expect(aenderungen.map((a) => a.art).sort()).toEqual(["AUFTRAGSWERT", "ORT", "TEILNEHMERZAHL"]);
    expect(erfordertPruefung(aenderungen)).toBe(true);
  });

  it("wertet eine reine Statusänderung nicht als prüfpflichtig", () => {
    const aenderungen = vergleicheVeranstaltung(basis, { ...basis, veranstaltungsstatus: "ABGESAGT" });
    expect(aenderungen).toHaveLength(1);
    expect(aenderungen[0].art).toBe("STATUS");
    expect(erfordertPruefung(aenderungen)).toBe(false);
  });

  it("gruppiert zusammengehörige Änderungen nach Gruppe", () => {
    const zeitpunkt = new Date("2026-12-11T10:00:00Z");
    const gruppen = gruppiereAenderungen(
      [
        { id: "b", gruppe: "g1", art: "ORT", feld: "ort", vorherWert: "Berlin", nachherWert: "Potsdam", grund: null, pruefungStatus: "OFFEN", pruefungAm: null, zeitpunkt },
        { id: "a", gruppe: "g1", art: "TEILNEHMERZAHL", feld: "teilnehmerzahl", vorherWert: "80", nachherWert: "110", grund: null, pruefungStatus: "OFFEN", pruefungAm: null, zeitpunkt },
        { id: "c", gruppe: "g2", art: "STATUS", feld: "veranstaltungsstatus", vorherWert: "Geplant", nachherWert: "Abgesagt", grund: "Kunde", pruefungStatus: "KEINE_ERFORDERLICH", pruefungAm: zeitpunkt, zeitpunkt },
      ],
      [{ id: "x", gruppe: "g1", buchungId: "b1", bearbeitungsstatus: "PRUEFUNG_AUSSTEHEND", notiz: null, dienstleister: "Catering", leistung: "Buffet", buchungsstatus: "BESTAETIGT" }],
    );
    expect(gruppen).toHaveLength(2);
    const g1 = gruppen.find((g) => g.gruppe === "g1")!;
    expect(g1.zeilen).toHaveLength(2);
    expect(g1.buchungen).toHaveLength(1);
  });
});

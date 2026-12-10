import { describe, expect, it } from "vitest";
import {
  berechneVendorCutoff,
  berechneVendorCutoffUebersicht,
  cutoffStatusLabel,
  cutoffStatusTone,
  istRisikoakzeptanzGueltig,
  VENDOR_CUTOFF_TAGE,
  VORWARNFRIST_TAGE,
  type AkzeptanzKurz,
  type BuchungKurz,
} from "@/lib/cutoff";
import { toDateInput } from "@/lib/format";

// Zeitpunkte werden als UTC-Mitternacht des jeweiligen deutschen Kalendertags gebaut,
// damit die Tests unabhaengig von der Serverzeitzone sind.
function tag(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

function buchung(id: string, status: string, geaendertAm = tag("2026-01-01")): BuchungKurz {
  return { id, status, leistung: `Leistung ${id}`, geaendertAm, dienstleister: { firma: `Firma ${id}` } };
}

function akzeptanz(
  id: string,
  buchungId: string,
  cutoffAm: Date,
  opts: { zeitpunkt?: Date; zurueckgenommenAm?: Date | null } = {},
): AkzeptanzKurz {
  return {
    id,
    buchungId,
    begruendung: "Bewusst akzeptiert",
    zeitpunkt: opts.zeitpunkt ?? tag("2026-01-02"),
    cutoffAm,
    zurueckgenommenAm: opts.zurueckgenommenAm ?? null,
  };
}

const DATUM = tag("2027-05-22"); // Veranstaltung; Cutoff = 2027-05-01
const CUTOFF = tag("2027-05-01");

describe("Vendor-Cutoff-Berechnung", () => {
  it("liegt exakt 21 Kalendertage vor dem Veranstaltungsdatum", () => {
    expect(VENDOR_CUTOFF_TAGE).toBe(21);
    expect(toDateInput(berechneVendorCutoff(DATUM)!)).toBe("2027-05-01");
  });

  it("rechnet ueber Monats-, Jahres- und Schaltjahrgrenzen", () => {
    expect(toDateInput(berechneVendorCutoff(tag("2027-01-15"))!)).toBe("2026-12-25");
    expect(toDateInput(berechneVendorCutoff(tag("2028-03-01"))!)).toBe("2028-02-09");
  });

  it("ist zurueckhaltend ohne Datum", () => {
    expect(berechneVendorCutoff(null)).toBeNull();
  });
});

describe("Cutoff-Uebersicht (Warnlogik)", () => {
  it("meldet keine erfassten Dienstleister nicht als fertig", () => {
    const uebersicht = berechneVendorCutoffUebersicht({
      datum: DATUM,
      veranstaltungsstatus: "GEPLANT",
      buchungen: [],
      akzeptanzen: [],
      heute: tag("2027-04-20"),
    });
    expect(uebersicht.status).toBe("KEINE_ERFASST");
    expect(uebersicht.warnungAktiv).toBe(false);
    expect(cutoffStatusTone(uebersicht.status)).not.toBe("success");
  });

  it("meldet alle verbindlich bestaetigten Buchungen als abgeschlossen", () => {
    const uebersicht = berechneVendorCutoffUebersicht({
      datum: DATUM,
      veranstaltungsstatus: "GEPLANT",
      buchungen: [buchung("b1", "BESTAETIGT"), buchung("b2", "BEZAHLT")],
      akzeptanzen: [],
      heute: tag("2027-04-20"),
    });
    expect(uebersicht.status).toBe("KEINE_OFFENEN");
    expect(uebersicht.anzahlVerbindlich).toBe(2);
    expect(uebersicht.anzahlOffen).toBe(0);
  });

  it("zaehlt durchgefuehrte und bezahlte Buchungen nicht als offen", () => {
    const uebersicht = berechneVendorCutoffUebersicht({
      datum: DATUM,
      veranstaltungsstatus: "GEPLANT",
      buchungen: [buchung("b1", "DURCHGEFUEHRT"), buchung("b2", "BEZAHLT"), buchung("b3", "ANGEFRAGT")],
      akzeptanzen: [],
      heute: tag("2027-04-20"),
    });
    expect(uebersicht.anzahlOffen).toBe(1);
    expect(uebersicht.anzahlVerbindlich).toBe(2);
  });

  it("ist unauffaellig bei ausreichend Zeit", () => {
    const uebersicht = berechneVendorCutoffUebersicht({
      datum: DATUM,
      veranstaltungsstatus: "GEPLANT",
      buchungen: [buchung("b1", "ANGEFRAGT")],
      akzeptanzen: [],
      heute: tag("2027-04-20"), // 11 Tage bis zum Cutoff
    });
    expect(uebersicht.verbleibendeTage).toBe(11);
    expect(uebersicht.status).toBe("OK");
    expect(uebersicht.warnungAktiv).toBe(true);
  });

  it("warnt ab der Vorwarnfrist (7 Kalendertage)", () => {
    expect(VORWARNFRIST_TAGE).toBe(7);
    const acht = berechneVendorCutoffUebersicht({
      datum: DATUM, veranstaltungsstatus: "GEPLANT",
      buchungen: [buchung("b1", "ZUGESAGT")], akzeptanzen: [], heute: tag("2027-04-23"),
    });
    expect(acht.verbleibendeTage).toBe(8);
    expect(acht.status).toBe("OK");

    const sieben = berechneVendorCutoffUebersicht({
      datum: DATUM, veranstaltungsstatus: "GEPLANT",
      buchungen: [buchung("b1", "ZUGESAGT")], akzeptanzen: [], heute: tag("2027-04-24"),
    });
    expect(sieben.verbleibendeTage).toBe(7);
    expect(sieben.status).toBe("VORWARNUNG");
    expect(sieben.warnungAktiv).toBe(true);
  });

  it("behandelt den Cutoff-Tag selbst als noch nicht ueberschritten", () => {
    const uebersicht = berechneVendorCutoffUebersicht({
      datum: DATUM, veranstaltungsstatus: "GEPLANT",
      buchungen: [buchung("b1", "ANGEFRAGT")], akzeptanzen: [], heute: CUTOFF,
    });
    expect(uebersicht.verbleibendeTage).toBe(0);
    expect(uebersicht.ueberschritten).toBe(false);
    expect(uebersicht.status).toBe("HEUTE");
    expect(uebersicht.warnungAktiv).toBe(true);
  });

  it("meldet die Frist nach dem Cutoff als ueberschritten", () => {
    const uebersicht = berechneVendorCutoffUebersicht({
      datum: DATUM, veranstaltungsstatus: "GEPLANT",
      buchungen: [buchung("b1", "ANGEFRAGT")], akzeptanzen: [], heute: tag("2027-05-04"),
    });
    expect(uebersicht.verbleibendeTage).toBe(-3);
    expect(uebersicht.ueberschritten).toBe(true);
    expect(uebersicht.status).toBe("UEBERSCHRITTEN");
    expect(cutoffStatusTone(uebersicht.status)).toBe("danger");
  });

  it("ueberwacht abgesagte, abgeschlossene und vergangene Veranstaltungen nicht", () => {
    const abgesagt = berechneVendorCutoffUebersicht({
      datum: DATUM, veranstaltungsstatus: "ABGESAGT",
      buchungen: [buchung("b1", "ANGEFRAGT")], akzeptanzen: [], heute: tag("2027-05-04"),
    });
    expect(abgesagt.status).toBe("INAKTIV");
    expect(abgesagt.warnungAktiv).toBe(false);

    const vergangen = berechneVendorCutoffUebersicht({
      datum: tag("2027-01-10"), veranstaltungsstatus: "GEPLANT",
      buchungen: [buchung("b1", "ANGEFRAGT")], akzeptanzen: [], heute: tag("2027-05-04"),
    });
    expect(vergangen.status).toBe("INAKTIV");
    expect(vergangen.warnungAktiv).toBe(false);
  });

  it("meldet fehlendes Veranstaltungsdatum gesondert", () => {
    const uebersicht = berechneVendorCutoffUebersicht({
      datum: null, veranstaltungsstatus: "GEPLANT",
      buchungen: [buchung("b1", "ANGEFRAGT")], akzeptanzen: [], heute: tag("2027-05-04"),
    });
    expect(uebersicht.status).toBe("KEIN_DATUM");
    expect(uebersicht.warnungAktiv).toBe(false);
  });
});

describe("Risikoakzeptanz in der Uebersicht", () => {
  it("zeigt alle offenen Buchungen als bewusst akzeptiert, aber nicht als gruenen Fertig-Status", () => {
    const uebersicht = berechneVendorCutoffUebersicht({
      datum: DATUM, veranstaltungsstatus: "GEPLANT",
      buchungen: [buchung("b1", "ANGEFRAGT"), buchung("b2", "ZUGESAGT")],
      akzeptanzen: [akzeptanz("a1", "b1", CUTOFF), akzeptanz("a2", "b2", CUTOFF)],
      heute: tag("2027-05-04"), // ueberschritten
    });
    expect(uebersicht.status).toBe("RISIKO_AKZEPTIERT");
    expect(uebersicht.warnungAktiv).toBe(false);
    expect(uebersicht.anzahlAkzeptiert).toBe(2);
    expect(cutoffStatusTone(uebersicht.status)).not.toBe("success");
  });

  it("haelt bei gemischten Buchungen die verbleibende offene Buchung als Handlungsbedarf", () => {
    const uebersicht = berechneVendorCutoffUebersicht({
      datum: DATUM, veranstaltungsstatus: "GEPLANT",
      buchungen: [buchung("b1", "ANGEFRAGT"), buchung("b2", "ZUGESAGT"), buchung("b3", "ZUGESAGT")],
      akzeptanzen: [akzeptanz("a1", "b1", CUTOFF), akzeptanz("a2", "b2", CUTOFF)],
      heute: tag("2027-05-04"),
    });
    expect(uebersicht.anzahlOffen).toBe(3);
    expect(uebersicht.anzahlAkzeptiert).toBe(2);
    expect(uebersicht.anzahlOffenOhneAkzeptanz).toBe(1);
    expect(uebersicht.status).toBe("UEBERSCHRITTEN");
    expect(uebersicht.warnungAktiv).toBe(true);
    const ohne = uebersicht.offene.find((eintrag) => eintrag.id === "b3");
    expect(ohne?.aktiveAkzeptanz).toBeNull();
  });

  it("erkennt eine durch eine Buchungsaenderung ungueltig gewordene Akzeptanz", () => {
    const geaendert = buchung("b1", "ZUGESAGT", tag("2027-01-05"));
    const alt = akzeptanz("a1", "b1", CUTOFF, { zeitpunkt: tag("2027-01-02") });
    const uebersicht = berechneVendorCutoffUebersicht({
      datum: DATUM, veranstaltungsstatus: "GEPLANT",
      buchungen: [geaendert], akzeptanzen: [alt], heute: tag("2027-04-20"),
    });
    expect(uebersicht.offene[0].aktiveAkzeptanz).toBeNull();
    expect(uebersicht.offene[0].abgelaufeneAkzeptanz?.id).toBe("a1");
    expect(uebersicht.warnungAktiv).toBe(true);
  });

  it("erkennt eine durch eine Datumsaenderung ungueltig gewordene Akzeptanz", () => {
    const alt = akzeptanz("a1", "b1", tag("2027-04-01")); // alter Cutoff
    const uebersicht = berechneVendorCutoffUebersicht({
      datum: DATUM, veranstaltungsstatus: "GEPLANT",
      buchungen: [buchung("b1", "ZUGESAGT")], akzeptanzen: [alt], heute: tag("2027-04-20"),
    });
    expect(uebersicht.offene[0].aktiveAkzeptanz).toBeNull();
    expect(uebersicht.offene[0].abgelaufeneAkzeptanz?.id).toBe("a1");
  });

  it("behandelt zurueckgenommene Akzeptanzen als offenen Handlungsbedarf", () => {
    const zurueck = akzeptanz("a1", "b1", CUTOFF, { zurueckgenommenAm: tag("2027-01-03") });
    const uebersicht = berechneVendorCutoffUebersicht({
      datum: DATUM, veranstaltungsstatus: "GEPLANT",
      buchungen: [buchung("b1", "ZUGESAGT")], akzeptanzen: [zurueck], heute: tag("2027-04-20"),
    });
    expect(uebersicht.offene[0].aktiveAkzeptanz).toBeNull();
    expect(uebersicht.warnungAktiv).toBe(true);
  });

  it("laesst die neueste gueltige Akzeptanz gelten (Historie bleibt erhalten)", () => {
    const alt = akzeptanz("a1", "b1", CUTOFF, { zeitpunkt: tag("2027-01-02") });
    const neu = akzeptanz("a2", "b1", CUTOFF, { zeitpunkt: tag("2027-01-04") });
    const uebersicht = berechneVendorCutoffUebersicht({
      datum: DATUM, veranstaltungsstatus: "GEPLANT",
      buchungen: [buchung("b1", "ZUGESAGT")], akzeptanzen: [alt, neu], heute: tag("2027-04-20"),
    });
    expect(uebersicht.offene[0].aktiveAkzeptanz?.id).toBe("a2");
  });

  it("prueft die Gueltigkeitsregel direkt", () => {
    const gueltig = akzeptanz("a1", "b1", CUTOFF, { zeitpunkt: tag("2027-01-02") });
    expect(istRisikoakzeptanzGueltig(gueltig, { geaendertAm: tag("2027-01-01") }, CUTOFF)).toBe(true);
    expect(istRisikoakzeptanzGueltig(gueltig, { geaendertAm: tag("2027-01-03") }, CUTOFF)).toBe(false);
    expect(istRisikoakzeptanzGueltig(gueltig, { geaendertAm: tag("2027-01-01") }, tag("2027-04-01"))).toBe(false);
  });

  it("hat verstaendliche Statusbezeichnungen ohne interne Kennungen", () => {
    expect(cutoffStatusLabel("UEBERSCHRITTEN")).toBe("Buchungsfrist überschritten");
    expect(cutoffStatusLabel("RISIKO_AKZEPTIERT")).toBe("Risiko bewusst akzeptiert");
    expect(cutoffStatusLabel("KEINE_ERFASST")).not.toMatch(/BR0|F-0/);
  });
});

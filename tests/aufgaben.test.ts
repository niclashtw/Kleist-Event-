import { describe, expect, it } from "vitest";
import {
  aufgabenHeute,
  berechneAufgabenKennzahlen,
  DEMNAECHST_TAGE,
  faelligkeitBadge,
  istAktiveAufgabenVeranstaltung,
  istUeberfaellig,
  kategorisiereFaelligkeit,
  sortiereAufgaben,
  type AufgabeKurz,
} from "@/lib/aufgaben";

// Zeitpunkte als UTC-Mitternacht des jeweiligen deutschen Kalendertags, damit die Tests
// unabhaengig von der Serverzeitzone (TZ=UTC oder TZ=Europe/Berlin) identisch laufen.
function tag(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

function aufgabe(partial: Partial<AufgabeKurz> & { id: string }): AufgabeKurz {
  return {
    bezeichnung: `Aufgabe ${partial.id}`,
    beschreibung: null,
    erledigt: false,
    erledigtAm: null,
    faelligkeit: null,
    erstelltAm: tag("2026-01-01"),
    geaendertAm: tag("2026-01-01"),
    veranstaltungId: "v1",
    ...partial,
  };
}

const HEUTE = tag("2026-06-15");

describe("Faelligkeitskategorien", () => {
  it("erkennt ueberfaellig, heute, demnaechst und spaeter", () => {
    expect(kategorisiereFaelligkeit(aufgabe({ id: "a", faelligkeit: tag("2026-06-14") }), HEUTE)).toBe("UEBERFAELLIG");
    expect(kategorisiereFaelligkeit(aufgabe({ id: "b", faelligkeit: tag("2026-06-15") }), HEUTE)).toBe("HEUTE");
    expect(kategorisiereFaelligkeit(aufgabe({ id: "c", faelligkeit: tag("2026-06-22") }), HEUTE)).toBe("DEMNAECHST");
    expect(kategorisiereFaelligkeit(aufgabe({ id: "d", faelligkeit: tag("2026-06-23") }), HEUTE)).toBe("SPAETER");
    expect(kategorisiereFaelligkeit(aufgabe({ id: "e" }), HEUTE)).toBe("OHNE");
  });

  it("hat eine 7-Tage-Grenze fuer 'demnächst'", () => {
    expect(DEMNAECHST_TAGE).toBe(7);
    expect(kategorisiereFaelligkeit(aufgabe({ id: "x", faelligkeit: tag("2026-06-22") }), HEUTE)).toBe("DEMNAECHST");
    expect(kategorisiereFaelligkeit(aufgabe({ id: "y", faelligkeit: tag("2026-06-23") }), HEUTE)).toBe("SPAETER");
  });

  it("wertet eine heute faellige Aufgabe nicht als ueberfaellig", () => {
    const heute = aufgabe({ id: "h", faelligkeit: tag("2026-06-15") });
    expect(istUeberfaellig(heute, HEUTE)).toBe(false);
  });

  it("wertet erledigte Aufgaben nie als ueberfaellig", () => {
    const erledigt = aufgabe({ id: "e", faelligkeit: tag("2026-01-01"), erledigt: true, erledigtAm: tag("2026-01-02") });
    expect(kategorisiereFaelligkeit(erledigt, HEUTE)).toBe("ERLEDIGT");
    expect(istUeberfaellig(erledigt, HEUTE)).toBe(false);
  });

  it("behandelt Aufgaben ohne Faelligkeitsdatum korrekt", () => {
    expect(istUeberfaellig(aufgabe({ id: "o" }), HEUTE)).toBe(false);
  });
});

describe("Sortierung", () => {
  it("sortiert ueberfaellig -> heute -> Zukunft -> ohne Datum -> erledigt", () => {
    const aufgaben = [
      aufgabe({ id: "erledigt", erledigt: true, erledigtAm: tag("2026-06-10") }),
      aufgabe({ id: "ohne" }),
      aufgabe({ id: "spaeter", faelligkeit: tag("2026-07-01") }),
      aufgabe({ id: "ueberfaellig", faelligkeit: tag("2026-06-01") }),
      aufgabe({ id: "heute", faelligkeit: tag("2026-06-15") }),
      aufgabe({ id: "demnachst", faelligkeit: tag("2026-06-18") }),
    ];

    expect(sortiereAufgaben(aufgaben, HEUTE).map((eintrag) => eintrag.id)).toEqual([
      "ueberfaellig",
      "heute",
      "demnachst",
      "spaeter",
      "ohne",
      "erledigt",
    ]);
  });

  it("sortiert bei gleicher Faelligkeit stabil nach Erstellungszeitpunkt", () => {
    const aufgaben = [
      aufgabe({ id: "spaeter2", faelligkeit: tag("2026-06-20"), erstelltAm: tag("2026-02-01") }),
      aufgabe({ id: "frueher", faelligkeit: tag("2026-06-20"), erstelltAm: tag("2026-01-01") }),
    ];
    expect(sortiereAufgaben(aufgaben, HEUTE).map((eintrag) => eintrag.id)).toEqual(["frueher", "spaeter2"]);
  });
});

describe("Aufgabenkennzahlen", () => {
  it("zaehlt offen, erledigt, ueberfaellig und heute korrekt", () => {
    const kennzahlen = berechneAufgabenKennzahlen(
      [
        aufgabe({ id: "a", faelligkeit: tag("2026-06-01") }),
        aufgabe({ id: "b", faelligkeit: tag("2026-06-15") }),
        aufgabe({ id: "c", faelligkeit: tag("2026-06-30") }),
        aufgabe({ id: "d", erledigt: true, erledigtAm: tag("2026-06-02"), faelligkeit: tag("2026-06-01") }),
      ],
      HEUTE,
    );
    expect(kennzahlen.gesamt).toBe(4);
    expect(kennzahlen.offen).toBe(3);
    expect(kennzahlen.erledigt).toBe(1);
    expect(kennzahlen.ueberfaellig).toBe(1);
    expect(kennzahlen.heute).toBe(1);
    expect(kennzahlen.fortschrittProzent).toBe(25);
  });

  it("liefert ohne Aufgaben keinen Fortschritt (keine irrefuehrende Fertigmeldung)", () => {
    const kennzahlen = berechneAufgabenKennzahlen([], HEUTE);
    expect(kennzahlen.gesamt).toBe(0);
    expect(kennzahlen.fortschrittProzent).toBeNull();
  });

  it("meldet 100 %, wenn alle Aufgaben erledigt sind", () => {
    const kennzahlen = berechneAufgabenKennzahlen([aufgabe({ id: "a", erledigt: true })], HEUTE);
    expect(kennzahlen.fortschrittProzent).toBe(100);
  });
});

describe("Aktivitaet von Veranstaltungen fuer die Aufgabenuebersicht", () => {
  it("behandelt Status analog zur F-005-Dashboard-Logik", () => {
    expect(istAktiveAufgabenVeranstaltung({ veranstaltungsstatus: "GEPLANT", angebotsstatus: "OFFEN" })).toBe(true);
    expect(istAktiveAufgabenVeranstaltung({ veranstaltungsstatus: "GEPLANT", angebotsstatus: "ABGELEHNT" })).toBe(false);
    expect(istAktiveAufgabenVeranstaltung({ veranstaltungsstatus: "BESTAETIGT", angebotsstatus: "ANGENOMMEN" })).toBe(true);
    expect(istAktiveAufgabenVeranstaltung({ veranstaltungsstatus: "DURCHGEFUEHRT", angebotsstatus: "ANGENOMMEN" })).toBe(true);
    expect(istAktiveAufgabenVeranstaltung({ veranstaltungsstatus: "ABGESAGT", angebotsstatus: "ANGENOMMEN" })).toBe(false);
  });
});

describe("Zeitzonenunabhaengigkeit (Europe/Berlin, Sommerzeit)", () => {
  it("rechnet rund um die Sommerzeitumstellung korrekt", () => {
    // 29.03.2026 ist die Sommerzeitumstellung (letzter Sonntag im Maerz).
    const jetzt = new Date("2026-03-29T00:30:00Z"); // 01:30 Berlin (Winterzeit)
    expect(aufgabenHeute(jetzt).toISOString()).toBe("2026-03-29T00:00:00.000Z");
    expect(kategorisiereFaelligkeit(aufgabe({ id: "a", faelligkeit: tag("2026-03-28") }), jetzt)).toBe("UEBERFAELLIG");
    expect(kategorisiereFaelligkeit(aufgabe({ id: "b", faelligkeit: tag("2026-03-29") }), jetzt)).toBe("HEUTE");
    expect(kategorisiereFaelligkeit(aufgabe({ id: "c", faelligkeit: tag("2026-03-30") }), jetzt)).toBe("DEMNAECHST");
  });

  it("rechnet kurz vor Mitternacht Berliner Zeit korrekt", () => {
    // 22:30 UTC = 00:30 Berlin (Sommerzeit) -> bereits der naechste Kalendertag.
    const jetzt = new Date("2026-07-01T22:30:00Z");
    expect(aufgabenHeute(jetzt).toISOString()).toBe("2026-07-02T00:00:00.000Z");
  });
});

describe("Faelligkeits-Badges", () => {
  it("liefert Label und Farbton", () => {
    expect(faelligkeitBadge("UEBERFAELLIG")).toEqual({ label: "Überfällig", tone: "danger" });
    expect(faelligkeitBadge("HEUTE")).toEqual({ label: "Heute fällig", tone: "warning" });
    expect(faelligkeitBadge("ERLEDIGT")).toBeNull();
  });
});

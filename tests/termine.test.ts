import { describe, expect, it } from "vitest";
import {
  berechneTerminKennzahlen,
  findeUeberschneidungen,
  istLaufend,
  istTerminVergangen,
  monatLabel,
  monatsRaster,
  parseMonatInput,
  sortiereTermine,
  terminTagKategorie,
  toMonatInput,
  verschiebeMonat,
  type TerminKurz,
} from "@/lib/termine";

function tag(iso: string): Date {
  return new Date(`${iso}T00:00:00Z`);
}

function termin(partial: Partial<TerminKurz> & { id: string }): TerminKurz {
  return {
    bezeichnung: `Termin ${partial.id}`,
    beschreibung: null,
    datum: tag("2026-06-15"),
    beginnMinuten: 600,
    endeMinuten: null,
    endeTagesversatz: 0,
    ort: null,
    erstelltAm: tag("2026-01-01"),
    geaendertAm: tag("2026-01-01"),
    veranstaltungId: "v1",
    ...partial,
  };
}

const HEUTE = tag("2026-06-15");

describe("Termin-Tageskategorien und Sortierung", () => {
  it("ordnet Termine nach Heute, Morgen, weitere und vergangen ein", () => {
    expect(terminTagKategorie(termin({ id: "a", datum: tag("2026-06-15") }), HEUTE)).toBe("HEUTE");
    expect(terminTagKategorie(termin({ id: "b", datum: tag("2026-06-16") }), HEUTE)).toBe("MORGEN");
    expect(terminTagKategorie(termin({ id: "c", datum: tag("2026-06-20") }), HEUTE)).toBe("WEITERE");
    expect(terminTagKategorie(termin({ id: "d", datum: tag("2026-06-14") }), HEUTE)).toBe("VERGANGEN");
  });

  it("sortiert chronologisch nach Datum und Beginn", () => {
    const liste = [
      termin({ id: "spaet", datum: tag("2026-06-16"), beginnMinuten: 540 }),
      termin({ id: "frueh", datum: tag("2026-06-15"), beginnMinuten: 900 }),
      termin({ id: "frueh2", datum: tag("2026-06-15"), beginnMinuten: 480 }),
    ];
    expect(sortiereTermine(liste).map((t) => t.id)).toEqual(["frueh2", "frueh", "spaet"]);
    expect(sortiereTermine(liste, "desc").map((t) => t.id)).toEqual(["spaet", "frueh", "frueh2"]);
  });

  it("zaehlt heute und die naechsten sieben Tage", () => {
    const liste = [
      termin({ id: "a", datum: tag("2026-06-15") }),
      termin({ id: "b", datum: tag("2026-06-16") }),
      termin({ id: "c", datum: tag("2026-06-22") }),
      termin({ id: "d", datum: tag("2026-06-23") }),
    ];
    expect(berechneTerminKennzahlen(liste, HEUTE)).toEqual({ heute: 1, naechste7Tage: 2 });
  });
});

describe("Laufende und vergangene Termine", () => {
  const laufend = termin({ id: "l", datum: tag("2026-06-15"), beginnMinuten: 600, endeMinuten: 660 });
  const mittenDrin = new Date("2026-06-15T08:30:00.000Z"); // 10:30 Berlin (Sommerzeit)

  it("ordnet einen laufenden Termin nicht vorzeitig als vergangen ein", () => {
    expect(istLaufend(laufend, mittenDrin)).toBe(true);
    expect(istTerminVergangen(laufend, mittenDrin)).toBe(false);
  });

  it("erkennt einen Termin nach dem Ende als vergangen", () => {
    const danach = new Date("2026-06-15T09:30:00.000Z"); // 11:30 Berlin
    expect(istLaufend(laufend, danach)).toBe(false);
    expect(istTerminVergangen(laufend, danach)).toBe(true);
  });
});

describe("Ueberschneidungen", () => {
  it("erkennt Ueberschneidungen veranstaltungsuebergreifend, aber nicht bei Aneinanderreihung", () => {
    const a = termin({ id: "a", veranstaltungId: "v1", beginnMinuten: 600, endeMinuten: 660 });
    const b = termin({ id: "b", veranstaltungId: "v2", beginnMinuten: 630, endeMinuten: 690 });
    const c = termin({ id: "c", veranstaltungId: "v1", beginnMinuten: 660, endeMinuten: 720 });
    const karte = findeUeberschneidungen([a, b, c]);
    expect((karte.get("a") ?? []).map((t) => t.id)).toEqual(["b"]);
    expect((karte.get("b") ?? []).map((t) => t.id).sort()).toEqual(["a", "c"]);
    // a und c grenzen direkt aneinander (660) und ueberschneiden sich nicht.
    expect((karte.get("c") ?? []).map((t) => t.id)).toEqual(["b"]);
  });

  it("vergleicht einen Termin nicht mit sich selbst und ignoriert Termine ohne Endzeit", () => {
    const a = termin({ id: "a", beginnMinuten: 600, endeMinuten: 660 });
    const ohneEnde = termin({ id: "o", beginnMinuten: 610, endeMinuten: null });
    const karte = findeUeberschneidungen([a, ohneEnde]);
    expect(karte.size).toBe(0);
  });

  it("beruecksichtigt Termine ueber Mitternacht korrekt", () => {
    const nacht = termin({
      id: "nacht",
      datum: tag("2026-06-15"),
      beginnMinuten: 22 * 60,
      endeMinuten: 2 * 60,
      endeTagesversatz: 1,
    });
    const frueh = termin({ id: "frueh", datum: tag("2026-06-16"), beginnMinuten: 60, endeMinuten: 180 });
    const karte = findeUeberschneidungen([nacht, frueh]);
    expect((karte.get("nacht") ?? []).map((t) => t.id)).toEqual(["frueh"]);
    expect((karte.get("frueh") ?? []).map((t) => t.id)).toEqual(["nacht"]);
  });
});

describe("Monatskalender-Helfer", () => {
  it("beginnt jede Woche am Montag", () => {
    const raster = monatsRaster(2026, 6);
    expect(raster.every((woche) => woche.length === 7)).toBe(true);
    expect(raster[0][0].getUTCDay()).toBe(1);
  });

  it("enthaelt den 29. Februar im Schaltjahr", () => {
    const raster = monatsRaster(2028, 2).flat();
    expect(raster.some((tag) => tag.getUTCMonth() + 1 === 2 && tag.getUTCDate() === 29)).toBe(true);
  });

  it("verschiebt Monate ueber Jahresgrenzen", () => {
    expect(verschiebeMonat(2026, 1, -1)).toEqual({ jahr: 2025, monat: 12 });
    expect(verschiebeMonat(2026, 12, 1)).toEqual({ jahr: 2027, monat: 1 });
  });

  it("formatiert und liest Monate", () => {
    expect(monatLabel(2026, 12)).toBe("Dezember 2026");
    expect(toMonatInput(2026, 3)).toBe("2026-03");
    expect(parseMonatInput("2026-12")).toEqual({ jahr: 2026, monat: 12 });
    expect(parseMonatInput("2026-13")).toBeNull();
    expect(parseMonatInput("12.2026")).toBeNull();
  });
});

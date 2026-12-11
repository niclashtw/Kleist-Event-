import { describe, expect, it } from "vitest";
import { validateTermin, type TerminInput } from "@/lib/validation";

function input(partial: Partial<TerminInput> = {}): TerminInput {
  return {
    bezeichnung: "Kundenbriefing",
    beschreibung: "",
    datum: "2026-07-15",
    beginn: "10:00",
    ende: "",
    ueberMitternacht: "",
    ort: "",
    veranstaltungId: "v1",
    ...partial,
  };
}

describe("validateTermin", () => {
  it("akzeptiert einen vollstaendigen gueltigen Termin", () => {
    expect(validateTermin(input({ ende: "11:30", ort: "Tafelwerk" }))).toEqual({});
  });

  it("verlangt eine Terminbezeichnung", () => {
    expect(validateTermin(input({ bezeichnung: "  " })).bezeichnung).toBeTruthy();
  });

  it("lehnt ungueltige Datums- und Uhrzeiteingaben ab", () => {
    expect(validateTermin(input({ datum: "2026-02-31" })).datum).toBeTruthy();
    expect(validateTermin(input({ datum: "" })).datum).toBeTruthy();
    expect(validateTermin(input({ beginn: "25:00" })).beginn).toBeTruthy();
    expect(validateTermin(input({ beginn: "" })).beginn).toBeTruthy();
    expect(validateTermin(input({ ende: "9:5" })).ende).toBeTruthy();
  });

  it("lehnt eine Endzeit vor dem Beginn ab, solange nicht 'ueber Mitternacht' gewaehlt ist", () => {
    expect(validateTermin(input({ beginn: "10:00", ende: "09:00" })).ende).toBeTruthy();
    expect(validateTermin(input({ beginn: "10:00", ende: "10:00" })).ende).toBeTruthy();
  });

  it("erlaubt einen Termin ueber Mitternacht mit Tagesversatz", () => {
    const ergebnis = validateTermin(
      input({ datum: "2026-12-31", beginn: "22:00", ende: "02:00", ueberMitternacht: "on" }),
    );
    expect(ergebnis).toEqual({});
  });

  it("lehnt nicht existierende Uhrzeiten beim Wechsel zur Sommerzeit ab", () => {
    expect(validateTermin(input({ datum: "2026-03-29", beginn: "02:30" })).beginn).toBeTruthy();
    expect(
      validateTermin(input({ datum: "2026-03-29", beginn: "01:00", ende: "02:30" })).ende,
    ).toBeTruthy();
  });

  it("verlangt eine Veranstaltung", () => {
    expect(validateTermin(input({ veranstaltungId: "" })).veranstaltungId).toBeTruthy();
  });
});

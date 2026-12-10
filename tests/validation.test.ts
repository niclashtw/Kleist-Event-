import { describe, expect, it } from "vitest";
import { validateBuchung, validateDienstleister, validateKunde, validateVeranstaltung } from "@/lib/validation";

describe("validateKunde", () => {
  it("verlangt einen Namen", () => {
    const errors = validateKunde({ name: "", email: "", kundentyp: "Firma" });
    expect(errors.name).toBeDefined();
  });

  it("prueft die E-Mail-Adresse", () => {
    const errors = validateKunde({ name: "Test", email: "keine-mail", kundentyp: "Firma" });
    expect(errors.email).toBeDefined();
  });

  it("akzeptiert gueltige Eingaben", () => {
    const errors = validateKunde({ name: "Test GmbH", email: "info@beispiel.de", kundentyp: "Firma" });
    expect(errors).toEqual({});
  });
});

describe("validateVeranstaltung", () => {
  const basis = {
    bezeichnung: "Sommerfest",
    kundeId: "kunde-1",
    datum: "2027-06-12",
    teilnehmerzahl: "80",
    budget: "12500,00",
    angebotsstatus: "OFFEN",
    veranstaltungsstatus: "GEPLANT",
    anzahlungsstatus: "OFFEN",
    vendorCutoff: "",
  };

  it("verlangt Bezeichnung und Kunde", () => {
    const errors = validateVeranstaltung({ ...basis, bezeichnung: "", kundeId: "" });
    expect(errors.bezeichnung).toBeDefined();
    expect(errors.kundeId).toBeDefined();
  });

  it("erkennt ungueltige Betraege", () => {
    expect(validateVeranstaltung({ ...basis, budget: "abc" }).budget).toBeDefined();
    expect(validateVeranstaltung({ ...basis, budget: "-5" }).budget).toBeDefined();
  });

  it("erkennt ungueltige Teilnehmerzahl und Datum", () => {
    expect(validateVeranstaltung({ ...basis, teilnehmerzahl: "0" }).teilnehmerzahl).toBeDefined();
    expect(validateVeranstaltung({ ...basis, datum: "15.06.2027" }).datum).toBeDefined();
  });

  it("lehnt ungueltige Kalendertage ab", () => {
    expect(validateVeranstaltung({ ...basis, datum: "2027-02-31" }).datum).toBeDefined();
  });

  it("verlangt einen Vendor-Cutoff vor dem Veranstaltungsdatum", () => {
    expect(validateVeranstaltung({ ...basis, vendorCutoff: "2027-07-01" }).vendorCutoff).toBeDefined();
    expect(validateVeranstaltung({ ...basis, vendorCutoff: "2027-05-22" }).vendorCutoff).toBeUndefined();
  });

  it("akzeptiert gueltige Eingaben", () => {
    expect(validateVeranstaltung(basis)).toEqual({});
  });
});

describe("validateDienstleister", () => {
  it("verlangt eine Firma", () => {
    expect(validateDienstleister({ firma: "", email: "", zuverlaessigkeit: "" }).firma).toBeDefined();
  });

  it("prueft die E-Mail-Adresse", () => {
    expect(validateDienstleister({ firma: "Test", email: "keine-mail", zuverlaessigkeit: "" }).email).toBeDefined();
  });

  it("erlaubt eine unbewertete Zuverlaessigkeit", () => {
    expect(validateDienstleister({ firma: "Test", email: "", zuverlaessigkeit: "" }).zuverlaessigkeit).toBeUndefined();
  });

  it("begrenzt die Zuverlaessigkeit auf 1 bis 5", () => {
    expect(validateDienstleister({ firma: "Test", email: "", zuverlaessigkeit: "0" }).zuverlaessigkeit).toBeDefined();
    expect(validateDienstleister({ firma: "Test", email: "", zuverlaessigkeit: "6" }).zuverlaessigkeit).toBeDefined();
    expect(validateDienstleister({ firma: "Test", email: "", zuverlaessigkeit: "5" }).zuverlaessigkeit).toBeUndefined();
  });
});

describe("validateBuchung (BR01)", () => {
  const basis = {
    leistung: "Abendbuffet",
    dienstleisterId: "dienstleister-1",
    veranstaltungId: "veranstaltung-1",
    geplant: "12500,00",
    status: "ANGEFRAGT",
  };

  it("verlangt Leistung und Dienstleister", () => {
    const errors = validateBuchung({ ...basis, leistung: "", dienstleisterId: "" });
    expect(errors.leistung).toBeDefined();
    expect(errors.dienstleisterId).toBeDefined();
  });

  it("erkennt ungueltige geplante Kosten", () => {
    expect(validateBuchung({ ...basis, geplant: "abc" }).geplant).toBeDefined();
    expect(validateBuchung({ ...basis, geplant: "-1" }).geplant).toBeDefined();
  });

  it("erlaubt die unverbindlichen Status Angefragt und Zugesagt", () => {
    expect(validateBuchung({ ...basis, status: "ANGEFRAGT" }).status).toBeUndefined();
    expect(validateBuchung({ ...basis, status: "ZUGESAGT" }).status).toBeUndefined();
  });

  it("lehnt verbindliche Status ab (BR01)", () => {
    expect(validateBuchung({ ...basis, status: "BESTAETIGT" }).status).toBeDefined();
    expect(validateBuchung({ ...basis, status: "DURCHGEFUEHRT" }).status).toBeDefined();
    expect(validateBuchung({ ...basis, status: "BEZAHLT" }).status).toBeDefined();
  });
});

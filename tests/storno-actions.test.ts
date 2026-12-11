import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

class RedirectError extends Error {
  constructor(public readonly url: string) {
    super(`redirect:${url}`);
  }
}

vi.mock("next/cache", () => ({ revalidatePath: vi.fn() }));
vi.mock("next/navigation", () => ({
  redirect: (url: string): never => {
    throw new RedirectError(url);
  },
}));

import { prisma } from "@/lib/prisma";
import { emptyFormState } from "@/lib/forms";
import { istSichtbareAufgabe } from "@/lib/aufgaben";
import { STORNO_SCHRITTE } from "@/lib/options";
import {
  absagen,
  aktualisiereStornoBuchung,
  createStornoPosition,
  updateStornoPosition,
  wiederaufnehmen,
} from "@/app/veranstaltungen/storno-actions";
import { deleteBuchung, updateBuchung } from "@/app/buchungen/actions";
import { confirmNachtrag } from "@/app/vertraege/actions";

function formData(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

async function leereDatenbank() {
  await prisma.stornoPositionEreignis.deleteMany();
  await prisma.stornoPosition.deleteMany();
  await prisma.stornoBuchung.deleteMany();
  await prisma.stornoVorgang.deleteMany();
  await prisma.aenderungBuchung.deleteMany();
  await prisma.veranstaltungAenderung.deleteMany();
  await prisma.zahlungEreignis.deleteMany();
  await prisma.zahlung.deleteMany();
  await prisma.rechnungDokument.deleteMany();
  await prisma.rechnungEreignis.deleteMany();
  await prisma.anzahlung.updateMany({ data: { rechnungId: null } });
  await prisma.rechnung.deleteMany();
  await prisma.anzahlungEreignis.deleteMany();
  await prisma.anzahlung.deleteMany();
  await prisma.buchung.updateMany({ data: { bestaetigenderVertragId: null } });
  await prisma.budgetFreigabe.deleteMany();
  await prisma.vertragDokument.deleteMany();
  await prisma.nachtrag.deleteMany();
  await prisma.stornoStufe.deleteMany();
  await prisma.vertrag.deleteMany();
  await prisma.buchungStatusEreignis.deleteMany();
  await prisma.buchung.deleteMany();
  await prisma.aufgabe.deleteMany();
  await prisma.termin.deleteMany();
  await prisma.veranstaltung.deleteMany();
  await prisma.kunde.deleteMany();
  await prisma.dienstleister.deleteMany();
  await prisma.gewerk.deleteMany();
}

async function setup(buchungsStatus: string[] = ["BESTAETIGT", "ANGEFRAGT"]) {
  const kunde = await prisma.kunde.create({ data: { name: "Stornofirma GmbH", kundentyp: "Firma" } });
  const veranstaltung = await prisma.veranstaltung.create({
    data: {
      bezeichnung: "Abzusagende Gala",
      kundeId: kunde.id,
      datum: new Date("2027-06-01T00:00:00Z"),
      teilnehmerzahl: 80,
      budgetCent: 1_000_000,
      veranstaltungsstatus: "GEPLANT",
    },
  });
  const dienstleister = await prisma.dienstleister.create({ data: { firma: "Tafelwerk Catering" } });
  const buchungen = [];
  for (const [index, status] of buchungsStatus.entries()) {
    buchungen.push(
      await prisma.buchung.create({
        data: {
          leistung: `Leistung ${index + 1}`,
          geplantCent: 300_000,
          status,
          veranstaltungId: veranstaltung.id,
          dienstleisterId: dienstleister.id,
          statusHistorie: { create: { status } },
        },
      }),
    );
  }
  return { kunde, veranstaltung, dienstleister, buchungen };
}

const absageFelder = (veranstaltungId: string, extra: Record<string, string> = {}) => ({
  veranstaltungId,
  abgesagtAm: "2026-05-01",
  grund: "Kunde hat abgesagt",
  bestaetigung: "1",
  zurueck: "/x",
  ...extra,
});

describe("F-010 Veranstaltungsabsage", () => {
  beforeEach(leereDatenbank);
  afterEach(leereDatenbank);

  it("sagt eine Veranstaltung ohne Buchungen ab und legt die Checkliste an", async () => {
    const { veranstaltung } = await setup([]);

    await expect(absagen(emptyFormState, formData(absageFelder(veranstaltung.id)))).rejects.toThrow(/redirect:/);

    const vorgang = await prisma.stornoVorgang.findFirstOrThrow();
    expect(vorgang.grund).toBe("Kunde hat abgesagt");
    expect(vorgang.aufgehobenAm).toBeNull();
    expect(await prisma.stornoBuchung.count()).toBe(0);
    const aufgaben = await prisma.aufgabe.findMany();
    expect(aufgaben).toHaveLength(STORNO_SCHRITTE.length);
    expect(aufgaben.every((a) => a.kategorie === "STORNO" && a.stornoVorgangId === vorgang.id)).toBe(true);
    const gelesen = await prisma.veranstaltung.findUniqueOrThrow({ where: { id: veranstaltung.id } });
    expect(gelesen.veranstaltungsstatus).toBe("ABGESAGT");
  });

  it("sagt eine Veranstaltung mit mehreren Buchungen ab und legt je Buchung eine Stornierung an", async () => {
    const { veranstaltung, buchungen } = await setup(["BESTAETIGT", "ZUGESAGT", "ANGEFRAGT"]);

    await expect(absagen(emptyFormState, formData(absageFelder(veranstaltung.id)))).rejects.toThrow(/redirect:/);

    const stornoBuchungen = await prisma.stornoBuchung.findMany();
    expect(stornoBuchungen).toHaveLength(3);
    expect(stornoBuchungen.every((s) => s.bearbeitungsstatus === "PRUEFUNG_AUSSTEHEND")).toBe(true);
    expect(new Set(stornoBuchungen.map((s) => s.buchungId))).toEqual(new Set(buchungen.map((b) => b.id)));
  });

  it("kündigt keine Verträge automatisch und löscht keine Rechnungen oder Zahlungen", async () => {
    const { veranstaltung, buchungen } = await setup(["BESTAETIGT"]);
    const vertrag = await prisma.vertrag.create({
      data: { bezeichnung: "Catering-Vertrag", buchungId: buchungen[0].id, status: "UNTERSCHRIEBEN", unterzeichnungsdatum: new Date("2026-01-01T00:00:00Z") },
    });
    const rechnung = await prisma.rechnung.create({
      data: { art: "ANZAHLUNG", status: "VERSENDET", betragCent: 300_000, veranstaltungId: veranstaltung.id },
    });
    const zahlung = await prisma.zahlung.create({
      data: { rechnungId: rechnung.id, betragCent: 300_000, zahlungsdatum: new Date("2026-02-01T00:00:00Z") },
    });

    await expect(absagen(emptyFormState, formData(absageFelder(veranstaltung.id)))).rejects.toThrow(/redirect:/);

    expect((await prisma.vertrag.findUniqueOrThrow({ where: { id: vertrag.id } })).status).toBe("UNTERSCHRIEBEN");
    expect(await prisma.rechnung.count({ where: { id: rechnung.id } })).toBe(1);
    expect(await prisma.zahlung.count({ where: { id: zahlung.id } })).toBe(1);
    expect((await prisma.buchung.findUniqueOrThrow({ where: { id: buchungen[0].id } })).status).toBe("BESTAETIGT");
  });

  it("verlangt eine ausdrückliche Bestätigung, einen Grund und ein gültiges Datum", async () => {
    const { veranstaltung } = await setup([]);
    const ergebnis = await absagen(
      emptyFormState,
      formData(absageFelder(veranstaltung.id, { grund: "", bestaetigung: "" })),
    );
    expect(ergebnis.errors.grund).toBeDefined();
    expect(ergebnis.errors.bestaetigung).toBeDefined();
    expect(await prisma.stornoVorgang.count()).toBe(0);
  });

  it("lehnt einen zukünftigen Absagezeitpunkt ab", async () => {
    const { veranstaltung } = await setup([]);
    const ergebnis = await absagen(
      emptyFormState,
      formData(absageFelder(veranstaltung.id, { abgesagtAm: "2999-01-01" })),
    );
    expect(ergebnis.errors.abgesagtAm).toBeDefined();
    expect(await prisma.stornoVorgang.count()).toBe(0);
  });

  it("erzeugt bei wiederholter Übermittlung keinen zweiten Vorgang", async () => {
    const { veranstaltung } = await setup([]);
    await expect(absagen(emptyFormState, formData(absageFelder(veranstaltung.id)))).rejects.toThrow(/redirect:/);
    const ergebnis = await absagen(emptyFormState, formData(absageFelder(veranstaltung.id)));
    expect(ergebnis.errors.veranstaltungId).toBeDefined();
    expect(await prisma.stornoVorgang.count()).toBe(1);
  });

  it("ermöglicht die nachträgliche Dokumentation ohne erfundene Absagezeitpunkte", async () => {
    const { veranstaltung } = await setup([]);
    // Bestehende, vor F-010 abgesagte Veranstaltung ohne Vorgang.
    await prisma.veranstaltung.update({ where: { id: veranstaltung.id }, data: { veranstaltungsstatus: "ABGESAGT" } });

    await expect(
      absagen(emptyFormState, formData(absageFelder(veranstaltung.id, { abgesagtAm: "2025-12-01" }))),
    ).rejects.toThrow(/redirect:/);

    const vorgang = await prisma.stornoVorgang.findFirstOrThrow();
    expect(vorgang.abgesagtAm.toISOString().slice(0, 10)).toBe("2025-12-01");
    // Erfassungszeitpunkt ist der heutige Tag, nicht der Absagezeitpunkt.
    expect(vorgang.erfasstAm.toISOString().slice(0, 10)).not.toBe("2025-12-01");
  });
});

describe("F-010 Dienstleisterbezogene Stornierungsbearbeitung", () => {
  beforeEach(leereDatenbank);
  afterEach(leereDatenbank);

  async function setupMitAbsage() {
    const basis = await setup(["BESTAETIGT"]);
    await expect(absagen(emptyFormState, formData(absageFelder(basis.veranstaltung.id)))).rejects.toThrow(/redirect:/);
    const storno = await prisma.stornoBuchung.findFirstOrThrow();
    const vertrag = await prisma.vertrag.create({
      data: { bezeichnung: "Vertrag", buchungId: basis.buchungen[0].id, status: "UNTERSCHRIEBEN", unterzeichnungsdatum: new Date("2026-01-01T00:00:00Z") },
    });
    return { ...basis, storno, vertrag };
  }

  it("dokumentiert den Stornierungsstand inklusive Kontakt, Klärung und Vertragsbezug", async () => {
    const { storno, vertrag } = await setupMitAbsage();

    await expect(
      aktualisiereStornoBuchung(
        storno.id,
        emptyFormState,
        formData({
          status: "STORNIERUNG_GEPRUEFT",
          kontaktAm: "2026-05-02",
          geklaertAm: "2026-05-03",
          vertragId: vertrag.id,
          notiz: "Stornogebühr 2000 EUR vereinbart",
          zurueck: "/x",
        }),
      ),
    ).rejects.toThrow(/redirect:/);

    const gelesen = await prisma.stornoBuchung.findUniqueOrThrow({ where: { id: storno.id } });
    expect(gelesen.bearbeitungsstatus).toBe("STORNIERUNG_GEPRUEFT");
    expect(gelesen.vertragId).toBe(vertrag.id);
    expect(gelesen.geklaertAm?.toISOString().slice(0, 10)).toBe("2026-05-03");
  });

  it("weist einen Vertrag zurück, der nicht zu dieser Buchung gehört", async () => {
    const { storno, buchungen } = await setupMitAbsage();
    const zweite = await prisma.buchung.create({
      data: { leistung: "Zweit", veranstaltungId: buchungen[0].veranstaltungId, dienstleisterId: buchungen[0].dienstleisterId },
    });
    const fremdVertrag = await prisma.vertrag.create({ data: { bezeichnung: "Fremd", buchungId: zweite.id } });

    const ergebnis = await aktualisiereStornoBuchung(
      storno.id,
      emptyFormState,
      formData({ status: "STORNIERUNG_GEPRUEFT", vertragId: fremdVertrag.id, zurueck: "/x" }),
    );
    expect(ergebnis.errors.vertragId).toBeDefined();
  });

  it("lässt einen in der Absage stornierten Vertrag nicht ohne Prüfung erneut bestätigen", async () => {
    const { veranstaltung, dienstleister, buchungen } = await setup(["ANGEFRAGT"]);
    const vorgang = await prisma.stornoVorgang.create({
      data: { veranstaltungId: veranstaltung.id, abgesagtAm: new Date("2026-05-01T00:00:00Z"), grund: "Früher abgesagt", aufgehobenAm: new Date("2026-05-10T00:00:00Z") },
    });
    await prisma.stornoBuchung.create({
      data: { vorgangId: vorgang.id, buchungId: buchungen[0].id, bearbeitungsstatus: "STORNIERUNG_GEPRUEFT" },
    });
    await prisma.anzahlung.create({
      data: { veranstaltungId: veranstaltung.id, betragCent: 300_000, eingangAm: new Date("2026-01-01T00:00:00Z") },
    });
    const vertrag = await prisma.vertrag.create({
      data: {
        bezeichnung: "Catering-Vertrag",
        buchungId: buchungen[0].id,
        status: "UNTERSCHRIEBEN",
        unterzeichnungsdatum: new Date("2026-01-01T00:00:00Z"),
        dokumente: { create: { dateiname: "vertrag.pdf", speicherPfad: "vertrag.pdf", groesseBytes: 100, mimeTyp: "application/pdf" } },
      },
    });
    void dienstleister;

    const ergebnis = await updateBuchung(
      buchungen[0].id,
      emptyFormState,
      formData({
        leistung: buchungen[0].leistung,
        dienstleisterId: buchungen[0].dienstleisterId,
        veranstaltungId: veranstaltung.id,
        geplant: "3000,00",
        status: "BESTAETIGT",
        bestaetigungsgrundlage: "VERTRAG_UNTERSCHRIEBEN",
        bestaetigt: "3000,00",
        bestaetigenderVertragId: vertrag.id,
      }),
    );
    expect(ergebnis.errors.bestaetigenderVertragId).toBeDefined();
    expect((await prisma.buchung.findUniqueOrThrow({ where: { id: buchungen[0].id } })).status).toBe("ANGEFRAGT");
  });
});

describe("F-010 Stornopositionen", () => {
  beforeEach(leereDatenbank);
  afterEach(leereDatenbank);

  async function setupMitVorgang() {
    const basis = await setup(["BESTAETIGT"]);
    await expect(absagen(emptyFormState, formData(absageFelder(basis.veranstaltung.id)))).rejects.toThrow(/redirect:/);
    const vorgang = await prisma.stornoVorgang.findFirstOrThrow();
    return { ...basis, vorgang };
  }

  it("erfasst eine vereinbarte Stornogebühr mit Ereignis-Historie", async () => {
    const { veranstaltung, vorgang, buchungen } = await setupMitVorgang();

    await expect(
      createStornoPosition(
        emptyFormState,
        formData({
          vorgangId: vorgang.id,
          veranstaltungId: veranstaltung.id,
          buchungId: buchungen[0].id,
          richtung: "STORNOGEBUEHR_DIENSTLEISTER",
          status: "VEREINBART",
          betrag: "2000,00",
          beschreibung: "Stornogebühr Catering",
          zurueck: "/x",
        }),
      ),
    ).rejects.toThrow(/redirect:/);

    const position = await prisma.stornoPosition.findFirstOrThrow();
    expect(position.betragCent).toBe(200_000);
    expect(position.status).toBe("VEREINBART");
    const ereignisse = await prisma.stornoPositionEreignis.findMany();
    expect(ereignisse).toHaveLength(1);
    expect(ereignisse[0].aktion).toBe("ERFASST");
  });

  it("weist ungültige Beträge und veranstaltungsfremde Buchungen zurück", async () => {
    const { veranstaltung, vorgang } = await setupMitVorgang();
    const andereVeranstaltung = await prisma.veranstaltung.create({
      data: { bezeichnung: "Fremd", kundeId: veranstaltung.kundeId },
    });
    const fremdeBuchung = await prisma.buchung.create({
      data: { leistung: "Fremd", veranstaltungId: andereVeranstaltung.id, dienstleisterId: (await prisma.dienstleister.findFirstOrThrow()).id },
    });

    const fehler = await createStornoPosition(
      emptyFormState,
      formData({ vorgangId: vorgang.id, veranstaltungId: veranstaltung.id, richtung: "SONSTIGES", betrag: "abc", zurueck: "/x" }),
    );
    expect(fehler.errors.betrag).toBeDefined();

    const fremd = await createStornoPosition(
      emptyFormState,
      formData({ vorgangId: vorgang.id, veranstaltungId: veranstaltung.id, buchungId: fremdeBuchung.id, richtung: "SONSTIGES", betrag: "10,00", zurueck: "/x" }),
    );
    expect(fremd.errors.richtung).toBeDefined();
    expect(await prisma.stornoPosition.count()).toBe(0);
  });

  it("korrigiert eine Position und protokolliert die Änderung", async () => {
    const { veranstaltung, vorgang } = await setupMitVorgang();
    await expect(
      createStornoPosition(
        emptyFormState,
        formData({ vorgangId: vorgang.id, veranstaltungId: veranstaltung.id, richtung: "RUECKZAHLUNG_KUNDE", status: "GESCHAETZT", betrag: "500,00", zurueck: "/x" }),
      ),
    ).rejects.toThrow(/redirect:/);
    const position = await prisma.stornoPosition.findFirstOrThrow();

    await expect(
      updateStornoPosition(
        position.id,
        emptyFormState,
        formData({ richtung: "RUECKZAHLUNG_KUNDE", status: "VEREINBART", betrag: "300,00", beschreibung: "Einigung", zurueck: "/x" }),
      ),
    ).rejects.toThrow(/redirect:/);

    const gelesen = await prisma.stornoPosition.findUniqueOrThrow({ where: { id: position.id } });
    expect(gelesen.betragCent).toBe(30_000);
    expect(gelesen.status).toBe("VEREINBART");
    const ereignisse = await prisma.stornoPositionEreignis.findMany({ where: { positionId: position.id }, orderBy: { zeitpunkt: "asc" } });
    expect(ereignisse.map((e) => e.aktion)).toEqual(["ERFASST", "KORRIGIERT"]);
  });
});

describe("F-010 Wiederaufnahme und erneute Absage", () => {
  beforeEach(leereDatenbank);
  afterEach(leereDatenbank);

  it("nimmt eine abgesagte Veranstaltung auf und erhält die Absagehistorie", async () => {
    const { veranstaltung } = await setup([]);
    await expect(absagen(emptyFormState, formData(absageFelder(veranstaltung.id)))).rejects.toThrow(/redirect:/);
    const vorgang = await prisma.stornoVorgang.findFirstOrThrow();
    const aufgabe = await prisma.aufgabe.findFirstOrThrow();
    await prisma.aufgabe.update({ where: { id: aufgabe.id }, data: { erledigt: true } });

    await expect(
      wiederaufnehmen(emptyFormState, formData({ veranstaltungId: veranstaltung.id, zielstatus: "GEPLANT", bestaetigung: "1", zurueck: "/x" })),
    ).rejects.toThrow(/redirect:/);

    const gelesen = await prisma.stornoVorgang.findUniqueOrThrow({ where: { id: vorgang.id } });
    expect(gelesen.aufgehobenAm).not.toBeNull();
    const veranstaltungGelesen = await prisma.veranstaltung.findUniqueOrThrow({ where: { id: veranstaltung.id } });
    expect(veranstaltungGelesen.veranstaltungsstatus).toBe("GEPLANT");
    // Erledigte Checklistenpunkte bleiben erhalten.
    const aufgabeGelesen = await prisma.aufgabe.findUniqueOrThrow({ where: { id: aufgabe.id } });
    expect(aufgabeGelesen.erledigt).toBe(true);
  });

  it("verlangt für eine bestätigte Wiederaufnahme die erforderliche Anzahlung", async () => {
    const { veranstaltung } = await setup([]);
    await expect(absagen(emptyFormState, formData(absageFelder(veranstaltung.id)))).rejects.toThrow(/redirect:/);

    const ergebnis = await wiederaufnehmen(
      emptyFormState,
      formData({ veranstaltungId: veranstaltung.id, zielstatus: "BESTAETIGT", bestaetigung: "1", zurueck: "/x" }),
    );
    expect(ergebnis.errors.zielstatus).toBeDefined();
  });

  it("erzeugt bei erneuter Absage einen neuen Vorgang mit eigener Checkliste", async () => {
    const { veranstaltung } = await setup([]);
    await expect(absagen(emptyFormState, formData(absageFelder(veranstaltung.id)))).rejects.toThrow(/redirect:/);
    const ersterVorgang = await prisma.stornoVorgang.findFirstOrThrow();
    await wiederaufnehmen(emptyFormState, formData({ veranstaltungId: veranstaltung.id, zielstatus: "GEPLANT", bestaetigung: "1", zurueck: "/x" })).catch(() => undefined);

    await expect(
      absagen(emptyFormState, formData(absageFelder(veranstaltung.id, { abgesagtAm: "2026-05-20", grund: "Erneut abgesagt" }))),
    ).rejects.toThrow(/redirect:/);

    const vorgaenge = await prisma.stornoVorgang.findMany({ orderBy: { erstelltAm: "asc" } });
    expect(vorgaenge).toHaveLength(2);
    expect(vorgaenge[0].id).toBe(ersterVorgang.id);
    expect(vorgaenge[1].aufgehobenAm).toBeNull();
    expect(await prisma.aufgabe.count()).toBe(STORNO_SCHRITTE.length * 2);
  });
});

describe("F-010 Aufgaben- und Dashboard-Sichtbarkeit", () => {
  beforeEach(leereDatenbank);
  afterEach(leereDatenbank);

  it("blendet normale Aufgaben abgesagter Veranstaltungen aus, hält aber offene Stornierungsaufgaben sichtbar", async () => {
    const { veranstaltung } = await setup([]);
    await expect(absagen(emptyFormState, formData(absageFelder(veranstaltung.id)))).rejects.toThrow(/redirect:/);
    const vorgang = await prisma.stornoVorgang.findFirstOrThrow();
    await prisma.aufgabe.create({
      data: { bezeichnung: "Normale Aufgabe", veranstaltungId: veranstaltung.id },
    });

    const aufgaben = await prisma.aufgabe.findMany({ include: { stornoVorgang: { select: { aufgehobenAm: true } } } });
    const sichtbar = aufgaben.filter((a) =>
      istSichtbareAufgabe({
        erledigt: a.erledigt,
        kategorie: a.kategorie,
        stornoVorgang: a.stornoVorgang,
        veranstaltung: { veranstaltungsstatus: "ABGESAGT", angebotsstatus: "OFFEN" },
      }),
    );
    expect(sichtbar).toHaveLength(STORNO_SCHRITTE.length);
    expect(sichtbar.every((a) => a.kategorie === "STORNO")).toBe(true);

    // Nach Aufhebung verschwinden auch die Stornierungsaufgaben aus der aktiven Sicht.
    await prisma.stornoVorgang.update({ where: { id: vorgang.id }, data: { aufgehobenAm: new Date() } });
    const aufgabenNachher = await prisma.aufgabe.findMany({ include: { stornoVorgang: { select: { aufgehobenAm: true } } } });
    const sichtbarNachher = aufgabenNachher.filter((a) =>
      istSichtbareAufgabe({
        erledigt: a.erledigt,
        kategorie: a.kategorie,
        stornoVorgang: a.stornoVorgang,
        veranstaltung: { veranstaltungsstatus: "ABGESAGT", angebotsstatus: "OFFEN" },
      }),
    );
    expect(sichtbarNachher).toHaveLength(0);
  });
});

describe("F-010 Geschäftsregel-Schutz für abgesagte Veranstaltungen", () => {
  beforeEach(leereDatenbank);
  afterEach(leereDatenbank);

  it("verhindert neue verbindliche Buchungen für eine abgesagte Veranstaltung", async () => {
    const { veranstaltung, buchungen } = await setup(["ANGEFRAGT"]);
    await expect(absagen(emptyFormState, formData(absageFelder(veranstaltung.id)))).rejects.toThrow(/redirect:/);

    const ergebnis = await updateBuchung(
      buchungen[0].id,
      emptyFormState,
      formData({
        leistung: buchungen[0].leistung,
        dienstleisterId: buchungen[0].dienstleisterId,
        veranstaltungId: veranstaltung.id,
        geplant: "3000,00",
        status: "BESTAETIGT",
      }),
    );
    expect(ergebnis.errors.status).toBeDefined();
  });

  it("verhindert neue positive Nachträge für eine abgesagte Veranstaltung", async () => {
    const { veranstaltung, buchungen } = await setup(["BESTAETIGT"]);
    const vertrag = await prisma.vertrag.create({
      data: {
        bezeichnung: "Catering-Vertrag",
        buchungId: buchungen[0].id,
        status: "UNTERSCHRIEBEN",
        unterzeichnungsdatum: new Date("2026-01-01T00:00:00Z"),
        dokumente: { create: { dateiname: "vertrag.pdf", speicherPfad: "vertrag.pdf", groesseBytes: 100, mimeTyp: "application/pdf" } },
      },
    });
    const nachtrag = await prisma.nachtrag.create({
      data: { vertragId: vertrag.id, bezeichnung: "Mehr Buffet", aenderungCent: 50_000, status: "UNVERBINDLICH" },
    });
    await expect(absagen(emptyFormState, formData(absageFelder(veranstaltung.id)))).rejects.toThrow(/redirect:/);

    const ergebnis = await confirmNachtrag(
      nachtrag.id,
      emptyFormState,
      formData({ bestaetigungsgrundlage: "SCHRIFTLICHE_BESTAETIGUNG", zurueck: "/x" }),
    );
    expect(ergebnis.errors.bestaetigungsgrundlage).toBeDefined();
    expect((await prisma.nachtrag.findUniqueOrThrow({ where: { id: nachtrag.id } })).status).toBe("UNVERBINDLICH");
  });

  it("schützt Buchungen mit Änderungs- oder Stornierungsverlauf vor dem Löschen", async () => {
    const { veranstaltung, buchungen } = await setup(["ANGEFRAGT"]);
    const gruppe = "g-schutz";
    await prisma.veranstaltungAenderung.create({
      data: { veranstaltungId: veranstaltung.id, gruppe, art: "TEILNEHMERZAHL", feld: "teilnehmerzahl", vorherWert: "80", nachherWert: "110" },
    });
    await prisma.aenderungBuchung.create({ data: { gruppe, buchungId: buchungen[0].id } });

    await expect(deleteBuchung(formData({ id: buchungen[0].id }))).rejects.toThrow(/fehler=historie/);
    expect(await prisma.buchung.count({ where: { id: buchungen[0].id } })).toBe(1);

    await expect(absagen(emptyFormState, formData(absageFelder(veranstaltung.id)))).rejects.toThrow(/redirect:/);
    await expect(deleteBuchung(formData({ id: buchungen[0].id }))).rejects.toThrow(/fehler=historie/);
    expect(await prisma.buchung.count({ where: { id: buchungen[0].id } })).toBe(1);
  });
});

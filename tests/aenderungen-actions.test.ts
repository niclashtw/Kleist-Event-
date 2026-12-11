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
import { toDateInput } from "@/lib/format";
import { updateVeranstaltung } from "@/app/veranstaltungen/actions";
import {
  aktualisiereAenderungBuchung,
  bestaetigeKeineBetroffenenBuchungen,
  speichereBetroffeneBuchungen,
} from "@/app/veranstaltungen/aenderungen-actions";

function formData(fields: Record<string, string>, multi: Record<string, string[]> = {}): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  for (const [key, werte] of Object.entries(multi)) for (const wert of werte) data.append(key, wert);
  return data;
}

async function leereDatenbank() {
  await prisma.stornoPositionEreignis.deleteMany();
  await prisma.stornoPosition.deleteMany();
  await prisma.stornoBuchung.deleteMany();
  await prisma.stornoVorgang.deleteMany();
  await prisma.aenderungBuchung.deleteMany();
  await prisma.veranstaltungAenderung.deleteMany();
  await prisma.anzahlung.updateMany({ data: { rechnungId: null } });
  await prisma.rechnung.deleteMany();
  await prisma.anzahlungEreignis.deleteMany();
  await prisma.anzahlung.deleteMany();
  await prisma.buchung.updateMany({ data: { bestaetigenderVertragId: null } });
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

async function setup() {
  const kunde = await prisma.kunde.create({ data: { name: "Änderungsfirma GmbH", kundentyp: "Firma" } });
  const veranstaltung = await prisma.veranstaltung.create({
    data: {
      bezeichnung: "Sommergala",
      kundeId: kunde.id,
      datum: new Date("2027-06-01T00:00:00Z"),
      ort: "Berlin",
      teilnehmerzahl: 80,
      budgetCent: 1_000_000,
      veranstaltungsstatus: "GEPLANT",
    },
  });
  const catering = await prisma.dienstleister.create({ data: { firma: "Tafelwerk Catering" } });
  const bestuhlung = await prisma.dienstleister.create({ data: { firma: "Stuhl & Co" } });
  const buchungCatering = await prisma.buchung.create({
    data: {
      leistung: "Buffet",
      geplantCent: 400_000,
      veranstaltungId: veranstaltung.id,
      dienstleisterId: catering.id,
      statusHistorie: { create: { status: "BESTAETIGT" } },
    },
  });
  const buchungBestuhlung = await prisma.buchung.create({
    data: {
      leistung: "Bestuhlung",
      geplantCent: 100_000,
      veranstaltungId: veranstaltung.id,
      dienstleisterId: bestuhlung.id,
      statusHistorie: { create: { status: "ANGEFRAGT" } },
    },
  });
  return { kunde, veranstaltung, buchungCatering, buchungBestuhlung };
}

function veranstaltungFelder(
  kundeId: string,
  extra: Record<string, string> = {},
): Record<string, string> {
  return {
    bezeichnung: "Sommergala",
    kundeId,
    art: "",
    datum: "2027-06-01",
    ort: "Berlin",
    teilnehmerzahl: "80",
    budget: "10000,00",
    angebotsstatus: "OFFEN",
    veranstaltungsstatus: "GEPLANT",
    aenderungsgrund: "",
    ...extra,
  };
}

describe("F-010 Veranstaltungsänderungen", () => {
  beforeEach(leereDatenbank);
  afterEach(leereDatenbank);

  it("dokumentiert eine Änderung der Teilnehmerzahl von 80 auf 110", async () => {
    const { kunde, veranstaltung } = await setup();

    await expect(
      updateVeranstaltung(
        veranstaltung.id,
        emptyFormState,
        formData(veranstaltungFelder(kunde.id, { teilnehmerzahl: "110", aenderungsgrund: "Kundenwunsch" })),
      ),
    ).rejects.toThrow(/tab=aenderungen/);

    const aenderungen = await prisma.veranstaltungAenderung.findMany();
    expect(aenderungen).toHaveLength(1);
    expect(aenderungen[0]).toMatchObject({
      art: "TEILNEHMERZAHL",
      vorherWert: "80",
      nachherWert: "110",
      grund: "Kundenwunsch",
      pruefungStatus: "OFFEN",
    });
    const gelesen = await prisma.veranstaltung.findUniqueOrThrow({ where: { id: veranstaltung.id } });
    expect(gelesen.teilnehmerzahl).toBe(110);
  });

  it("gruppiert mehrere gleichzeitig geänderte Felder in eine gemeinsame Gruppe", async () => {
    const { kunde, veranstaltung } = await setup();

    await expect(
      updateVeranstaltung(
        veranstaltung.id,
        emptyFormState,
        formData(veranstaltungFelder(kunde.id, { teilnehmerzahl: "110", ort: "Potsdam", budget: "15000,00" })),
      ),
    ).rejects.toThrow(/redirect:/);

    const aenderungen = await prisma.veranstaltungAenderung.findMany();
    expect(aenderungen).toHaveLength(3);
    const gruppen = new Set(aenderungen.map((a) => a.gruppe));
    expect(gruppen.size).toBe(1);
    expect(aenderungen.every((a) => a.pruefungStatus === "OFFEN")).toBe(true);
  });

  it("erzeugt keine Historieneinträge bei unveränderten Werten", async () => {
    const { kunde, veranstaltung } = await setup();

    await expect(
      updateVeranstaltung(veranstaltung.id, emptyFormState, formData(veranstaltungFelder(kunde.id))),
    ).rejects.toThrow(/redirect:/);

    expect(await prisma.veranstaltungAenderung.count()).toBe(0);
  });

  it("verhindert das Setzen von ABGESAGT über die normale Bearbeitung", async () => {
    const { kunde, veranstaltung } = await setup();

    const ergebnis = await updateVeranstaltung(
      veranstaltung.id,
      emptyFormState,
      formData(veranstaltungFelder(kunde.id, { veranstaltungsstatus: "ABGESAGT" })),
    );
    expect(ergebnis.errors.veranstaltungsstatus).toBeDefined();
    const gelesen = await prisma.veranstaltung.findUniqueOrThrow({ where: { id: veranstaltung.id } });
    expect(gelesen.veranstaltungsstatus).toBe("GEPLANT");
    expect(await prisma.stornoVorgang.count()).toBe(0);
  });

  it("nimmt keine automatische Preis- oder Vertragsänderung vor", async () => {
    const { kunde, veranstaltung, buchungCatering } = await setup();
    const vertrag = await prisma.vertrag.create({
      data: { bezeichnung: "Catering-Vertrag", buchungId: buchungCatering.id, urspruenglichCent: 400_000 },
    });

    await expect(
      updateVeranstaltung(
        veranstaltung.id,
        emptyFormState,
        formData(veranstaltungFelder(kunde.id, { teilnehmerzahl: "110" })),
      ),
    ).rejects.toThrow(/redirect:/);

    const buchung = await prisma.buchung.findUniqueOrThrow({ where: { id: buchungCatering.id } });
    expect(buchung.geplantCent).toBe(400_000);
    const vertragGelesen = await prisma.vertrag.findUniqueOrThrow({ where: { id: vertrag.id } });
    expect(vertragGelesen.urspruenglichCent).toBe(400_000);
    expect(vertragGelesen.status).toBe("ENTWURF");
  });

  it("verhindert einen Kundenwechsel, sobald Rechnungen oder Anzahlungen bestehen", async () => {
    const { veranstaltung } = await setup();
    const andererKunde = await prisma.kunde.create({ data: { name: "Fremder Kunde", kundentyp: "Firma" } });
    await prisma.anzahlung.create({
      data: { veranstaltungId: veranstaltung.id, betragCent: 300_000, eingangAm: new Date("2026-01-01T00:00:00Z") },
    });

    const ergebnis = await updateVeranstaltung(
      veranstaltung.id,
      emptyFormState,
      formData(veranstaltungFelder(andererKunde.id)),
    );
    expect(ergebnis.errors.kundeId).toBeDefined();
    const gelesen = await prisma.veranstaltung.findUniqueOrThrow({ where: { id: veranstaltung.id } });
    expect(gelesen.kundeId).not.toBe(andererKunde.id);
  });

  it("berechnet bei einer Datumsänderung den Vendor-Cutoff neu und lässt bestehende Termine unverändert", async () => {
    const { kunde, veranstaltung } = await setup();
    const termin = await prisma.termin.create({
      data: { bezeichnung: "Aufbau", datum: new Date("2027-05-31T00:00:00Z"), beginnMinuten: 480, veranstaltungId: veranstaltung.id },
    });

    await expect(
      updateVeranstaltung(
        veranstaltung.id,
        emptyFormState,
        formData(veranstaltungFelder(kunde.id, { datum: "2027-06-15" })),
      ),
    ).rejects.toThrow(/redirect:/);

    const gelesen = await prisma.veranstaltung.findUniqueOrThrow({ where: { id: veranstaltung.id } });
    expect(toDateInput(gelesen.vendorCutoff)).toBe("2027-05-25");
    const terminGelesen = await prisma.termin.findUniqueOrThrow({ where: { id: termin.id } });
    expect(toDateInput(terminGelesen.datum)).toBe("2027-05-31");
  });

  it("erhält bei einer Auftragswertsenkung bestehende Rechnungen und Anzahlungen", async () => {
    const { kunde, veranstaltung } = await setup();
    await prisma.anzahlung.create({
      data: { veranstaltungId: veranstaltung.id, betragCent: 300_000, eingangAm: new Date("2026-01-01T00:00:00Z") },
    });
    const rechnung = await prisma.rechnung.create({
      data: { art: "ANZAHLUNG", status: "VERSENDET", betragCent: 300_000, veranstaltungId: veranstaltung.id },
    });

    await expect(
      updateVeranstaltung(
        veranstaltung.id,
        emptyFormState,
        formData(veranstaltungFelder(kunde.id, { budget: "5000,00" })),
      ),
    ).rejects.toThrow(/redirect:/);

    expect(await prisma.rechnung.count({ where: { id: rechnung.id } })).toBe(1);
    expect(await prisma.anzahlung.count({ where: { veranstaltungId: veranstaltung.id } })).toBe(1);
    const aenderung = await prisma.veranstaltungAenderung.findFirstOrThrow();
    expect(aenderung.art).toBe("AUFTRAGSWERT");
    expect(aenderung.vorherWert).toMatch(/10\.000,00/);
  });

  it("verhindert eine stille Wiederaufnahme über die normale Bearbeitung (Stornierungsprozess)", async () => {
    const { kunde, veranstaltung } = await setup();
    const vorgang = await prisma.stornoVorgang.create({
      data: { veranstaltungId: veranstaltung.id, abgesagtAm: new Date("2026-05-01T00:00:00Z"), grund: "Kunde" },
    });
    await prisma.veranstaltung.update({
      where: { id: veranstaltung.id },
      data: { veranstaltungsstatus: "ABGESAGT" },
    });

    const ergebnis = await updateVeranstaltung(
      veranstaltung.id,
      emptyFormState,
      formData(veranstaltungFelder(kunde.id, { veranstaltungsstatus: "GEPLANT" })),
    );
    expect(ergebnis.errors.veranstaltungsstatus).toBeDefined();

    const gelesen = await prisma.stornoVorgang.findUniqueOrThrow({ where: { id: vorgang.id } });
    expect(gelesen.aufgehobenAm).toBeNull();
    const veranstaltungGelesen = await prisma.veranstaltung.findUniqueOrThrow({ where: { id: veranstaltung.id } });
    expect(veranstaltungGelesen.veranstaltungsstatus).toBe("ABGESAGT");
  });
});

describe("F-010 Betroffene Buchungen", () => {
  beforeEach(leereDatenbank);
  afterEach(leereDatenbank);

  async function setupMitAenderung() {
    const basis = await setup();
    await expect(
      updateVeranstaltung(
        basis.veranstaltung.id,
        emptyFormState,
        formData(veranstaltungFelder(basis.kunde.id, { teilnehmerzahl: "110" })),
      ),
    ).rejects.toThrow(/redirect:/);
    const gruppe = (await prisma.veranstaltungAenderung.findFirstOrThrow()).gruppe;
    return { ...basis, gruppe };
  }

  it("dokumentiert ausgewählte betroffene Buchungen und setzt den Prüfstatus", async () => {
    const { veranstaltung, gruppe, buchungCatering } = await setupMitAenderung();

    await expect(
      speichereBetroffeneBuchungen(
        emptyFormState,
        formData({ gruppe, veranstaltungId: veranstaltung.id, zurueck: "/x" }, { buchungIds: [buchungCatering.id] }),
      ),
    ).rejects.toThrow(/redirect:/);

    expect(await prisma.aenderungBuchung.count()).toBe(1);
    const zeilen = await prisma.veranstaltungAenderung.findMany();
    expect(zeilen.every((z) => z.pruefungStatus === "BETROFFENE_DOKUMENTIERT")).toBe(true);
  });

  it("verhindert veranstaltungsübergreifende Buchungszuordnungen", async () => {
    const { veranstaltung, gruppe } = await setupMitAenderung();
    const andereVeranstaltung = await prisma.veranstaltung.create({
      data: { bezeichnung: "Fremd", kundeId: veranstaltung.kundeId },
    });
    const fremdeBuchung = await prisma.buchung.create({
      data: {
        leistung: "Fremd",
        veranstaltungId: andereVeranstaltung.id,
        dienstleisterId: (await prisma.dienstleister.findFirstOrThrow()).id,
      },
    });

    const ergebnis = await speichereBetroffeneBuchungen(
      emptyFormState,
      formData({ gruppe, veranstaltungId: veranstaltung.id, zurueck: "/x" }, { buchungIds: [fremdeBuchung.id] }),
    );
    expect(ergebnis.errors.buchungIds).toBeDefined();
    expect(await prisma.aenderungBuchung.count()).toBe(0);
  });

  it("erzeugt bei wiederholter Übermittlung keine Duplikate", async () => {
    const { veranstaltung, gruppe, buchungCatering } = await setupMitAenderung();
    const daten = formData(
      { gruppe, veranstaltungId: veranstaltung.id, zurueck: "/x" },
      { buchungIds: [buchungCatering.id] },
    );

    await expect(speichereBetroffeneBuchungen(emptyFormState, daten)).rejects.toThrow(/redirect:/);
    await expect(speichereBetroffeneBuchungen(emptyFormState, daten)).rejects.toThrow(/redirect:/);
    expect(await prisma.aenderungBuchung.count()).toBe(1);
  });

  it("bestätigt ausdrücklich, dass keine Buchung betroffen ist", async () => {
    const { veranstaltung, gruppe } = await setupMitAenderung();

    await expect(
      bestaetigeKeineBetroffenenBuchungen(
        formData({ gruppe, veranstaltungId: veranstaltung.id, zurueck: "/x" }),
      ),
    ).rejects.toThrow(/redirect:/);

    const zeilen = await prisma.veranstaltungAenderung.findMany();
    expect(zeilen.every((z) => z.pruefungStatus === "KEINE_ERFORDERLICH")).toBe(true);
  });

  it("aktualisiert den Bearbeitungsstand einer betroffenen Buchung", async () => {
    const { veranstaltung, gruppe, buchungCatering } = await setupMitAenderung();
    await expect(
      speichereBetroffeneBuchungen(
        emptyFormState,
        formData({ gruppe, veranstaltungId: veranstaltung.id, zurueck: "/x" }, { buchungIds: [buchungCatering.id] }),
      ),
    ).rejects.toThrow(/redirect:/);
    const zuordnung = await prisma.aenderungBuchung.findFirstOrThrow();

    await expect(
      aktualisiereAenderungBuchung(
        zuordnung.id,
        emptyFormState,
        formData({ status: "ANPASSUNG_ERFORDERLICH", notiz: "Mehr Buffet", zurueck: "/x" }),
      ),
    ).rejects.toThrow(/redirect:/);

    const gelesen = await prisma.aenderungBuchung.findUniqueOrThrow({ where: { id: zuordnung.id } });
    expect(gelesen.bearbeitungsstatus).toBe("ANPASSUNG_ERFORDERLICH");
    expect(gelesen.notiz).toBe("Mehr Buffet");
  });

  it("weist einen ungültigen Bearbeitungsstand zurück", async () => {
    const { veranstaltung, gruppe, buchungCatering } = await setupMitAenderung();
    await expect(
      speichereBetroffeneBuchungen(
        emptyFormState,
        formData({ gruppe, veranstaltungId: veranstaltung.id, zurueck: "/x" }, { buchungIds: [buchungCatering.id] }),
      ),
    ).rejects.toThrow(/redirect:/);
    const zuordnung = await prisma.aenderungBuchung.findFirstOrThrow();

    const ergebnis = await aktualisiereAenderungBuchung(
      zuordnung.id,
      emptyFormState,
      formData({ status: "QUATSCH", zurueck: "/x" }),
    );
    expect(ergebnis.errors.status).toBeDefined();
  });
});

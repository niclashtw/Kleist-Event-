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
import type { Prisma } from "@/lib/generated/prisma/client";
import { emptyFormState } from "@/lib/forms";
import {
  createRechnung,
  createZahlung,
  deleteRechnung,
  deleteZahlung,
  festschreibenRechnung,
  hebeAnzahlungZuordnungAuf,
  korrigiereZahlung,
  markiereRechnungVersendet,
  ordneAnzahlungZu,
  updateRechnung,
} from "@/app/rechnungen/actions";
import { berechneRechnungsKennzahlen } from "@/lib/rechnungen";
import { ladeAnzahlungsuebersicht } from "@/lib/anzahlung";

function formData(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

async function leereDatenbank() {
  await prisma.zahlungEreignis.deleteMany();
  await prisma.zahlung.deleteMany();
  await prisma.rechnungDokument.deleteMany();
  await prisma.rechnungEreignis.deleteMany();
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

beforeEach(async () => {
  await leereDatenbank();
});

// Wichtig: Die neuen Tabellen (Rechnung/Zahlung) referenzieren Veranstaltung/Buchung mit
// onDelete: Restrict. Ohne Aufräumen würden die leereDatenbank-Helfer der Bestandstests an
// einer Fremdschlüsselverletzung scheitern. Deshalb wird nach jedem Test aufgeräumt.
afterEach(async () => {
  await leereDatenbank();
});

async function setup() {
  const kunde = await prisma.kunde.create({ data: { name: "Rechnungsfirma GmbH", kundentyp: "Firma" } });
  const veranstaltung = await prisma.veranstaltung.create({
    data: { bezeichnung: "Rechnungsgala", kundeId: kunde.id, budgetCent: 2000000, datum: new Date(Date.UTC(2027, 5, 1)) },
  });
  const dienstleister = await prisma.dienstleister.create({ data: { firma: "Rechnung Catering" } });
  const buchung = await prisma.buchung.create({
    data: { leistung: "Buffet", veranstaltungId: veranstaltung.id, dienstleisterId: dienstleister.id, status: "BESTAETIGT", bestaetigtCent: 500000 },
  });
  return { kunde, veranstaltung, dienstleister, buchung };
}

async function rechnungAnlegen(veranstaltungId: string, over: Partial<Prisma.RechnungUncheckedCreateInput> = {}) {
  return prisma.rechnung.create({
    data: {
      richtung: "AUSGANG",
      art: "REST",
      status: "ENTWURF",
      betragCent: 1400000,
      veranstaltungId,
      ...over,
    },
  });
}

describe("createRechnung", () => {
  it("legt eine Ausgangsrechnung als Entwurf an", async () => {
    const { veranstaltung } = await setup();
    await expect(
      createRechnung(
        emptyFormState,
        formData({
          veranstaltungId: veranstaltung.id,
          richtung: "AUSGANG",
          art: "REST",
          betrag: "14000,00",
          rechnungsdatum: "2027-05-01",
        }),
      ),
    ).rejects.toThrow(RedirectError);
    const rechnung = await prisma.rechnung.findFirst();
    expect(rechnung?.status).toBe("ENTWURF");
    expect(rechnung?.betragCent).toBe(1400000);
    expect(rechnung?.buchungId).toBeNull();
  });

  it("legt eine Dienstleisterrechnung mit Buchung an", async () => {
    const { veranstaltung, buchung } = await setup();
    await expect(
      createRechnung(
        emptyFormState,
        formData({
          veranstaltungId: veranstaltung.id,
          buchungId: buchung.id,
          richtung: "EINGANG",
          art: "DIENSTLEISTER",
          betrag: "5000,00",
        }),
      ),
    ).rejects.toThrow(RedirectError);
    const rechnung = await prisma.rechnung.findFirst();
    expect(rechnung?.buchungId).toBe(buchung.id);
    expect(rechnung?.richtung).toBe("EINGANG");
  });

  it("verhindert eine Buchung aus einer anderen Veranstaltung", async () => {
    const { veranstaltung, buchung } = await setup();
    const andere = await prisma.veranstaltung.create({
      data: { bezeichnung: "Andere", kundeId: (await prisma.kunde.findFirstOrThrow()).id },
    });
    const ergebnis = await createRechnung(
      emptyFormState,
      formData({
        veranstaltungId: andere.id,
        buchungId: buchung.id,
        richtung: "EINGANG",
        art: "DIENSTLEISTER",
        betrag: "5000,00",
      }),
    );
    expect(ergebnis.errors.buchungId).toBeTruthy();
    expect(await prisma.rechnung.count()).toBe(0);
    expect(veranstaltung.id).toBeTruthy();
  });

  it("lehnt einen negativen oder fehlenden Betrag ab", async () => {
    const { veranstaltung } = await setup();
    const ergebnis = await createRechnung(
      emptyFormState,
      formData({ veranstaltungId: veranstaltung.id, richtung: "AUSGANG", art: "REST", betrag: "-5,00" }),
    );
    expect(ergebnis.errors.betrag).toBeTruthy();
  });
});

describe("Restrechnungs-Abweichung (BR05)", () => {
  it("akzeptiert den regulären 70-%-Betrag ohne Bestätigung", async () => {
    const { veranstaltung } = await setup(); // Budget 20.000 € => regulär 14.000 €
    await expect(
      createRechnung(
        emptyFormState,
        formData({ veranstaltungId: veranstaltung.id, richtung: "AUSGANG", art: "REST", betrag: "14000,00" }),
      ),
    ).rejects.toThrow(RedirectError);
    expect(await prisma.rechnung.count()).toBe(1);
  });

  it("verlangt bei abweichendem Betrag eine ausdrückliche Bestätigung", async () => {
    const { veranstaltung } = await setup();
    const ergebnis = await createRechnung(
      emptyFormState,
      formData({ veranstaltungId: veranstaltung.id, richtung: "AUSGANG", art: "REST", betrag: "12000,00" }),
    );
    expect(ergebnis.errors.abweichungBestaetigt).toBeTruthy();
    expect(await prisma.rechnung.count()).toBe(0);
  });

  it("legt eine abweichende Restrechnung nach Bestätigung an und dokumentiert die Abweichung", async () => {
    const { veranstaltung } = await setup();
    await expect(
      createRechnung(
        emptyFormState,
        formData({
          veranstaltungId: veranstaltung.id,
          richtung: "AUSGANG",
          art: "REST",
          betrag: "12000,00",
          abweichungBestaetigt: "1",
        }),
      ),
    ).rejects.toThrow(RedirectError);
    const rechnung = await prisma.rechnung.findFirstOrThrow({ include: { ereignisse: true } });
    expect(rechnung.betragCent).toBe(1200000);
    expect(rechnung.ereignisse.some((ereignis) => ereignis.aktion === "ABWEICHUNG_BESTAETIGT")).toBe(true);
  });
});

describe("Lebenszyklus", () => {
  it("erlaubt Bearbeiten nur im Entwurf", async () => {
    const { veranstaltung } = await setup();
    const rechnung = await rechnungAnlegen(veranstaltung.id, { status: "FESTGESCHRIEBEN" });
    const ergebnis = await updateRechnung(
      rechnung.id,
      emptyFormState,
      formData({ veranstaltungId: veranstaltung.id, richtung: "AUSGANG", art: "REST", betrag: "1,00" }),
    );
    expect(ergebnis.errors.betrag).toBeTruthy();
  });

  it("schreibt einen Entwurf fest", async () => {
    const { veranstaltung } = await setup();
    const rechnung = await rechnungAnlegen(veranstaltung.id);
    await expect(festschreibenRechnung(formData({ id: rechnung.id }))).rejects.toThrow(RedirectError);
    expect((await prisma.rechnung.findUniqueOrThrow({ where: { id: rechnung.id } })).status).toBe("FESTGESCHRIEBEN");
  });

  it("löscht nur Entwürfe, festgeschriebene sind geschützt", async () => {
    const { veranstaltung } = await setup();
    const entwurf = await rechnungAnlegen(veranstaltung.id);
    const fest = await rechnungAnlegen(veranstaltung.id, { status: "FESTGESCHRIEBEN" });
    await expect(deleteRechnung(formData({ id: entwurf.id }))).rejects.toThrow(RedirectError);
    expect(await prisma.rechnung.findUnique({ where: { id: entwurf.id } })).toBeNull();
    await expect(deleteRechnung(formData({ id: fest.id }))).rejects.toThrow(RedirectError);
    expect(await prisma.rechnung.findUnique({ where: { id: fest.id } })).not.toBeNull();
  });
});

describe("markiereRechnungVersendet", () => {
  it("dokumentiert das Versanddatum einer Ausgangsrechnung", async () => {
    const { veranstaltung } = await setup();
    const rechnung = await rechnungAnlegen(veranstaltung.id, { status: "FESTGESCHRIEBEN" });
    await expect(
      markiereRechnungVersendet(rechnung.id, emptyFormState, formData({ versandAm: "2026-12-01" })),
    ).rejects.toThrow(RedirectError);
    expect((await prisma.rechnung.findUniqueOrThrow({ where: { id: rechnung.id } })).versandAm?.toISOString()).toBe(
      new Date(Date.UTC(2026, 11, 1)).toISOString(),
    );
  });

  it("lehnt ein zukünftiges Versanddatum ab", async () => {
    const { veranstaltung } = await setup();
    const rechnung = await rechnungAnlegen(veranstaltung.id, { status: "FESTGESCHRIEBEN" });
    const ergebnis = await markiereRechnungVersendet(rechnung.id, emptyFormState, formData({ versandAm: "2099-01-01" }));
    expect(ergebnis.errors.versandAm).toBeTruthy();
  });
});

describe("Zahlungen", () => {
  it("erfasst Teilzahlungen und leitet den Status ab", async () => {
    const { veranstaltung } = await setup();
    const rechnung = await rechnungAnlegen(veranstaltung.id, { status: "FESTGESCHRIEBEN", betragCent: 100000 });
    await expect(
      createZahlung(emptyFormState, formData({ rechnungId: rechnung.id, betrag: "400,00", zahlungsdatum: "2026-12-01" })),
    ).rejects.toThrow(RedirectError);
    const geladen = await prisma.rechnung.findUniqueOrThrow({ where: { id: rechnung.id }, include: { zahlungen: true } });
    const kennzahlen = berechneRechnungsKennzahlen(geladen);
    expect(kennzahlen.status).toBe("TEILWEISE_BEZAHLT");
    expect(kennzahlen.offenCent).toBe(60000);
  });

  it("lehnt zukünftige Zahlungsdaten ab", async () => {
    const { veranstaltung } = await setup();
    const rechnung = await rechnungAnlegen(veranstaltung.id, { status: "FESTGESCHRIEBEN" });
    const ergebnis = await createZahlung(
      emptyFormState,
      formData({ rechnungId: rechnung.id, betrag: "100,00", zahlungsdatum: "2099-01-01" }),
    );
    expect(ergebnis.errors.zahlungsdatum).toBeTruthy();
    expect(await prisma.zahlung.count()).toBe(0);
  });

  it("erlaubt Zahlungen auf Anzahlungsrechnungen nicht direkt", async () => {
    const { veranstaltung } = await setup();
    const rechnung = await rechnungAnlegen(veranstaltung.id, { art: "ANZAHLUNG", status: "FESTGESCHRIEBEN" });
    const ergebnis = await createZahlung(
      emptyFormState,
      formData({ rechnungId: rechnung.id, betrag: "100,00", zahlungsdatum: "2026-12-01" }),
    );
    expect(ergebnis.errors.rechnungId).toBeTruthy();
  });

  it("dokumentiert Korrekturen und Löschungen", async () => {
    const { veranstaltung } = await setup();
    const rechnung = await rechnungAnlegen(veranstaltung.id, { status: "FESTGESCHRIEBEN" });
    await expect(
      createZahlung(emptyFormState, formData({ rechnungId: rechnung.id, betrag: "100,00", zahlungsdatum: "2026-12-01" })),
    ).rejects.toThrow(RedirectError);
    const zahlung = await prisma.zahlung.findFirstOrThrow();
    await expect(
      korrigiereZahlung(zahlung.id, emptyFormState, formData({ betrag: "150,00", zahlungsdatum: "2026-12-02" })),
    ).rejects.toThrow(RedirectError);
    await expect(deleteZahlung(formData({ id: zahlung.id }))).rejects.toThrow(RedirectError);
    const ereignisse = await prisma.zahlungEreignis.findMany({ where: { zahlungId: zahlung.id } });
    expect(ereignisse.map((e) => e.aktion).sort()).toEqual(["ERFASST", "GELOESCHT", "KORRIGIERT"]);
  });
});

describe("Anzahlungs-Zuordnung (Integration F-003)", () => {
  it("ordnet eine Anzahlung zu, ohne eine neue Geldbewegung zu erzeugen", async () => {
    const { veranstaltung } = await setup();
    const anzahlung = await prisma.anzahlung.create({
      data: { veranstaltungId: veranstaltung.id, betragCent: 600000, eingangAm: new Date(Date.UTC(2026, 11, 1)) },
    });
    const rechnung = await rechnungAnlegen(veranstaltung.id, { art: "ANZAHLUNG", betragCent: 600000, status: "FESTGESCHRIEBEN" });

    await expect(
      ordneAnzahlungZu(emptyFormState, formData({ anzahlungId: anzahlung.id, rechnungId: rechnung.id })),
    ).rejects.toThrow(RedirectError);

    // Keine zusätzliche Geldbewegung: weiterhin genau eine Anzahlung, keine Zahlung.
    expect(await prisma.anzahlung.count()).toBe(1);
    expect(await prisma.zahlung.count()).toBe(0);
    const verknuepft = await prisma.anzahlung.findUniqueOrThrow({ where: { id: anzahlung.id } });
    expect(verknuepft.rechnungId).toBe(rechnung.id);
  });

  it("verhindert Zuordnungen zu Rechnungen anderer Veranstaltungen", async () => {
    const { veranstaltung } = await setup();
    const anzahlung = await prisma.anzahlung.create({
      data: { veranstaltungId: veranstaltung.id, betragCent: 100000, eingangAm: new Date(Date.UTC(2026, 11, 1)) },
    });
    const andere = await prisma.veranstaltung.create({
      data: { bezeichnung: "Fremd", kundeId: (await prisma.kunde.findFirstOrThrow()).id },
    });
    const fremdRechnung = await rechnungAnlegen(andere.id, { art: "ANZAHLUNG", betragCent: 100000, status: "FESTGESCHRIEBEN" });
    const ergebnis = await ordneAnzahlungZu(
      emptyFormState,
      formData({ anzahlungId: anzahlung.id, rechnungId: fremdRechnung.id }),
    );
    expect(ergebnis.errors.rechnungId).toBeTruthy();
  });

  it("verhindert Zuordnungen zu falschen Rechnungsarten", async () => {
    const { veranstaltung } = await setup();
    const anzahlung = await prisma.anzahlung.create({
      data: { veranstaltungId: veranstaltung.id, betragCent: 100000, eingangAm: new Date(Date.UTC(2026, 11, 1)) },
    });
    const restRechnung = await rechnungAnlegen(veranstaltung.id, { art: "REST", status: "FESTGESCHRIEBEN" });
    const ergebnis = await ordneAnzahlungZu(
      emptyFormState,
      formData({ anzahlungId: anzahlung.id, rechnungId: restRechnung.id }),
    );
    expect(ergebnis.errors.rechnungId).toBeTruthy();
  });

  it("erhält BR01: eine Anzahlungsrechnung ohne Zahlung erfüllt BR01 nicht", async () => {
    const { veranstaltung } = await setup();
    await rechnungAnlegen(veranstaltung.id, { art: "ANZAHLUNG", betragCent: 600000, status: "FESTGESCHRIEBEN" });
    const uebersicht = await ladeAnzahlungsuebersicht(veranstaltung.id);
    expect(uebersicht.eingegangenCent).toBe(0);
    expect(uebersicht.freigegeben).toBe(false);
  });

  it("erhält BR01: eine zugeordnete tatsächliche Anzahlung erfüllt BR01", async () => {
    const { veranstaltung } = await setup();
    const rechnung = await rechnungAnlegen(veranstaltung.id, { art: "ANZAHLUNG", betragCent: 600000, status: "FESTGESCHRIEBEN" });
    const anzahlung = await prisma.anzahlung.create({
      data: { veranstaltungId: veranstaltung.id, betragCent: 600000, eingangAm: new Date(Date.UTC(2026, 11, 1)) },
    });
    await expect(
      ordneAnzahlungZu(emptyFormState, formData({ anzahlungId: anzahlung.id, rechnungId: rechnung.id })),
    ).rejects.toThrow(RedirectError);
    const uebersicht = await ladeAnzahlungsuebersicht(veranstaltung.id);
    expect(uebersicht.freigegeben).toBe(true);
    expect(uebersicht.eingegangenCent).toBe(600000);
  });

  it("kann die Zuordnung aufheben, ohne die Anzahlung zu löschen", async () => {
    const { veranstaltung } = await setup();
    const rechnung = await rechnungAnlegen(veranstaltung.id, { art: "ANZAHLUNG", betragCent: 600000, status: "FESTGESCHRIEBEN" });
    const anzahlung = await prisma.anzahlung.create({
      data: { veranstaltungId: veranstaltung.id, betragCent: 600000, eingangAm: new Date(Date.UTC(2026, 11, 1)), rechnungId: rechnung.id },
    });
    await expect(hebeAnzahlungZuordnungAuf(formData({ anzahlungId: anzahlung.id }))).rejects.toThrow(RedirectError);
    const geladen = await prisma.anzahlung.findUniqueOrThrow({ where: { id: anzahlung.id } });
    expect(geladen.rechnungId).toBeNull();
    expect(geladen.betragCent).toBe(600000);
  });
});

import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";

async function leereDatenbank() {
  await prisma.risikoakzeptanz.deleteMany();
  await prisma.buchungStatusEreignis.deleteMany();
  await prisma.buchung.deleteMany();
  await prisma.aufgabe.deleteMany();
  await prisma.termin.deleteMany();
  await prisma.veranstaltung.deleteMany();
  await prisma.kunde.deleteMany();
  await prisma.dienstleister.deleteMany();
  await prisma.gewerk.deleteMany();
}

async function kundeAnlegen(name = "Testfirma GmbH") {
  return prisma.kunde.create({
    data: { name, kundentyp: "Firma", email: "info@beispiel.de" },
  });
}

describe("Kunden und Veranstaltungen speichern", () => {
  beforeEach(leereDatenbank);

  it("legt einen Kunden an und liest ihn wieder", async () => {
    const kunde = await kundeAnlegen("Nordwind GmbH");
    const gelesen = await prisma.kunde.findUnique({ where: { id: kunde.id } });
    expect(gelesen?.name).toBe("Nordwind GmbH");
    expect(gelesen?.kundentyp).toBe("Firma");
  });

  it("ordnet eine Veranstaltung genau einem Kunden zu", async () => {
    const kunde = await kundeAnlegen();
    const veranstaltung = await prisma.veranstaltung.create({
      data: { bezeichnung: "Sommerfest", kundeId: kunde.id },
    });

    const mitKunde = await prisma.veranstaltung.findUnique({
      where: { id: veranstaltung.id },
      include: { kunde: true },
    });
    expect(mitKunde?.kunde.id).toBe(kunde.id);

    const kundeMitVeranstaltungen = await prisma.kunde.findUnique({
      where: { id: kunde.id },
      include: { veranstaltungen: true },
    });
    expect(kundeMitVeranstaltungen?.veranstaltungen).toHaveLength(1);
  });

  it("speichert Geldbetraege centgenau ohne Rundungsfehler", async () => {
    const kunde = await kundeAnlegen();
    const veranstaltung = await prisma.veranstaltung.create({
      data: { bezeichnung: "Gala", kundeId: kunde.id, budgetCent: 1780050 },
    });
    const gelesen = await prisma.veranstaltung.findUnique({ where: { id: veranstaltung.id } });
    expect(gelesen?.budgetCent).toBe(1780050);
    expect(gelesen?.budgetCent).not.toBe(1780050.0000001);
  });

  it("aktualisiert die Werte dauerhaft", async () => {
    const kunde = await kundeAnlegen();
    const veranstaltung = await prisma.veranstaltung.create({
      data: { bezeichnung: "Alt", kundeId: kunde.id },
    });

    await prisma.veranstaltung.update({
      where: { id: veranstaltung.id },
      data: { bezeichnung: "Neu", veranstaltungsstatus: "BESTAETIGT" },
    });

    const gelesen = await prisma.veranstaltung.findUnique({ where: { id: veranstaltung.id } });
    expect(gelesen?.bezeichnung).toBe("Neu");
    expect(gelesen?.veranstaltungsstatus).toBe("BESTAETIGT");
  });

  it("loescht eine Veranstaltung", async () => {
    const kunde = await kundeAnlegen();
    const veranstaltung = await prisma.veranstaltung.create({
      data: { bezeichnung: "Wegwerf", kundeId: kunde.id },
    });

    await prisma.veranstaltung.delete({ where: { id: veranstaltung.id } });
    expect(await prisma.veranstaltung.count()).toBe(0);
  });

  it("verhindert das Loeschen eines Kunden mit Veranstaltungen", async () => {
    const kunde = await kundeAnlegen();
    await prisma.veranstaltung.create({ data: { bezeichnung: "Bleibt", kundeId: kunde.id } });

    await expect(prisma.kunde.delete({ where: { id: kunde.id } })).rejects.toThrow();
    expect(await prisma.kunde.count()).toBe(1);
  });

  it("loescht einen Kunden ohne Veranstaltungen", async () => {
    const kunde = await kundeAnlegen();
    await prisma.kunde.delete({ where: { id: kunde.id } });
    expect(await prisma.kunde.count()).toBe(0);
  });
});

describe("Dienstleister, Gewerke und Buchungen speichern", () => {
  beforeEach(leereDatenbank);

  it("speichert einen Dienstleister mit mehreren Gewerken (n:m)", async () => {
    const catering = await prisma.gewerk.create({ data: { name: "Catering" } });
    const service = await prisma.gewerk.create({ data: { name: "Servicepersonal" } });

    const dienstleister = await prisma.dienstleister.create({
      data: {
        firma: "Tafelwerk",
        gewerke: { connect: [{ id: catering.id }, { id: service.id }] },
      },
    });

    const gelesen = await prisma.dienstleister.findUniqueOrThrow({
      where: { id: dienstleister.id },
      include: { gewerke: true },
    });
    expect(gelesen.gewerke.map((gewerk) => gewerk.name).sort()).toEqual(["Catering", "Servicepersonal"]);
  });

  it("erlaubt eine unbewertete Zuverlaessigkeit (null bleibt null)", async () => {
    const dienstleister = await prisma.dienstleister.create({ data: { firma: "Ohne Bewertung" } });
    const gelesen = await prisma.dienstleister.findUniqueOrThrow({ where: { id: dienstleister.id } });
    expect(gelesen.zuverlaessigkeit).toBeNull();
  });

  it("verhindert das Loeschen eines Dienstleisters mit Buchungen", async () => {
    const kunde = await kundeAnlegen();
    const veranstaltung = await prisma.veranstaltung.create({ data: { bezeichnung: "Event", kundeId: kunde.id } });
    const dienstleister = await prisma.dienstleister.create({ data: { firma: "Bleibt" } });
    await prisma.buchung.create({
      data: { leistung: "Buffet", veranstaltungId: veranstaltung.id, dienstleisterId: dienstleister.id },
    });

    await expect(prisma.dienstleister.delete({ where: { id: dienstleister.id } })).rejects.toThrow();
  });

  it("loescht Buchungen mit ihrer Statushistorie (Cascade)", async () => {
    const kunde = await kundeAnlegen();
    const veranstaltung = await prisma.veranstaltung.create({ data: { bezeichnung: "Event", kundeId: kunde.id } });
    const dienstleister = await prisma.dienstleister.create({ data: { firma: "Weg" } });
    const buchung = await prisma.buchung.create({
      data: {
        leistung: "Buffet",
        veranstaltungId: veranstaltung.id,
        dienstleisterId: dienstleister.id,
        statusHistorie: { create: { status: "ANGEFRAGT" } },
      },
    });

    await prisma.buchung.delete({ where: { id: buchung.id } });
    expect(await prisma.buchungStatusEreignis.count()).toBe(0);
  });
});

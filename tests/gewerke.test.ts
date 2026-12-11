import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { ensureGewerke, ladeGewerke } from "@/lib/gewerke";
import { GEWERKE_START } from "@/lib/options";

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

describe("ensureGewerke", () => {
  beforeEach(leereDatenbank);

  it("legt alle vereinbarten Gewerke an", async () => {
    await ensureGewerke();
    const gewerke = await prisma.gewerk.findMany();
    expect(gewerke).toHaveLength(GEWERKE_START.length);
    expect(gewerke.map((gewerk) => gewerk.name).sort()).toEqual([...GEWERKE_START].sort());
  });

  it("erzeugt bei erneutem Aufruf keine Duplikate (idempotent)", async () => {
    await ensureGewerke();
    await ensureGewerke();
    await ensureGewerke();
    expect(await prisma.gewerk.count()).toBe(GEWERKE_START.length);
  });

  it("ergaenzt nur fehlende Gewerke und laesst vorhandene unveraendert", async () => {
    const vorhandenes = await prisma.gewerk.create({ data: { name: "Catering" } });
    await prisma.gewerk.create({ data: { name: "Sondergewerk" } });

    await ensureGewerke();

    expect(await prisma.gewerk.count()).toBe(GEWERKE_START.length + 1);
    const catering = await prisma.gewerk.findUniqueOrThrow({ where: { name: "Catering" } });
    expect(catering.id).toBe(vorhandenes.id);
  });

  it("beruehrt bestehende Dienstleister und Buchungen nicht", async () => {
    const kunde = await prisma.kunde.create({ data: { name: "Kunde" } });
    const veranstaltung = await prisma.veranstaltung.create({ data: { bezeichnung: "Event", kundeId: kunde.id } });
    const dienstleister = await prisma.dienstleister.create({ data: { firma: "Bleibt" } });
    await prisma.buchung.create({
      data: { leistung: "Buffet", veranstaltungId: veranstaltung.id, dienstleisterId: dienstleister.id },
    });

    await ensureGewerke();

    expect(await prisma.dienstleister.count()).toBe(1);
    expect(await prisma.buchung.count()).toBe(1);
    expect(await prisma.veranstaltung.count()).toBe(1);
  });

  it("liefert die Gewerke alphabetisch sortiert", async () => {
    const namen = (await ladeGewerke()).map((gewerk) => gewerk.name);
    expect(namen).toEqual([...namen].sort((a, b) => a.localeCompare(b)));
  });
});

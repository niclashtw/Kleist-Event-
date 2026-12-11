import { beforeEach, describe, expect, it } from "vitest";
import { prisma } from "@/lib/prisma";
import { findDienstleister } from "@/lib/dienstleister";
import { ensureGewerke } from "@/lib/gewerke";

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

async function gewerkId(name: string) {
  const gewerk = await prisma.gewerk.findUniqueOrThrow({ where: { name } });
  return gewerk.id;
}

describe("findDienstleister (Suche und Gewerk-Filter)", () => {
  beforeEach(async () => {
    await leereDatenbank();
    await ensureGewerke();
  });

  it("findet Dienstleister ueber den Namen (ohne Beachtung der Gross-/Kleinschreibung)", async () => {
    await prisma.dienstleister.create({ data: { firma: "Tafelwerk Catering" } });
    await prisma.dienstleister.create({ data: { firma: "Lichtwerk Technik" } });

    const treffer = await findDienstleister({ suche: "tafel" });
    expect(treffer.map((eintrag) => eintrag.firma)).toEqual(["Tafelwerk Catering"]);
  });

  it("filtert nach einem Gewerk", async () => {
    const catering = await gewerkId("Catering");
    await prisma.dienstleister.create({ data: { firma: "Mit Gewerk", gewerke: { connect: [{ id: catering }] } } });
    await prisma.dienstleister.create({ data: { firma: "Ohne Gewerk" } });

    const treffer = await findDienstleister({ gewerkId: catering });
    expect(treffer.map((eintrag) => eintrag.firma)).toEqual(["Mit Gewerk"]);
  });

  it("kombiniert Suche und Filter (UND)", async () => {
    const catering = await gewerkId("Catering");
    await prisma.dienstleister.create({ data: { firma: "Tafelwerk", gewerke: { connect: [{ id: catering }] } } });
    await prisma.dienstleister.create({ data: { firma: "Tafelbau" } });

    const treffer = await findDienstleister({ suche: "tafel", gewerkId: catering });
    expect(treffer.map((eintrag) => eintrag.firma)).toEqual(["Tafelwerk"]);
  });

  it("liefert ohne Filter alle Dienstleister alphabetisch sortiert", async () => {
    await prisma.dienstleister.create({ data: { firma: "Zeta" } });
    await prisma.dienstleister.create({ data: { firma: "Alpha" } });

    const treffer = await findDienstleister();
    expect(treffer.map((eintrag) => eintrag.firma)).toEqual(["Alpha", "Zeta"]);
  });

  it("liefert bei fehlendem Treffer eine leere Liste", async () => {
    await prisma.dienstleister.create({ data: { firma: "Tafelwerk" } });
    expect(await findDienstleister({ suche: "gibtesnicht" })).toHaveLength(0);
  });
});

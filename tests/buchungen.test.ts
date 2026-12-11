import { beforeEach, describe, expect, it, vi } from "vitest";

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
import { createDienstleister, deleteDienstleister, updateDienstleister } from "@/app/dienstleister/actions";
import { createBuchung, deleteBuchung, updateBuchung } from "@/app/buchungen/actions";
import { deleteVeranstaltung } from "@/app/veranstaltungen/actions";
import { emptyFormState } from "@/lib/forms";

function formData(fields: Record<string, string | string[]>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) {
    if (Array.isArray(value)) value.forEach((eintrag) => data.append(key, eintrag));
    else data.set(key, value);
  }
  return data;
}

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

async function veranstaltungAnlegen(bezeichnung = "Sommerfest") {
  const kunde = await prisma.kunde.create({ data: { name: "Testfirma GmbH", kundentyp: "Firma" } });
  return prisma.veranstaltung.create({ data: { bezeichnung, kundeId: kunde.id } });
}

async function dienstleisterAnlegen(firma = "Tafelwerk Catering") {
  const gewerk = await prisma.gewerk.create({ data: { name: `Catering-${firma}` } });
  return prisma.dienstleister.create({
    data: { firma, gewerke: { connect: [{ id: gewerk.id }] } },
  });
}

describe("Server-Actions fuer Dienstleister", () => {
  beforeEach(leereDatenbank);

  it("legt einen Dienstleister mit Gewerken an und leitet zur Detailseite", async () => {
    const gewerk = await prisma.gewerk.create({ data: { name: "Fotografie" } });
    const data = formData({
      firma: "Studiolicht",
      email: "hallo@beispiel.de",
      zuverlaessigkeit: "4",
      gewerkIds: [gewerk.id],
    });

    await expect(createDienstleister(emptyFormState, data)).rejects.toThrow(/redirect:\/dienstleister\//);
    const angelegt = await prisma.dienstleister.findFirstOrThrow({ include: { gewerke: true } });
    expect(angelegt.firma).toBe("Studiolicht");
    expect(angelegt.zuverlaessigkeit).toBe(4);
    expect(angelegt.gewerke).toHaveLength(1);
  });

  it("gibt bei fehlender Firma Fehler zurueck und speichert nicht", async () => {
    const result = await createDienstleister(emptyFormState, formData({ firma: "" }));
    expect(result.errors.firma).toBeDefined();
    expect(await prisma.dienstleister.count()).toBe(0);
  });

  it("aktualisiert einen Dienstleister", async () => {
    const dienstleister = await dienstleisterAnlegen("Alt");
    await expect(
      updateDienstleister(dienstleister.id, emptyFormState, formData({ firma: "Neu" })),
    ).rejects.toThrow(/redirect:/);
    const gelesen = await prisma.dienstleister.findUnique({ where: { id: dienstleister.id } });
    expect(gelesen?.firma).toBe("Neu");
  });

  it("verhindert das Loeschen eines Dienstleisters mit Anfragen", async () => {
    const veranstaltung = await veranstaltungAnlegen();
    const dienstleister = await dienstleisterAnlegen();
    await prisma.buchung.create({
      data: { leistung: "Buffet", veranstaltungId: veranstaltung.id, dienstleisterId: dienstleister.id },
    });

    await expect(deleteDienstleister(formData({ id: dienstleister.id }))).rejects.toThrow(/fehler=buchungen/);
    expect(await prisma.dienstleister.count()).toBe(1);
  });

  it("loescht einen Dienstleister ohne Anfragen", async () => {
    const dienstleister = await dienstleisterAnlegen();
    await expect(deleteDienstleister(formData({ id: dienstleister.id }))).rejects.toThrow(/redirect:\/dienstleister$/);
    expect(await prisma.dienstleister.count()).toBe(0);
  });
});

describe("Server-Actions fuer Buchungen (F-002)", () => {
  beforeEach(leereDatenbank);

  it("legt eine unverbindliche Anfrage an, Status Angefragt, mit Statushistorie", async () => {
    const veranstaltung = await veranstaltungAnlegen();
    const dienstleister = await dienstleisterAnlegen();
    const data = formData({
      leistung: "Abendbuffet",
      geplant: "8900,00",
      dienstleisterId: dienstleister.id,
      veranstaltungId: veranstaltung.id,
    });

    await expect(createBuchung(emptyFormState, data)).rejects.toThrow(/redirect:\/veranstaltungen\//);
    const buchung = await prisma.buchung.findFirstOrThrow({ include: { statusHistorie: true } });
    expect(buchung.status).toBe("ANGEFRAGT");
    expect(buchung.geplantCent).toBe(890000);
    expect(buchung.statusHistorie).toHaveLength(1);
    expect(buchung.statusHistorie[0].status).toBe("ANGEFRAGT");
  });

  it("setzt den Status beim Anlegen immer auf Angefragt (BR01)", async () => {
    const veranstaltung = await veranstaltungAnlegen();
    const dienstleister = await dienstleisterAnlegen();
    const data = formData({
      leistung: "Buffet",
      dienstleisterId: dienstleister.id,
      veranstaltungId: veranstaltung.id,
      status: "ZUGESAGT",
    });

    await expect(createBuchung(emptyFormState, data)).rejects.toThrow(/redirect:/);
    const buchung = await prisma.buchung.findFirstOrThrow();
    expect(buchung.status).toBe("ANGEFRAGT");
  });

  it("aktualisiert Leistung und geplante Kosten", async () => {
    const veranstaltung = await veranstaltungAnlegen();
    const dienstleister = await dienstleisterAnlegen();
    const buchung = await prisma.buchung.create({
      data: { leistung: "Alt", geplantCent: 100000, veranstaltungId: veranstaltung.id, dienstleisterId: dienstleister.id },
    });

    const data = formData({
      leistung: "Neu",
      geplant: "1500,50",
      dienstleisterId: dienstleister.id,
      veranstaltungId: veranstaltung.id,
      status: "ANGEFRAGT",
    });

    await expect(updateBuchung(buchung.id, emptyFormState, data)).rejects.toThrow(/redirect:/);
    const gelesen = await prisma.buchung.findUniqueOrThrow({ where: { id: buchung.id } });
    expect(gelesen.leistung).toBe("Neu");
    expect(gelesen.geplantCent).toBe(150050);
  });

  it("dokumentiert den Statuswechsel Angefragt -> Zugesagt in der Historie", async () => {
    const veranstaltung = await veranstaltungAnlegen();
    const dienstleister = await dienstleisterAnlegen();
    const buchung = await prisma.buchung.create({
      data: {
        leistung: "Buffet",
        veranstaltungId: veranstaltung.id,
        dienstleisterId: dienstleister.id,
        statusHistorie: { create: { status: "ANGEFRAGT" } },
      },
    });

    const data = formData({
      leistung: "Buffet",
      dienstleisterId: dienstleister.id,
      veranstaltungId: veranstaltung.id,
      status: "ZUGESAGT",
    });

    await expect(updateBuchung(buchung.id, emptyFormState, data)).rejects.toThrow(/redirect:/);
    const gelesen = await prisma.buchung.findUniqueOrThrow({
      where: { id: buchung.id },
      include: { statusHistorie: { orderBy: { zeitpunkt: "asc" } } },
    });
    expect(gelesen.status).toBe("ZUGESAGT");
    expect(gelesen.statusHistorie.map((ereignis) => ereignis.status)).toEqual(["ANGEFRAGT", "ZUGESAGT"]);
  });

  it("lehnt verbindliche Status ab und aendert nichts (BR01)", async () => {
    const veranstaltung = await veranstaltungAnlegen();
    const dienstleister = await dienstleisterAnlegen();
    const buchung = await prisma.buchung.create({
      data: { leistung: "Buffet", veranstaltungId: veranstaltung.id, dienstleisterId: dienstleister.id },
    });

    const data = formData({
      leistung: "Buffet",
      dienstleisterId: dienstleister.id,
      veranstaltungId: veranstaltung.id,
      status: "BESTAETIGT",
    });

    const result = await updateBuchung(buchung.id, emptyFormState, data);
    expect(result.errors.status).toBeDefined();
    const gelesen = await prisma.buchung.findUniqueOrThrow({ where: { id: buchung.id } });
    expect(gelesen.status).toBe("ANGEFRAGT");
  });

  it("verwendet denselben Dienstleister bei zwei Veranstaltungen", async () => {
    const erste = await veranstaltungAnlegen("Erste");
    const zweite = await veranstaltungAnlegen("Zweite");
    const dienstleister = await dienstleisterAnlegen();

    await prisma.buchung.create({
      data: { leistung: "Buffet", veranstaltungId: erste.id, dienstleisterId: dienstleister.id },
    });
    await prisma.buchung.create({
      data: { leistung: "Buffet", veranstaltungId: zweite.id, dienstleisterId: dienstleister.id },
    });

    const gelesen = await prisma.dienstleister.findUniqueOrThrow({
      where: { id: dienstleister.id },
      include: { buchungen: true },
    });
    expect(gelesen.buchungen).toHaveLength(2);
  });

  it("loescht eine Anfrage und leitet zur Veranstaltung", async () => {
    const veranstaltung = await veranstaltungAnlegen();
    const dienstleister = await dienstleisterAnlegen();
    const buchung = await prisma.buchung.create({
      data: { leistung: "Buffet", veranstaltungId: veranstaltung.id, dienstleisterId: dienstleister.id },
    });

    await expect(deleteBuchung(formData({ id: buchung.id }))).rejects.toThrow(/redirect:\/veranstaltungen\//);
    expect(await prisma.buchung.count()).toBe(0);
  });

  it("verhindert das Loeschen einer Veranstaltung mit Anfragen", async () => {
    const veranstaltung = await veranstaltungAnlegen();
    const dienstleister = await dienstleisterAnlegen();
    await prisma.buchung.create({
      data: { leistung: "Buffet", veranstaltungId: veranstaltung.id, dienstleisterId: dienstleister.id },
    });

    await expect(deleteVeranstaltung(formData({ id: veranstaltung.id }))).rejects.toThrow(/fehler=buchungen/);
    expect(await prisma.veranstaltung.count()).toBe(1);
  });
});

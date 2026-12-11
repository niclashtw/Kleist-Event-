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
import { createKunde, deleteKunde, updateKunde } from "@/app/kunden/actions";
import { createVeranstaltung, deleteVeranstaltung } from "@/app/veranstaltungen/actions";
import { emptyFormState } from "@/lib/forms";
import { toDateInput } from "@/lib/format";

function formData(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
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

describe("Server-Actions fuer Kunden", () => {
  beforeEach(leereDatenbank);

  it("legt einen Kunden an und leitet zur Detailseite", async () => {
    const data = formData({ name: "Nordwind GmbH", kundentyp: "Firma", email: "info@beispiel.de" });

    await expect(createKunde(emptyFormState, data)).rejects.toThrow(/redirect:\/kunden\//);
    expect(await prisma.kunde.count()).toBe(1);
  });

  it("gibt bei fehlendem Namen Fehler zurueck und speichert nicht", async () => {
    const data = formData({ name: "", kundentyp: "Firma" });
    const result = await createKunde(emptyFormState, data);

    expect(result.errors.name).toBeDefined();
    expect(await prisma.kunde.count()).toBe(0);
  });

  it("aktualisiert einen Kunden", async () => {
    const kunde = await prisma.kunde.create({ data: { name: "Alt", kundentyp: "Firma" } });
    const data = formData({ name: "Neu", kundentyp: "Firma" });

    await expect(updateKunde(kunde.id, emptyFormState, data)).rejects.toThrow(/redirect:/);
    const gelesen = await prisma.kunde.findUnique({ where: { id: kunde.id } });
    expect(gelesen?.name).toBe("Neu");
  });

  it("verhindert das Loeschen eines Kunden mit Veranstaltungen", async () => {
    const kunde = await prisma.kunde.create({ data: { name: "Bleibt", kundentyp: "Firma" } });
    await prisma.veranstaltung.create({ data: { bezeichnung: "Event", kundeId: kunde.id } });

    await expect(deleteKunde(formData({ id: kunde.id }))).rejects.toThrow(/fehler=veranstaltungen/);
    expect(await prisma.kunde.count()).toBe(1);
  });

  it("loescht einen Kunden ohne Veranstaltungen", async () => {
    const kunde = await prisma.kunde.create({ data: { name: "Weg", kundentyp: "Firma" } });
    await expect(deleteKunde(formData({ id: kunde.id }))).rejects.toThrow(/redirect:\/kunden$/);
    expect(await prisma.kunde.count()).toBe(0);
  });
});

describe("Server-Actions fuer Veranstaltungen", () => {
  beforeEach(leereDatenbank);

  it("legt eine Veranstaltung mit centgenauem Budget an", async () => {
    const kunde = await prisma.kunde.create({ data: { name: "Kunde", kundentyp: "Firma" } });
    const data = formData({
      bezeichnung: "Sommerfest",
      kundeId: kunde.id,
      datum: "2027-06-12",
      budget: "17800,50",
      angebotsstatus: "OFFEN",
      veranstaltungsstatus: "GEPLANT",
      anzahlungsstatus: "OFFEN",
    });

    await expect(createVeranstaltung(emptyFormState, data)).rejects.toThrow(/redirect:\/veranstaltungen\//);
    const veranstaltung = await prisma.veranstaltung.findFirstOrThrow();
    expect(veranstaltung.budgetCent).toBe(1780050);
    expect(toDateInput(veranstaltung.vendorCutoff)).toBe("2027-05-22");
  });

  it("gibt bei fehlender Bezeichnung Fehler zurueck", async () => {
    const kunde = await prisma.kunde.create({ data: { name: "Kunde", kundentyp: "Firma" } });
    const data = formData({ bezeichnung: "", kundeId: kunde.id });

    const result = await createVeranstaltung(emptyFormState, data);
    expect(result.errors.bezeichnung).toBeDefined();
    expect(await prisma.veranstaltung.count()).toBe(0);
  });

  it("loescht eine Veranstaltung", async () => {
    const kunde = await prisma.kunde.create({ data: { name: "Kunde", kundentyp: "Firma" } });
    const veranstaltung = await prisma.veranstaltung.create({
      data: { bezeichnung: "Weg", kundeId: kunde.id },
    });

    await expect(deleteVeranstaltung(formData({ id: veranstaltung.id }))).rejects.toThrow(/redirect:\/veranstaltungen$/);
    expect(await prisma.veranstaltung.count()).toBe(0);
  });
});

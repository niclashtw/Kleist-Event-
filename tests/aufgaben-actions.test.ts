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
import {
  createAufgabe,
  deleteAufgabe,
  erledigeAufgabe,
  oeffneAufgabe,
  updateAufgabe,
} from "@/app/aufgaben/actions";
import { deleteVeranstaltung, updateVeranstaltung } from "@/app/veranstaltungen/actions";
import { emptyFormState } from "@/lib/forms";

function formData(fields: Record<string, string>): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  return data;
}

async function leereDatenbank() {
  await prisma.aufgabe.deleteMany();
  await prisma.anzahlungEreignis.deleteMany();
  await prisma.anzahlung.deleteMany();
  await prisma.risikoakzeptanz.deleteMany();
  await prisma.buchungStatusEreignis.deleteMany();
  await prisma.buchung.deleteMany();
  await prisma.termin.deleteMany();
  await prisma.veranstaltung.deleteMany();
  await prisma.kunde.deleteMany();
  await prisma.dienstleister.deleteMany();
  await prisma.gewerk.deleteMany();
}

async function veranstaltungAnlegen(bezeichnung = "Gala"): Promise<string> {
  const kunde = await prisma.kunde.create({ data: { name: "Testfirma GmbH", kundentyp: "Firma" } });
  const veranstaltung = await prisma.veranstaltung.create({ data: { bezeichnung, kundeId: kunde.id } });
  return veranstaltung.id;
}

describe("Server-Actions fuer Aufgaben", () => {
  beforeEach(leereDatenbank);

  it("erstellt eine Aufgabe und ordnet sie der Veranstaltung zu", async () => {
    const veranstaltungId = await veranstaltungAnlegen();
    await expect(
      createAufgabe(
        emptyFormState,
        formData({
          bezeichnung: "Menü mit Catering abstimmen",
          beschreibung: "Termin mit Tafelwerk",
          faelligkeit: "2027-05-01",
          veranstaltungId,
          zurueck: `/veranstaltungen/${veranstaltungId}`,
        }),
      ),
    ).rejects.toThrow(`redirect:/veranstaltungen/${veranstaltungId}`);

    const aufgabe = await prisma.aufgabe.findFirstOrThrow();
    expect(aufgabe.bezeichnung).toBe("Menü mit Catering abstimmen");
    expect(aufgabe.veranstaltungId).toBe(veranstaltungId);
    expect(aufgabe.erledigt).toBe(false);
    expect(aufgabe.erledigtAm).toBeNull();
    expect(aufgabe.beschreibung).toBe("Termin mit Tafelwerk");
  });

  it("lehnt einen leeren Aufgabentitel ab", async () => {
    const veranstaltungId = await veranstaltungAnlegen();
    const result = await createAufgabe(
      emptyFormState,
      formData({ bezeichnung: "   ", veranstaltungId, zurueck: "/aufgaben" }),
    );
    expect(result.errors.bezeichnung).toBeDefined();
    expect(await prisma.aufgabe.count()).toBe(0);
  });

  it("lehnt eine nicht existierende Veranstaltung ab", async () => {
    const result = await createAufgabe(
      emptyFormState,
      formData({ bezeichnung: "Aufgabe", veranstaltungId: "gibt-es-nicht", zurueck: "/aufgaben" }),
    );
    expect(result.errors.veranstaltungId).toBeDefined();
    expect(await prisma.aufgabe.count()).toBe(0);
  });

  it("lehnt ein ungueltiges Faelligkeitsdatum ab", async () => {
    const veranstaltungId = await veranstaltungAnlegen();
    const result = await createAufgabe(
      emptyFormState,
      formData({ bezeichnung: "Aufgabe", faelligkeit: "2027-02-31", veranstaltungId, zurueck: "/aufgaben" }),
    );
    expect(result.errors.faelligkeit).toBeDefined();
    expect(await prisma.aufgabe.count()).toBe(0);
  });

  it("bearbeitet eine Aufgabe", async () => {
    const veranstaltungId = await veranstaltungAnlegen();
    const aufgabe = await prisma.aufgabe.create({
      data: { bezeichnung: "Alt", veranstaltungId },
    });

    await expect(
      updateAufgabe(
        aufgabe.id,
        emptyFormState,
        formData({
          bezeichnung: "Neu",
          beschreibung: "aktualisiert",
          faelligkeit: "2027-06-01",
          veranstaltungId,
          zurueck: "/aufgaben",
        }),
      ),
    ).rejects.toThrow("redirect:/aufgaben");

    const gelesen = await prisma.aufgabe.findUniqueOrThrow({ where: { id: aufgabe.id } });
    expect(gelesen.bezeichnung).toBe("Neu");
    expect(gelesen.beschreibung).toBe("aktualisiert");
  });

  it("markiert eine Aufgabe als erledigt und speichert den Zeitpunkt", async () => {
    const veranstaltungId = await veranstaltungAnlegen();
    const aufgabe = await prisma.aufgabe.create({ data: { bezeichnung: "A", veranstaltungId } });

    await expect(
      erledigeAufgabe(formData({ id: aufgabe.id, zurueck: `/veranstaltungen/${veranstaltungId}` })),
    ).rejects.toThrow("redirect:");

    const gelesen = await prisma.aufgabe.findUniqueOrThrow({ where: { id: aufgabe.id } });
    expect(gelesen.erledigt).toBe(true);
    expect(gelesen.erledigtAm).not.toBeNull();
  });

  it("ueberschreibt einen bestehenden Erledigungszeitpunkt nicht erneut", async () => {
    const veranstaltungId = await veranstaltungAnlegen();
    const bekannt = new Date("2020-01-01T00:00:00Z");
    const aufgabe = await prisma.aufgabe.create({
      data: { bezeichnung: "A", veranstaltungId, erledigt: true, erledigtAm: bekannt },
    });

    await expect(erledigeAufgabe(formData({ id: aufgabe.id, zurueck: "/aufgaben" }))).rejects.toThrow("redirect:");

    const gelesen = await prisma.aufgabe.findUniqueOrThrow({ where: { id: aufgabe.id } });
    expect(gelesen.erledigtAm?.toISOString()).toBe(bekannt.toISOString());
  });

  it("oeffnet eine erledigte Aufgabe wieder und loescht den Erledigungszeitpunkt", async () => {
    const veranstaltungId = await veranstaltungAnlegen();
    const aufgabe = await prisma.aufgabe.create({
      data: { bezeichnung: "A", veranstaltungId, erledigt: true, erledigtAm: new Date() },
    });

    await expect(oeffneAufgabe(formData({ id: aufgabe.id, zurueck: "/aufgaben" }))).rejects.toThrow("redirect:");

    const gelesen = await prisma.aufgabe.findUniqueOrThrow({ where: { id: aufgabe.id } });
    expect(gelesen.erledigt).toBe(false);
    expect(gelesen.erledigtAm).toBeNull();
  });

  it("loescht eine Aufgabe", async () => {
    const veranstaltungId = await veranstaltungAnlegen();
    const aufgabe = await prisma.aufgabe.create({ data: { bezeichnung: "A", veranstaltungId } });

    await expect(deleteAufgabe(formData({ id: aufgabe.id, zurueck: "/aufgaben" }))).rejects.toThrow("redirect:");
    expect(await prisma.aufgabe.count()).toBe(0);
  });

  it("trennt Aufgaben verschiedener Veranstaltungen", async () => {
    const erste = await veranstaltungAnlegen("Erste");
    const zweite = await veranstaltungAnlegen("Zweite");
    await prisma.aufgabe.create({ data: { bezeichnung: "A1", veranstaltungId: erste } });
    await prisma.aufgabe.create({ data: { bezeichnung: "A2", veranstaltungId: zweite } });

    const aufgabenErste = await prisma.aufgabe.findMany({ where: { veranstaltungId: erste } });
    expect(aufgabenErste).toHaveLength(1);
    expect(aufgabenErste[0].bezeichnung).toBe("A1");
  });
});

describe("Löschschutz und Veranstaltungsstatus (F-006)", () => {
  beforeEach(leereDatenbank);

  it("verhindert das Loeschen einer Veranstaltung mit Aufgaben", async () => {
    const veranstaltungId = await veranstaltungAnlegen();
    await prisma.aufgabe.create({ data: { bezeichnung: "A", veranstaltungId } });

    await expect(deleteVeranstaltung(formData({ id: veranstaltungId }))).rejects.toThrow(
      `redirect:/veranstaltungen/${veranstaltungId}?fehler=aufgaben`,
    );
    expect(await prisma.veranstaltung.count()).toBe(1);
    expect(await prisma.aufgabe.count()).toBe(1);
  });

  it("erlaubt eine Veranstaltungsabsage trotz vorhandener Aufgaben und erhaelt die Aufgaben", async () => {
    const veranstaltungId = await veranstaltungAnlegen();
    await prisma.aufgabe.create({ data: { bezeichnung: "A", veranstaltungId } });
    const kunde = await prisma.kunde.findFirstOrThrow();

    await expect(
      updateVeranstaltung(
        veranstaltungId,
        emptyFormState,
        formData({
          bezeichnung: "Gala",
          kundeId: kunde.id,
          veranstaltungsstatus: "ABGESAGT",
          angebotsstatus: "ANGENOMMEN",
        }),
      ),
    ).rejects.toThrow(`redirect:/veranstaltungen/${veranstaltungId}`);

    const gelesen = await prisma.veranstaltung.findUniqueOrThrow({ where: { id: veranstaltungId } });
    expect(gelesen.veranstaltungsstatus).toBe("ABGESAGT");
    expect(await prisma.aufgabe.count()).toBe(1);
  });

  it("laesst Aufgabenaktionen die bestehenden Geschaeftsregeln unveraendert", async () => {
    const veranstaltungId = await veranstaltungAnlegen();
    await expect(
      createAufgabe(
        emptyFormState,
        formData({ bezeichnung: "Anzahlung pruefen", veranstaltungId, zurueck: "/aufgaben" }),
      ),
    ).rejects.toThrow("redirect:");
    const aufgabe = await prisma.aufgabe.findFirstOrThrow();
    await expect(erledigeAufgabe(formData({ id: aufgabe.id, zurueck: "/aufgaben" }))).rejects.toThrow("redirect:");

    // Keine Buchung, keine Anzahlung, kein Statuswechsel durch das Abhaken einer Aufgabe.
    expect(await prisma.buchung.count()).toBe(0);
    expect(await prisma.anzahlung.count()).toBe(0);
    const veranstaltung = await prisma.veranstaltung.findUniqueOrThrow({ where: { id: veranstaltungId } });
    expect(veranstaltung.veranstaltungsstatus).toBe("GEPLANT");
    expect(veranstaltung.anzahlungsstatus).toBe("OFFEN");
  });
});

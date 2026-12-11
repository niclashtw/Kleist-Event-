import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";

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
import { ladeBudgetuebersicht } from "@/lib/budget";
import {
  confirmNachtrag,
  createNachtrag,
  deleteNachtrag,
  updateNachtrag,
  uploadNachtragDokument,
} from "@/app/vertraege/actions";

let uploadVerzeichnis: string;
const vorherUpload = process.env.UPLOAD_DIR;

beforeAll(() => {
  uploadVerzeichnis = mkdtempSync(path.join(tmpdir(), "kleist-nt-actions-"));
  process.env.UPLOAD_DIR = uploadVerzeichnis;
});
afterAll(() => {
  if (vorherUpload === undefined) delete process.env.UPLOAD_DIR;
  else process.env.UPLOAD_DIR = vorherUpload;
  rmSync(uploadVerzeichnis, { recursive: true, force: true });
});

function formData(fields: Record<string, string>, datei?: File): FormData {
  const data = new FormData();
  for (const [key, value] of Object.entries(fields)) data.set(key, value);
  if (datei) data.set("datei", datei);
  return data;
}

async function leereDatenbank() {
  await prisma.buchung.updateMany({ data: { bestaetigenderVertragId: null } });
  await prisma.vertragDokument.deleteMany();
  await prisma.budgetFreigabe.deleteMany();
  await prisma.nachtrag.deleteMany();
  await prisma.stornoStufe.deleteMany();
  await prisma.vertrag.deleteMany();
  await prisma.risikoakzeptanz.deleteMany();
  await prisma.anzahlungEreignis.deleteMany();
  await prisma.anzahlung.deleteMany();
  await prisma.buchungStatusEreignis.deleteMany();
  await prisma.buchung.deleteMany();
  await prisma.aufgabe.deleteMany();
  await prisma.termin.deleteMany();
  await prisma.veranstaltung.deleteMany();
  await prisma.kunde.deleteMany();
  await prisma.dienstleister.deleteMany();
  await prisma.gewerk.deleteMany();
}

type Options = {
  budgetCent?: number;
  buchungStatus?: string;
  bestaetigtCent?: number | null;
  anzahlungCent?: number;
  vertragStatus?: string;
};

async function setup(opts: Options = {}) {
  const {
    budgetCent = 1_000_000,
    buchungStatus = "BESTAETIGT",
    bestaetigtCent = 500_000,
    anzahlungCent = 0,
    vertragStatus = "UNTERSCHRIEBEN",
  } = opts;

  const kunde = await prisma.kunde.create({ data: { name: "Nachtragsfirma GmbH", kundentyp: "Firma" } });
  const veranstaltung = await prisma.veranstaltung.create({
    data: { bezeichnung: "Nachtragsgala", kundeId: kunde.id, budgetCent },
  });
  const dienstleister = await prisma.dienstleister.create({ data: { firma: "Nachtrag Catering" } });
  const buchung = await prisma.buchung.create({
    data: {
      leistung: "Buffet",
      geplantCent: bestaetigtCent,
      bestaetigtCent,
      bestaetigungsgrundlage: "VERTRAG_UNTERSCHRIEBEN",
      bestaetigtAm: new Date(),
      status: buchungStatus,
      veranstaltungId: veranstaltung.id,
      dienstleisterId: dienstleister.id,
      statusHistorie: { create: { status: buchungStatus } },
    },
  });
  if (anzahlungCent > 0) {
    await prisma.anzahlung.create({
      data: { veranstaltungId: veranstaltung.id, betragCent: anzahlungCent, eingangAm: new Date("2020-05-01") },
    });
  }
  const vertrag = await prisma.vertrag.create({
    data: {
      bezeichnung: "Catering-Vertrag",
      buchungId: buchung.id,
      status: vertragStatus,
      unterzeichnungsdatum: vertragStatus === "UNTERSCHRIEBEN" ? new Date("2026-05-01") : null,
      urspruenglichCent: bestaetigtCent,
    },
  });
  return { veranstaltung, dienstleister, buchung, vertrag };
}

async function nachtragAnlegen(vertragId: string, aenderung: string, bezeichnung = "Zusatzleistung") {
  await expect(
    createNachtrag(emptyFormState, formData({ vertragId, bezeichnung, aenderung, zurueck: "/vertraege" })),
  ).rejects.toThrow(/redirect:/);
  return prisma.nachtrag.findFirstOrThrow({ where: { vertragId }, orderBy: { erstelltAm: "desc" } });
}

const grundlage = { bestaetigungsgrundlage: "SCHRIFTLICHE_BESTAETIGUNG", zurueck: "/vertraege" };

describe("Nachträge anlegen und bestätigen (F-008)", () => {
  beforeEach(leereDatenbank);
  afterEach(leereDatenbank);

  it("legt einen Nachtrag unverbindlich an", async () => {
    const { vertrag } = await setup();
    const nachtrag = await nachtragAnlegen(vertrag.id, "500,00");
    expect(nachtrag.status).toBe("UNVERBINDLICH");
    expect(nachtrag.aenderungCent).toBe(50000);
  });

  it("lehnt eine rein mündliche Bestätigung ab", async () => {
    const { vertrag } = await setup();
    const nachtrag = await nachtragAnlegen(vertrag.id, "500,00");
    const ergebnis = await confirmNachtrag(
      nachtrag.id,
      emptyFormState,
      formData({ bestaetigungsgrundlage: "", zurueck: "/vertraege" }),
    );
    expect(ergebnis.errors.bestaetigungsgrundlage).toBeDefined();
    expect((await prisma.nachtrag.findUniqueOrThrow({ where: { id: nachtrag.id } })).status).toBe("UNVERBINDLICH");
  });

  it("bestätigt einen Nachtrag mit schriftlicher Bestätigung und aktualisiert das Budget", async () => {
    const { veranstaltung, vertrag } = await setup({ anzahlungCent: 300_000 });
    const nachtrag = await nachtragAnlegen(vertrag.id, "500,00");
    await expect(confirmNachtrag(nachtrag.id, emptyFormState, formData(grundlage))).rejects.toThrow(/redirect:/);

    const bestaetigt = await prisma.nachtrag.findUniqueOrThrow({ where: { id: nachtrag.id } });
    expect(bestaetigt.status).toBe("VERBINDLICH");
    expect(bestaetigt.bestaetigungsgrundlage).toBe("SCHRIFTLICHE_BESTAETIGUNG");
    expect(bestaetigt.bestaetigtAm).not.toBeNull();

    const budget = await ladeBudgetuebersicht(veranstaltung.id);
    expect(budget.verbindlichCent).toBe(550000);
  });

  it("bestätigt nur zu einer bereits verbindlichen Buchung", async () => {
    const { vertrag } = await setup({ buchungStatus: "ANGEFRAGT", bestaetigtCent: null });
    const nachtrag = await nachtragAnlegen(vertrag.id, "500,00");
    const ergebnis = await confirmNachtrag(nachtrag.id, emptyFormState, formData(grundlage));
    expect(ergebnis.errors.bestaetigungsgrundlage).toBeDefined();
  });

  it("verlangt einen unterzeichneten Vertrag", async () => {
    const { vertrag } = await setup({ vertragStatus: "ENTWURF" });
    const nachtrag = await nachtragAnlegen(vertrag.id, "500,00");
    const ergebnis = await confirmNachtrag(nachtrag.id, emptyFormState, formData(grundlage));
    expect(ergebnis.errors.bestaetigungsgrundlage).toBeDefined();
  });
});

describe("Finanzielle Wirkung und Idempotenz (BR03)", () => {
  beforeEach(leereDatenbank);
  afterEach(leereDatenbank);

  it("verarbeitet positive, negative und neutrale Nachträge", async () => {
    const { veranstaltung, vertrag } = await setup({ anzahlungCent: 300_000 });
    const plus = await nachtragAnlegen(vertrag.id, "500,00", "Mehr Leistung");
    const minus = await nachtragAnlegen(vertrag.id, "-200,00", "Weniger Leistung");
    const neutral = await nachtragAnlegen(vertrag.id, "", "Nur Beschreibung");

    await expect(confirmNachtrag(plus.id, emptyFormState, formData(grundlage))).rejects.toThrow(/redirect:/);
    await expect(confirmNachtrag(minus.id, emptyFormState, formData(grundlage))).rejects.toThrow(/redirect:/);
    await expect(confirmNachtrag(neutral.id, emptyFormState, formData(grundlage))).rejects.toThrow(/redirect:/);

    const budget = await ladeBudgetuebersicht(veranstaltung.id);
    expect(budget.verbindlichCent).toBe(530000);
  });

  it("ist bei wiederholter Bestätigung idempotent", async () => {
    const { veranstaltung, vertrag } = await setup({ anzahlungCent: 300_000 });
    const nachtrag = await nachtragAnlegen(vertrag.id, "500,00");
    await expect(confirmNachtrag(nachtrag.id, emptyFormState, formData(grundlage))).rejects.toThrow(/redirect:/);
    await expect(confirmNachtrag(nachtrag.id, emptyFormState, formData(grundlage))).rejects.toThrow(/redirect:/);

    const budget = await ladeBudgetuebersicht(veranstaltung.id);
    expect(budget.verbindlichCent).toBe(550000);
    expect(await prisma.budgetFreigabe.count({ where: { nachtragId: nachtrag.id } })).toBe(0);
  });

  it("verhindert negative effektive Buchungskosten", async () => {
    const { vertrag } = await setup({ anzahlungCent: 300_000 });
    const nachtrag = await nachtragAnlegen(vertrag.id, "-6000,00");
    const ergebnis = await confirmNachtrag(nachtrag.id, emptyFormState, formData(grundlage));
    expect(ergebnis.errors.bestaetigungsgrundlage).toBeDefined();
  });

  it("warnen ab 85 Prozent, überschreiten erst über 100 Prozent", async () => {
    const { veranstaltung, vertrag } = await setup({ anzahlungCent: 300_000, budgetCent: 1_000_000 });
    const nachtrag = await nachtragAnlegen(vertrag.id, "3500,00");
    await expect(confirmNachtrag(nachtrag.id, emptyFormState, formData(grundlage))).rejects.toThrow(/redirect:/);
    const budget = await ladeBudgetuebersicht(veranstaltung.id);
    expect(budget.verbindlichCent).toBe(850000);
    expect(budget.warnung).toBe(true);
    expect(budget.freigabeErforderlich).toBe(false);
  });

  it("lehnt eine Überschreitung ohne Freigabe ab und akzeptiert sie mit Freigabe", async () => {
    const { veranstaltung, vertrag } = await setup({ anzahlungCent: 300_000, budgetCent: 1_000_000 });
    const nachtrag = await nachtragAnlegen(vertrag.id, "6000,00");

    const ohne = await confirmNachtrag(nachtrag.id, emptyFormState, formData(grundlage));
    expect(ohne.errors.freigabe).toBeDefined();
    expect((await prisma.nachtrag.findUniqueOrThrow({ where: { id: nachtrag.id } })).status).toBe("UNVERBINDLICH");

    await expect(
      confirmNachtrag(
        nachtrag.id,
        emptyFormState,
        formData({ ...grundlage, freigabe: "on", freigabeBegruendung: "Wichtige Zusatzleistung" }),
      ),
    ).rejects.toThrow(/redirect:/);

    const budget = await ladeBudgetuebersicht(veranstaltung.id);
    expect(budget.verbindlichCent).toBe(1100000);
    const freigabe = await prisma.budgetFreigabe.findFirstOrThrow({ where: { nachtragId: nachtrag.id } });
    expect(freigabe.ueberschreitungCent).toBe(100000);
  });

  it("verlangt bei zusätzlichen Verpflichtungen die Anzahlung (BR01), nicht bei Kostensenkung", async () => {
    const { vertrag } = await setup({ anzahlungCent: 0, budgetCent: 1_000_000 });
    const erhoehung = await nachtragAnlegen(vertrag.id, "500,00");
    const ergebnis = await confirmNachtrag(erhoehung.id, emptyFormState, formData(grundlage));
    expect(ergebnis.errors.bestaetigungsgrundlage).toBeDefined();

    const senkung = await nachtragAnlegen(vertrag.id, "-500,00");
    await expect(confirmNachtrag(senkung.id, emptyFormState, formData(grundlage))).rejects.toThrow(/redirect:/);
  });

  it("hält bezahlte Beträge und neue Verpflichtungen auseinander", async () => {
    const { veranstaltung, vertrag } = await setup({ buchungStatus: "BEZAHLT", bestaetigtCent: 500_000, anzahlungCent: 300_000 });
    const nachtrag = await nachtragAnlegen(vertrag.id, "500,00");
    await expect(confirmNachtrag(nachtrag.id, emptyFormState, formData(grundlage))).rejects.toThrow(/redirect:/);

    const budget = await ladeBudgetuebersicht(veranstaltung.id);
    expect(budget.bezahltCent).toBe(500000);
    expect(budget.verbindlichCent).toBe(550000);
  });
});

describe("Unveränderliche verbindliche Nachträge (F-008)", () => {
  beforeEach(leereDatenbank);
  afterEach(leereDatenbank);

  it("verhindert Bearbeiten und Löschen eines verbindlichen Nachtrags", async () => {
    const { vertrag } = await setup({ anzahlungCent: 300_000 });
    const nachtrag = await nachtragAnlegen(vertrag.id, "500,00");
    await expect(confirmNachtrag(nachtrag.id, emptyFormState, formData(grundlage))).rejects.toThrow(/redirect:/);

    const ergebnis = await updateNachtrag(
      nachtrag.id,
      emptyFormState,
      formData({ vertragId: vertrag.id, bezeichnung: "Geändert", zurueck: "/vertraege" }),
    );
    expect(ergebnis.errors.bezeichnung).toBeDefined();

    await expect(deleteNachtrag(formData({ id: nachtrag.id, zurueck: "/vertraege" }))).rejects.toThrow(/redirect:/);
    expect(await prisma.nachtrag.findUnique({ where: { id: nachtrag.id } })).not.toBeNull();
  });

  it("speichert ein Nachweisdokument am Nachtrag", async () => {
    const { vertrag } = await setup({ anzahlungCent: 300_000 });
    const nachtrag = await nachtragAnlegen(vertrag.id, "500,00");
    const datei = new File([new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d])], "nachtrag.pdf", { type: "application/pdf" });

    await expect(
      uploadNachtragDokument(emptyFormState, formData({ nachtragId: nachtrag.id, zurueck: "/vertraege" }, datei)),
    ).rejects.toThrow(/redirect:/);

    const dokument = await prisma.vertragDokument.findFirstOrThrow({ where: { nachtragId: nachtrag.id } });
    expect(dokument.dateiname).toBe("nachtrag.pdf");
  });
});

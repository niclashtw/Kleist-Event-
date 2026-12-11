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
import {
  addExternerVerweis,
  createStornoStufe,
  createVertrag,
  deleteVertrag,
  deleteVertragDokument,
  updateVertrag,
  uploadVertragDokument,
} from "@/app/vertraege/actions";
import { deleteBuchung } from "@/app/buchungen/actions";

let uploadVerzeichnis: string;
const vorherUpload = process.env.UPLOAD_DIR;

beforeAll(() => {
  uploadVerzeichnis = mkdtempSync(path.join(tmpdir(), "kleist-vt-actions-"));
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

function pdfFile(bytes = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37])): File {
  return new File([bytes], "vertrag.pdf", { type: "application/pdf" });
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

async function setup() {
  const kunde = await prisma.kunde.create({ data: { name: "Vertragsfirma GmbH", kundentyp: "Firma" } });
  const veranstaltung = await prisma.veranstaltung.create({
    data: { bezeichnung: "Vertragsgala", kundeId: kunde.id, budgetCent: 1000000 },
  });
  const dienstleister = await prisma.dienstleister.create({ data: { firma: "Vertrag Catering" } });
  const buchung = await prisma.buchung.create({
    data: {
      leistung: "Buffet",
      geplantCent: 150000,
      veranstaltungId: veranstaltung.id,
      dienstleisterId: dienstleister.id,
      statusHistorie: { create: { status: "ANGEFRAGT" } },
    },
  });
  return { kunde, veranstaltung, dienstleister, buchung };
}

function vertragFelder(buchungId: string, extra: Record<string, string> = {}) {
  return {
    bezeichnung: "Catering-Vertrag",
    referenz: "V-2026-001",
    status: "ENTWURF",
    vertragsdatum: "2026-05-01",
    unterzeichnungsdatum: "",
    urspruenglich: "5000,00",
    beschreibung: "Buffet für 120 Personen",
    stornobedingungen: "Kostenfreie Stornierung bis 30 Tage vorher.",
    buchungId,
    zurueck: "/vertraege",
    ...extra,
  };
}

describe("Vertrags-CRUD (F-008)", () => {
  beforeEach(leereDatenbank);
  afterEach(leereDatenbank);

  it("legt einen Vertrag an und ordnet ihn der Buchung zu", async () => {
    const { buchung } = await setup();
    await expect(createVertrag(emptyFormState, formData(vertragFelder(buchung.id)))).rejects.toThrow(/redirect:/);

    const vertrag = await prisma.vertrag.findFirstOrThrow({ where: { buchungId: buchung.id } });
    expect(vertrag.status).toBe("ENTWURF");
    expect(vertrag.urspruenglichCent).toBe(500000);
  });

  it("lehnt eine unbekannte Buchung ab", async () => {
    const ergebnis = await createVertrag(emptyFormState, formData(vertragFelder("gibtsnicht")));
    expect(ergebnis.errors.buchungId).toBeDefined();
  });

  it("verlangt für Status Unterzeichnet ein Unterzeichnungsdatum", async () => {
    const { buchung } = await setup();
    const ergebnis = await createVertrag(
      emptyFormState,
      formData(vertragFelder(buchung.id, { status: "UNTERSCHRIEBEN", unterzeichnungsdatum: "" })),
    );
    expect(ergebnis.errors.unterzeichnungsdatum).toBeDefined();
  });

  it("schützt unterzeichnete Verträge vor inhaltlicher Bearbeitung", async () => {
    const { buchung } = await setup();
    const vertrag = await prisma.vertrag.create({
      data: { bezeichnung: "Alt", buchungId: buchung.id, status: "UNTERSCHRIEBEN", unterzeichnungsdatum: new Date() },
    });
    const ergebnis = await updateVertrag(
      vertrag.id,
      emptyFormState,
      formData(vertragFelder(buchung.id, { bezeichnung: "Neu" })),
    );
    expect(ergebnis.errors.bezeichnung).toBeDefined();
    expect((await prisma.vertrag.findUniqueOrThrow({ where: { id: vertrag.id } })).bezeichnung).toBe("Alt");
  });
});

describe("Vertragsersetzung", () => {
  beforeEach(leereDatenbank);
  afterEach(leereDatenbank);

  it("ersetzt einen Vertrag derselben Buchung und erhält die Historie", async () => {
    const { buchung } = await setup();
    const alt = await prisma.vertrag.create({ data: { bezeichnung: "Alt", buchungId: buchung.id } });

    await expect(
      createVertrag(emptyFormState, formData(vertragFelder(buchung.id, { bezeichnung: "Neu", ersetztVertragId: alt.id }))),
    ).rejects.toThrow(/redirect:/);

    const altNeu = await prisma.vertrag.findUniqueOrThrow({ where: { id: alt.id } });
    expect(altNeu.status).toBe("ERSETZT");
    expect(altNeu.ersetztDurchId).not.toBeNull();
  });

  it("ersetzt keinen Vertrag einer anderen Buchung", async () => {
    const { buchung } = await setup();
    const andereBuchung = await prisma.buchung.create({
      data: { leistung: "Technik", veranstaltungId: buchung.veranstaltungId, dienstleisterId: buchung.dienstleisterId },
    });
    const fremd = await prisma.vertrag.create({ data: { bezeichnung: "Fremd", buchungId: andereBuchung.id } });

    await expect(
      createVertrag(emptyFormState, formData(vertragFelder(buchung.id, { ersetztVertragId: fremd.id }))),
    ).rejects.toThrow(/redirect:/);

    expect((await prisma.vertrag.findUniqueOrThrow({ where: { id: fremd.id } })).status).toBe("ENTWURF");
  });
});

describe("Löschschutz (F-008)", () => {
  beforeEach(leereDatenbank);
  afterEach(leereDatenbank);

  it("löscht einen Entwurf samt zugehöriger Dokumente", async () => {
    const { buchung } = await setup();
    const vertrag = await prisma.vertrag.create({ data: { bezeichnung: "Entwurf", buchungId: buchung.id } });
    await prisma.vertragDokument.create({
      data: { vertragId: vertrag.id, dateiname: "entwurf.pdf", mimeTyp: "application/pdf", groesseBytes: 10 },
    });

    await expect(deleteVertrag(formData({ id: vertrag.id, zurueck: "/vertraege" }))).rejects.toThrow(/redirect:/);
    expect(await prisma.vertrag.findUnique({ where: { id: vertrag.id } })).toBeNull();
    expect(await prisma.vertragDokument.count({ where: { vertragId: vertrag.id } })).toBe(0);
  });

  it("schützt unterzeichnete Verträge vor Löschung", async () => {
    const { buchung } = await setup();
    const vertrag = await prisma.vertrag.create({
      data: { bezeichnung: "Signiert", buchungId: buchung.id, status: "UNTERSCHRIEBEN", unterzeichnungsdatum: new Date() },
    });
    await expect(deleteVertrag(formData({ id: vertrag.id, zurueck: "/vertraege" }))).rejects.toThrow(/redirect:/);
    expect(await prisma.vertrag.findUnique({ where: { id: vertrag.id } })).not.toBeNull();
  });

  it("schützt Buchungen mit Verträgen vor Löschung", async () => {
    const { buchung } = await setup();
    await prisma.vertrag.create({ data: { bezeichnung: "Vertrag", buchungId: buchung.id } });
    await expect(deleteBuchung(formData({ id: buchung.id }))).rejects.toThrow(/fehler=vertraege/);
    expect(await prisma.buchung.findUnique({ where: { id: buchung.id } })).not.toBeNull();
  });
});

describe("Dokumente (F-008)", () => {
  beforeEach(leereDatenbank);
  afterEach(leereDatenbank);

  it("lädt ein gültiges PDF hoch und behandelt manipulierte Dateinamen sicher", async () => {
    const { buchung } = await setup();
    const vertrag = await prisma.vertrag.create({ data: { bezeichnung: "Vertrag", buchungId: buchung.id } });

    await expect(
      uploadVertragDokument(
        emptyFormState,
        formData({ vertragId: vertrag.id, zurueck: "/vertraege" }, new File([pdfFile()], "../../etc/passwd.pdf", { type: "application/pdf" })),
      ),
    ).rejects.toThrow(/redirect:/);

    const dokument = await prisma.vertragDokument.findFirstOrThrow({ where: { vertragId: vertrag.id } });
    expect(dokument.dateiname).toBe("passwd.pdf");
    expect(dokument.speicherPfad).toMatch(/^[0-9a-f-]{36}\.pdf$/);
  });

  it("lehnt einen falschen Dateityp ab", async () => {
    const { buchung } = await setup();
    const vertrag = await prisma.vertrag.create({ data: { bezeichnung: "Vertrag", buchungId: buchung.id } });
    const ergebnis = await uploadVertragDokument(
      emptyFormState,
      formData({ vertragId: vertrag.id, zurueck: "/vertraege" }, new File([new Uint8Array([0x4d, 0x5a])], "virus.exe", { type: "application/x-msdownload" })),
    );
    expect(ergebnis.errors.datei).toBeDefined();
    expect(await prisma.vertragDokument.count()).toBe(0);
  });

  it("schützt Dokumente unterzeichneter Verträge vor Löschung", async () => {
    const { buchung } = await setup();
    const vertrag = await prisma.vertrag.create({
      data: { bezeichnung: "Signiert", buchungId: buchung.id, status: "UNTERSCHRIEBEN", unterzeichnungsdatum: new Date() },
    });
    const dokument = await prisma.vertragDokument.create({
      data: { vertragId: vertrag.id, dateiname: "signiert.pdf", mimeTyp: "application/pdf", groesseBytes: 10 },
    });
    await expect(deleteVertragDokument(formData({ id: dokument.id, zurueck: "/vertraege" }))).rejects.toThrow(/redirect:/);
    expect(await prisma.vertragDokument.findUnique({ where: { id: dokument.id } })).not.toBeNull();
  });

  it("erlaubt nur http-/https-Verweise", async () => {
    const { buchung } = await setup();
    const vertrag = await prisma.vertrag.create({ data: { bezeichnung: "Vertrag", buchungId: buchung.id } });
    const ungueltig = await addExternerVerweis(
      emptyFormState,
      formData({ vertragId: vertrag.id, externerVerweis: "javascript:alert(1)", zurueck: "/vertraege" }),
    );
    expect(ungueltig.errors.externerVerweis).toBeDefined();

    await expect(
      addExternerVerweis(
        emptyFormState,
        formData({ vertragId: vertrag.id, externerVerweis: "https://example.com/vertrag.pdf", zurueck: "/vertraege" }),
      ),
    ).rejects.toThrow(/redirect:/);
  });
});

describe("Stornostufen (F-008)", () => {
  beforeEach(leereDatenbank);
  afterEach(leereDatenbank);

  it("erfasst mehrere Stornostufen und behält die Reihenfolge", async () => {
    const { buchung } = await setup();
    const vertrag = await prisma.vertrag.create({ data: { bezeichnung: "Vertrag", buchungId: buchung.id } });
    const basis = { vertragId: vertrag.id, zurueck: "/vertraege" };

    await expect(
      createStornoStufe(emptyFormState, formData({ ...basis, bezeichnung: "bis 30 Tage", fristTage: "30", gebuehrProzent: "0" })),
    ).rejects.toThrow(/redirect:/);
    await expect(
      createStornoStufe(emptyFormState, formData({ ...basis, bezeichnung: "ab 14 Tage", fristTage: "14", gebuehrProzent: "50" })),
    ).rejects.toThrow(/redirect:/);

    const stufen = await prisma.stornoStufe.findMany({ where: { vertragId: vertrag.id }, orderBy: { reihenfolge: "asc" } });
    expect(stufen).toHaveLength(2);
    expect(stufen.map((s) => s.reihenfolge)).toEqual([0, 1]);
  });

  it("lehnt einen ungültigen Prozentwert ab", async () => {
    const { buchung } = await setup();
    const vertrag = await prisma.vertrag.create({ data: { bezeichnung: "Vertrag", buchungId: buchung.id } });
    const ergebnis = await createStornoStufe(
      emptyFormState,
      formData({ vertragId: vertrag.id, gebuehrProzent: "150", zurueck: "/vertraege" }),
    );
    expect(ergebnis.errors.gebuehrProzent).toBeDefined();
  });
});

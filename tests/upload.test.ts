import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  absoluterDokumentpfad,
  hatPdfSignatur,
  lesePdf,
  loeschePdf,
  pruefePdf,
  sichererAnzeigename,
  speicherePdf,
} from "@/lib/upload";

const PDF = new Uint8Array([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37, 0x0a, 0x00, 0x01]);
const KEIN_PDF = new Uint8Array([0x4d, 0x5a, 0x90, 0x00]); // "MZ" (ausführbare Datei)

let verzeichnis: string;
const vorher = process.env.UPLOAD_DIR;

beforeAll(() => {
  verzeichnis = mkdtempSync(path.join(tmpdir(), "kleist-upload-"));
  process.env.UPLOAD_DIR = verzeichnis;
});

afterAll(() => {
  if (vorher === undefined) delete process.env.UPLOAD_DIR;
  else process.env.UPLOAD_DIR = vorher;
  rmSync(verzeichnis, { recursive: true, force: true });
});

describe("PDF-Prüfung", () => {
  it("akzeptiert ein gültiges PDF innerhalb des Limits", () => {
    const ergebnis = pruefePdf({ name: "vertrag.pdf", type: "application/pdf", size: PDF.length, bytes: PDF });
    expect(ergebnis.ok).toBe(true);
    if (ergebnis.ok) expect(ergebnis.sha256).toMatch(/^[0-9a-f]{64}$/);
  });

  it("lehnt einen falschen Dateityp ab", () => {
    const ergebnis = pruefePdf({ name: "virus.exe", type: "application/x-msdownload", size: KEIN_PDF.length, bytes: KEIN_PDF });
    expect(ergebnis.ok).toBe(false);
  });

  it("lehnt eine Datei ohne PDF-Signatur ab", () => {
    const ergebnis = pruefePdf({ name: "foto.pdf", type: "application/pdf", size: KEIN_PDF.length, bytes: KEIN_PDF });
    expect(ergebnis.ok).toBe(false);
  });

  it("lehnt eine zu große Datei ab", () => {
    const ergebnis = pruefePdf({ name: "gross.pdf", type: "application/pdf", size: 11 * 1024 * 1024, bytes: PDF });
    expect(ergebnis.ok).toBe(false);
  });

  it("akzeptiert genau 10 MB, lehnt 10 MB + 1 Byte ab", () => {
    const max = 10 * 1024 * 1024;
    expect(pruefePdf({ name: "grenze.pdf", type: "application/pdf", size: max, bytes: PDF }).ok).toBe(true);
    expect(pruefePdf({ name: "grenze.pdf", type: "application/pdf", size: max + 1, bytes: PDF }).ok).toBe(false);
  });

  it("erkennt die PDF-Signatur", () => {
    expect(hatPdfSignatur(PDF)).toBe(true);
    expect(hatPdfSignatur(KEIN_PDF)).toBe(false);
  });
});

describe("Sicherer Anzeigename und Pfade", () => {
  it("entfernt Pfadanteile aus dem Anzeigenamen", () => {
    expect(sichererAnzeigename("../../etc/passwd")).toBe("passwd");
    expect(sichererAnzeigename("C:\\temp\\vertrag.pdf")).toBe("vertrag.pdf");
    expect(sichererAnzeigename("")).toBe("dokument.pdf");
  });

  it("verhindert Pfadmanipulation außerhalb des Upload-Verzeichnisses", () => {
    expect(absoluterDokumentpfad("../geheim.pdf")).toBeNull();
    expect(absoluterDokumentpfad("unter/datei.pdf")).not.toBeNull();
  });
});

describe("Speichern und Lesen", () => {
  it("schreibt eine Datei mit generiertem Namen und liest sie wieder", async () => {
    const name = await speicherePdf(PDF);
    expect(name).toMatch(/^[0-9a-f-]{36}\.pdf$/);
    const gelesen = await lesePdf(name);
    expect(gelesen?.length).toBe(PDF.length);
  });

  it("löscht eine Datei und ignoriert fehlende Dateien", async () => {
    const name = await speicherePdf(PDF);
    await loeschePdf(name);
    expect(await lesePdf(name)).toBeNull();
    await expect(loeschePdf(name)).resolves.toBeUndefined();
  });
});

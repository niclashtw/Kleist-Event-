import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import path from "node:path";

/**
 * Dateiablage fuer Vertrags- und Nachtragsdokumente (F-008).
 *
 * Speicherort: lokales Dateisystem, ausserhalb des oeffentlichen Verzeichnisses und
 * ausserhalb von Git (Standard: ./storage/vertragsdokumente, per UPLOAD_DIR aenderbar).
 * Die Anwendung besitzt keine Authentifizierung und ist ein lokaler Prototyp fuer fiktive
 * Daten; es duerfen keine echten Vertragsunterlagen abgelegt werden.
 *
 * Dateisystem und Datenbank besitzen keine gemeinsame Transaktion. Deshalb wird zuerst die
 * Datei geschrieben und erst danach der Datenbanksatz angelegt; schlaegt der Datenbankzugriff
 * fehl, wird die Datei wieder entfernt (keine verwaisten Dateien).
 */

export const MAX_PDF_BYTES = 10 * 1024 * 1024; // 10 MB
export const PDF_MIME = "application/pdf";

export function uploadVerzeichnis(): string {
  const basis = process.env.UPLOAD_DIR?.trim() || path.join("storage", "vertragsdokumente");
  return path.isAbsolute(basis) ? basis : path.join(process.cwd(), basis);
}

/** Prueft die PDF-Signatur ("%PDF-") am Dateianfang. */
export function hatPdfSignatur(bytes: Uint8Array): boolean {
  if (bytes.length < 5) return false;
  return bytes[0] === 0x25 && bytes[1] === 0x50 && bytes[2] === 0x44 && bytes[3] === 0x46 && bytes[4] === 0x2d;
}

export type PdfPruefung =
  | { ok: true; bytes: Uint8Array; sha256: string }
  | { ok: false; fehler: string };

/**
 * Serverseitige Pruefung eines Uploads: Typ (MIME), Groesse und PDF-Signatur. Eine
 * Signaturpruefung ist bewusst keine vollstaendige inhaltliche Sicherheitspruefung.
 */
export function pruefePdf(datei: { name: string; type: string; size: number; bytes: Uint8Array }): PdfPruefung {
  if (datei.size <= 0) return { ok: false, fehler: "Die Datei ist leer." };
  if (datei.size > MAX_PDF_BYTES) {
    return { ok: false, fehler: `Die Datei ist zu groß (maximal ${MAX_PDF_BYTES / (1024 * 1024)} MB).` };
  }
  if (datei.type && datei.type !== PDF_MIME) {
    return { ok: false, fehler: "Es sind nur PDF-Dateien erlaubt." };
  }
  if (!hatPdfSignatur(datei.bytes)) {
    return { ok: false, fehler: "Die Datei ist kein gültiges PDF." };
  }
  const sha256 = createHash("sha256").update(datei.bytes).digest("hex");
  return { ok: true, bytes: datei.bytes, sha256 };
}

/** Sicherer Anzeigename: nur der Basisname, ohne Steuerzeichen, begrenzte Laenge. */
export function sichererAnzeigename(name: string | null | undefined): string {
  const basis = String(name ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, "")
    .split(/[\\/]/)
    .pop()
    ?.trim();
  return (basis && basis.slice(0, 200)) || "dokument.pdf";
}

/** Loest einen gespeicherten relativen Pfad sicher innerhalb des Upload-Verzeichnisses auf. */
export function absoluterDokumentpfad(relativerPfad: string): string | null {
  const basis = uploadVerzeichnis();
  const ziel = path.resolve(basis, relativerPfad);
  const wurzel = path.resolve(basis);
  if (ziel !== wurzel && !ziel.startsWith(wurzel + path.sep)) return null;
  return ziel;
}

/**
 * Schreibt die Datei unter einem generierten internen Namen (keine Nutzereingabe im Pfad).
 * Die Datei wird zunaechst in eine temporaere Datei geschrieben und anschliessend umbenannt.
 */
export async function speicherePdf(bytes: Uint8Array): Promise<string> {
  const verzeichnis = uploadVerzeichnis();
  await mkdir(verzeichnis, { recursive: true });
  const dateiname = `${randomUUID()}.pdf`;
  const endpfad = path.join(verzeichnis, dateiname);
  const tempPfad = path.join(verzeichnis, `${dateiname}.tmp`);
  try {
    await writeFile(tempPfad, bytes, { flag: "wx" });
    await rename(tempPfad, endpfad);
  } catch (error) {
    await rm(tempPfad, { force: true }).catch(() => {});
    await rm(endpfad, { force: true }).catch(() => {});
    throw error;
  }
  return dateiname;
}

/** Entfernt eine gespeicherte Datei; fehlende Dateien werden ignoriert (idempotent). */
export async function loeschePdf(relativerPfad: string | null | undefined): Promise<void> {
  if (!relativerPfad) return;
  const ziel = absoluterDokumentpfad(relativerPfad);
  if (!ziel) return;
  await rm(ziel, { force: true }).catch(() => {});
}

/** Liest eine gespeicherte Datei; null, wenn sie fehlt oder der Pfad ungueltig ist. */
export async function lesePdf(relativerPfad: string): Promise<Buffer | null> {
  const ziel = absoluterDokumentpfad(relativerPfad);
  if (!ziel) return null;
  try {
    const info = await stat(ziel);
    if (!info.isFile()) return null;
    return await readFile(ziel);
  } catch {
    return null;
  }
}

import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { lesePdf } from "@/lib/upload";

/**
 * Kontrollierte Bereitstellung von Vertrags- und Nachtragsdokumenten (F-008).
 * Es wird ausschliesslich ein gespeichertes PDF inline ausgeliefert; externe Verweise werden
 * lediglich weitergeleitet (kein serverseitiger Abruf). Kein Verzeichnis-Listing, keine Pfade
 * aus der Anfrage. Die Anwendung ist ein lokaler Prototyp ohne Authentifizierung.
 */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const dokument = await prisma.vertragDokument.findUnique({
    where: { id },
    select: { dateiname: true, speicherPfad: true, externerVerweis: true },
  });

  if (!dokument) return new NextResponse("Dokument nicht gefunden", { status: 404 });

  if (dokument.externerVerweis) {
    return NextResponse.redirect(dokument.externerVerweis);
  }

  if (!dokument.speicherPfad) return new NextResponse("Dokument nicht gefunden", { status: 404 });

  const bytes = await lesePdf(dokument.speicherPfad);
  if (!bytes) return new NextResponse("Datei nicht gefunden", { status: 404 });

  const anzeige = dokument.dateiname.replace(/[^\w.\- ]+/g, "_").slice(0, 120) || "dokument.pdf";
  return new NextResponse(new Uint8Array(bytes), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="${anzeige}"; filename*=UTF-8''${encodeURIComponent(dokument.dateiname)}`,
      "X-Content-Type-Options": "nosniff",
      "Cache-Control": "private, no-store",
    },
  });
}

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { read, type FormState } from "@/lib/forms";
import { parseDateInput } from "@/lib/format";
import { parseEuroToCents } from "@/lib/money";
import {
  hasErrors,
  validateNachtrag,
  validateStornoStufe,
  validateVertrag,
} from "@/lib/validation";
import { istNachtragsgrundlageErlaubt } from "@/lib/options";
import { istVertragGeschuetzt } from "@/lib/vertraege";
import { istGueltigesBudget, ladeBudgetuebersicht } from "@/lib/budget";
import { VERBINDLICHE_KOSTEN_STATUS } from "@/lib/budget";
import { ladeAnzahlungsuebersicht } from "@/lib/anzahlung";
import { wuerdeKostenNegativ } from "@/lib/nachtraege";
import {
  MAX_PDF_BYTES,
  lesePdf,
  loeschePdf,
  pruefePdf,
  sichererAnzeigename,
  speicherePdf,
} from "@/lib/upload";

const STANDARD_ZURUECK = "/vertraege";

/** Erlaubt nur interne Ruecksprungpfade, damit kein manipuliertes Feld einen externen Redirect ausloest. */
function sichereZurueck(value: string): string {
  const ziel = value.trim();
  if (ziel.startsWith("/") && !ziel.startsWith("//")) return ziel;
  return STANDARD_ZURUECK;
}

function betragCent(wert: string): number | null {
  const cents = parseEuroToCents(wert);
  return cents === null || Number.isNaN(cents) ? null : cents;
}

async function veranstaltungIdZuBuchung(buchungId: string): Promise<string | null> {
  const buchung = await prisma.buchung.findUnique({
    where: { id: buchungId },
    select: { veranstaltungId: true },
  });
  return buchung?.veranstaltungId ?? null;
}

function revalidateVertrag(vertragId: string, veranstaltungId?: string | null) {
  revalidatePath("/vertraege");
  revalidatePath(`/vertraege/${vertragId}`);
  revalidatePath("/veranstaltungen");
  revalidatePath("/");
  if (veranstaltungId) revalidatePath(`/veranstaltungen/${veranstaltungId}`);
}

function readVertrag(formData: FormData) {
  return {
    bezeichnung: read(formData, "bezeichnung"),
    referenz: read(formData, "referenz"),
    status: read(formData, "status") || "ENTWURF",
    vertragsdatum: read(formData, "vertragsdatum"),
    unterzeichnungsdatum: read(formData, "unterzeichnungsdatum"),
    urspruenglich: read(formData, "urspruenglich"),
    beschreibung: read(formData, "beschreibung"),
    stornobedingungen: read(formData, "stornobedingungen"),
    buchungId: read(formData, "buchungId"),
  };
}

export async function createVertrag(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = readVertrag(formData);
  const zurueck = sichereZurueck(read(formData, "zurueck"));
  const ersetztVertragId = read(formData, "ersetztVertragId");
  const errors = validateVertrag(values);

  if (!hasErrors(errors)) {
    const buchung = await prisma.buchung.findUnique({
      where: { id: values.buchungId },
      select: { id: true, veranstaltungId: true },
    });
    if (!buchung) errors.buchungId = "Die gewählte Dienstleisterbuchung existiert nicht mehr.";
  }

  if (hasErrors(errors)) return { errors, values };

  const neuerVertrag = await prisma.$transaction(async (tx) => {
    const vertrag = await tx.vertrag.create({
      data: {
        bezeichnung: values.bezeichnung,
        referenz: values.referenz || null,
        status: values.status,
        vertragsdatum: parseDateInput(values.vertragsdatum),
        unterzeichnungsdatum: parseDateInput(values.unterzeichnungsdatum),
        urspruenglichCent: betragCent(values.urspruenglich),
        beschreibung: values.beschreibung || null,
        stornobedingungen: values.stornobedingungen || null,
        buchungId: values.buchungId,
      },
    });

    if (ersetztVertragId) {
      const alt = await tx.vertrag.findUnique({
        where: { id: ersetztVertragId },
        select: { id: true, buchungId: true, status: true, ersetztDurchId: true },
      });
      // Ersetzungen nur innerhalb derselben Buchung, ohne Zyklen und ohne bereits ersetzte Vertraege.
      if (
        alt &&
        alt.buchungId === values.buchungId &&
        alt.id !== vertrag.id &&
        !alt.ersetztDurchId &&
        alt.status !== "ERSETZT"
      ) {
        await tx.vertrag.update({
          where: { id: alt.id },
          data: { ersetztDurchId: vertrag.id, status: "ERSETZT" },
        });
      }
    }

    return vertrag;
  });

  const veranstaltungId = await veranstaltungIdZuBuchung(neuerVertrag.buchungId);
  revalidateVertrag(neuerVertrag.id, veranstaltungId);
  redirect(zurueck === STANDARD_ZURUECK ? `/vertraege/${neuerVertrag.id}` : zurueck);
}

export async function updateVertrag(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const values = readVertrag(formData);
  const zurueck = sichereZurueck(read(formData, "zurueck"));
  const errors = validateVertrag(values);

  const bestehend = await prisma.vertrag.findUnique({
    where: { id },
    select: { id: true, status: true, buchungId: true },
  });
  if (!bestehend) {
    errors.bezeichnung = "Dieser Vertrag existiert nicht mehr.";
    return { errors, values };
  }

  // Unterzeichnete oder ersetzte Vertraege sind inhaltlich unveraenderlich.
  if (istVertragGeschuetzt(bestehend.status)) {
    errors.bezeichnung =
      "Ein unterzeichneter oder ersetzter Vertrag kann nicht bearbeitet werden. Bitte einen Nachtrag oder einen Ersatzvertrag anlegen.";
    return { errors, values };
  }

  if (hasErrors(errors)) return { errors, values };

  await prisma.vertrag.update({
    where: { id },
    data: {
      bezeichnung: values.bezeichnung,
      referenz: values.referenz || null,
      status: values.status,
      vertragsdatum: parseDateInput(values.vertragsdatum),
      unterzeichnungsdatum: parseDateInput(values.unterzeichnungsdatum),
      urspruenglichCent: betragCent(values.urspruenglich),
      beschreibung: values.beschreibung || null,
      stornobedingungen: values.stornobedingungen || null,
    },
  });

  const veranstaltungId = await veranstaltungIdZuBuchung(bestehend.buchungId);
  revalidateVertrag(id, veranstaltungId);
  redirect(zurueck === STANDARD_ZURUECK ? `/vertraege/${id}` : zurueck);
}

/**
 * Loescht ausschliesslich unverbindliche Entwuerfe (Status ENTWURF) nach ausdruecklicher
 * Bestaetigung – einschliesslich ihrer unverbindlichen Nachträge, Stornostufen und Dokumente.
 * Unterzeichnete, ersetzte oder referenzierte Vertraege sind geschuetzt.
 */
export async function deleteVertrag(formData: FormData): Promise<void> {
  const id = read(formData, "id");
  const zurueck = sichereZurueck(read(formData, "zurueck"));

  const vertrag = await prisma.vertrag.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      buchungId: true,
      ersetztDurchId: true,
      bestaetigtBuchungen: { select: { id: true } },
      nachtraege: { select: { id: true, status: true, dokumente: { select: { speicherPfad: true } } } },
      dokumente: { select: { speicherPfad: true } },
      stornoStufen: { select: { id: true } },
    },
  });
  if (!vertrag) redirect(zurueck);

  const geschuetzt =
    istVertragGeschuetzt(vertrag.status) ||
    vertrag.ersetztDurchId !== null ||
    vertrag.bestaetigtBuchungen.length > 0 ||
    vertrag.nachtraege.some((nachtrag) => nachtrag.status === "VERBINDLICH");

  if (geschuetzt) {
    redirect(zurueck);
  }

  const dateien = [
    ...vertrag.dokumente.map((d) => d.speicherPfad),
    ...vertrag.nachtraege.flatMap((n) => n.dokumente.map((d) => d.speicherPfad)),
  ].filter((pfad): pfad is string => Boolean(pfad));

  await prisma.$transaction(async (tx) => {
    const nachtragIds = vertrag.nachtraege.map((n) => n.id);
    if (nachtragIds.length > 0) {
      await tx.vertragDokument.deleteMany({ where: { nachtragId: { in: nachtragIds } } });
      await tx.nachtrag.deleteMany({ where: { id: { in: nachtragIds } } });
    }
    await tx.vertragDokument.deleteMany({ where: { vertragId: id } });
    await tx.stornoStufe.deleteMany({ where: { vertragId: id } });
    await tx.vertrag.delete({ where: { id } });
  });

  // Dateien erst nach erfolgreicher Datenbanktransaktion entfernen (keine verwaisten Verweise).
  await Promise.all(dateien.map((pfad) => loeschePdf(pfad)));

  const veranstaltungId = await veranstaltungIdZuBuchung(vertrag.buchungId);
  revalidateVertrag(id, veranstaltungId);
  redirect(zurueck);
}

export async function createStornoStufe(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = {
    vertragId: read(formData, "vertragId"),
    bezeichnung: read(formData, "bezeichnung"),
    fristTage: read(formData, "fristTage"),
    gebuehrProzent: read(formData, "gebuehrProzent"),
    gebuehr: read(formData, "gebuehr"),
    bezugsgroesse: read(formData, "bezugsgroesse"),
    beschreibung: read(formData, "beschreibung"),
  };
  const zurueck = sichereZurueck(read(formData, "zurueck"));
  const errors = validateStornoStufe(values);
  let vertragBuchungId: string | null = null;

  if (!hasErrors(errors)) {
    const vertrag = await prisma.vertrag.findUnique({
      where: { id: values.vertragId },
      select: { id: true, buchungId: true, status: true },
    });
    if (!vertrag) errors.vertragId = "Der Vertrag existiert nicht mehr.";
    else if (istVertragGeschuetzt(vertrag.status)) {
      errors.vertragId = "Stornobedingungen eines unterzeichneten Vertrags ändern Sie über einen Nachtrag.";
    } else vertragBuchungId = vertrag.buchungId;
  }

  if (hasErrors(errors)) return { errors, values };

  const anzahl = await prisma.stornoStufe.count({ where: { vertragId: values.vertragId } });
  await prisma.stornoStufe.create({
    data: {
      vertragId: values.vertragId,
      bezeichnung: values.bezeichnung || null,
      fristTage: values.fristTage.trim() ? Number(values.fristTage) : null,
      gebuehrProzent: values.gebuehrProzent.trim() ? Number(values.gebuehrProzent) : null,
      gebuehrCent: betragCent(values.gebuehr),
      bezugsgroesse: values.bezugsgroesse || null,
      beschreibung: values.beschreibung || null,
      reihenfolge: anzahl,
    },
  });

  const veranstaltungId = vertragBuchungId ? await veranstaltungIdZuBuchung(vertragBuchungId) : null;
  revalidateVertrag(values.vertragId, veranstaltungId);
  redirect(zurueck);
}

export async function deleteStornoStufe(formData: FormData): Promise<void> {
  const id = read(formData, "id");
  const zurueck = sichereZurueck(read(formData, "zurueck"));
  const stufe = await prisma.stornoStufe.findUnique({
    where: { id },
    select: { id: true, vertragId: true, vertrag: { select: { status: true, buchungId: true } } },
  });
  if (!stufe) redirect(zurueck);
  if (istVertragGeschuetzt(stufe.vertrag.status)) redirect(zurueck);

  await prisma.stornoStufe.delete({ where: { id } });
  const veranstaltungId = await veranstaltungIdZuBuchung(stufe.vertrag.buchungId);
  revalidateVertrag(stufe.vertragId, veranstaltungId);
  redirect(zurueck);
}

// --- Dokumente ---

async function pruefeUndSpeichere(formData: FormData): Promise<
  | { ok: true; dokument: { dateiname: string; mimeTyp: string; groesseBytes: number; speicherPfad: string; sha256: string } }
  | { ok: false; fehler: string }
> {
  const wert = formData.get("datei");
  if (!(wert instanceof File) || wert.size === 0) {
    return { ok: false, fehler: "Bitte eine PDF-Datei auswählen." };
  }
  if (wert.size > MAX_PDF_BYTES) {
    return { ok: false, fehler: `Die Datei ist zu groß (maximal ${MAX_PDF_BYTES / (1024 * 1024)} MB).` };
  }
  const bytes = new Uint8Array(await wert.arrayBuffer());
  const pruefung = pruefePdf({ name: wert.name, type: wert.type, size: wert.size, bytes });
  if (!pruefung.ok) return { ok: false, fehler: pruefung.fehler };
  try {
    const speicherPfad = await speicherePdf(pruefung.bytes);
    return {
      ok: true,
      dokument: {
        dateiname: sichererAnzeigename(wert.name),
        mimeTyp: "application/pdf",
        groesseBytes: wert.size,
        speicherPfad,
        sha256: pruefung.sha256,
      },
    };
  } catch {
    return { ok: false, fehler: "Die Datei konnte nicht gespeichert werden. Bitte erneut versuchen." };
  }
}

export async function uploadVertragDokument(_prev: FormState, formData: FormData): Promise<FormState> {
  const vertragId = read(formData, "vertragId");
  const zurueck = sichereZurueck(read(formData, "zurueck"));
  const values = { vertragId };
  const vertrag = await prisma.vertrag.findUnique({
    where: { id: vertragId },
    select: { id: true, buchungId: true },
  });
  if (!vertrag) return { errors: { datei: "Der Vertrag existiert nicht mehr." }, values };

  const ergebnis = await pruefeUndSpeichere(formData);
  if (!ergebnis.ok) return { errors: { datei: ergebnis.fehler }, values };

  try {
    await prisma.vertragDokument.create({ data: { vertragId, ...ergebnis.dokument } });
  } catch {
    // Keine gemeinsame Transaktion von Dateisystem und Datenbank: Datei wieder entfernen.
    await loeschePdf(ergebnis.dokument.speicherPfad);
    return { errors: { datei: "Das Dokument konnte nicht zugeordnet werden." }, values };
  }

  revalidateVertrag(vertragId, await veranstaltungIdZuBuchung(vertrag.buchungId));
  redirect(zurueck);
}

export async function uploadNachtragDokument(_prev: FormState, formData: FormData): Promise<FormState> {
  const nachtragId = read(formData, "nachtragId");
  const zurueck = sichereZurueck(read(formData, "zurueck"));
  const values = { nachtragId };
  const nachtrag = await prisma.nachtrag.findUnique({
    where: { id: nachtragId },
    select: { id: true, vertragId: true, vertrag: { select: { buchungId: true } } },
  });
  if (!nachtrag) return { errors: { datei: "Der Nachtrag existiert nicht mehr." }, values };

  const ergebnis = await pruefeUndSpeichere(formData);
  if (!ergebnis.ok) return { errors: { datei: ergebnis.fehler }, values };

  try {
    await prisma.vertragDokument.create({ data: { nachtragId, ...ergebnis.dokument } });
  } catch {
    await loeschePdf(ergebnis.dokument.speicherPfad);
    return { errors: { datei: "Das Dokument konnte nicht zugeordnet werden." }, values };
  }

  revalidateVertrag(nachtrag.vertragId, await veranstaltungIdZuBuchung(nachtrag.vertrag.buchungId));
  redirect(zurueck);
}

export async function addExternerVerweis(_prev: FormState, formData: FormData): Promise<FormState> {
  const vertragId = read(formData, "vertragId");
  const nachtragId = read(formData, "nachtragId");
  const bezeichnung = read(formData, "bezeichnung");
  const verweis = read(formData, "externerVerweis");
  const zurueck = sichereZurueck(read(formData, "zurueck"));
  const values = { vertragId, nachtragId, bezeichnung, externerVerweis: verweis };

  const errors: Record<string, string> = {};
  let gueltigeUrl: URL | null = null;
  try {
    gueltigeUrl = new URL(verweis);
  } catch {
    errors.externerVerweis = "Bitte eine gültige Webadresse angeben.";
  }
  if (gueltigeUrl && gueltigeUrl.protocol !== "http:" && gueltigeUrl.protocol !== "https:") {
    errors.externerVerweis = "Es sind nur http- und https-Verweise erlaubt.";
  }
  if (!vertragId && !nachtragId) errors.externerVerweis = "Kein Vertrag oder Nachtrag ausgewählt.";
  if (Object.keys(errors).length > 0) return { errors, values };

  const ziel = vertragId
    ? await prisma.vertrag.findUnique({ where: { id: vertragId }, select: { id: true, buchungId: true } })
    : await prisma.nachtrag.findUnique({
        where: { id: nachtragId },
        select: { id: true, vertragId: true, vertrag: { select: { buchungId: true } } },
      });
  if (!ziel) return { errors: { externerVerweis: "Das Ziel existiert nicht mehr." }, values };

  await prisma.vertragDokument.create({
    data: {
      vertragId: vertragId || null,
      nachtragId: nachtragId || null,
      dateiname: sichererAnzeigename(bezeichnung || "Externer Verweis"),
      mimeTyp: "text/uri-list",
      groesseBytes: 0,
      externerVerweis: gueltigeUrl!.toString(),
    },
  });

  const buchungId = vertragId
    ? (ziel as { buchungId: string }).buchungId
    : (ziel as { vertrag: { buchungId: string } }).vertrag.buchungId;
  const betroffenerVertragId = vertragId || (ziel as { vertragId: string }).vertragId;
  revalidateVertrag(betroffenerVertragId, await veranstaltungIdZuBuchung(buchungId));
  redirect(zurueck);
}

export async function deleteVertragDokument(formData: FormData): Promise<void> {
  const id = read(formData, "id");
  const zurueck = sichereZurueck(read(formData, "zurueck"));
  const dokument = await prisma.vertragDokument.findUnique({
    where: { id },
    select: {
      id: true,
      speicherPfad: true,
      vertrag: { select: { id: true, status: true, buchungId: true } },
      nachtrag: { select: { id: true, status: true, vertrag: { select: { buchungId: true } } } },
    },
  });
  if (!dokument) redirect(zurueck);
  // Dokumente unterzeichneter Vertraege und verbindlicher Nachträge sind geschützt.
  if (dokument.vertrag && istVertragGeschuetzt(dokument.vertrag.status)) redirect(zurueck);
  if (dokument.nachtrag && dokument.nachtrag.status === "VERBINDLICH") redirect(zurueck);

  await prisma.vertragDokument.delete({ where: { id } });
  await loeschePdf(dokument.speicherPfad);

  const buchungId = dokument.vertrag?.buchungId ?? dokument.nachtrag?.vertrag.buchungId ?? null;
  const vertragId = dokument.vertrag?.id ?? dokument.nachtrag?.id ?? id;
  revalidateVertrag(vertragId, buchungId ? await veranstaltungIdZuBuchung(buchungId) : null);
  redirect(zurueck);
}

// --- Nachträge ---

class NachtragFehler extends Error {
  constructor(
    public readonly feld: string,
    message: string,
  ) {
    super(message);
    this.name = "NachtragFehler";
  }
}

function readNachtrag(formData: FormData) {
  return {
    vertragId: read(formData, "vertragId"),
    bezeichnung: read(formData, "bezeichnung"),
    beschreibung: read(formData, "beschreibung"),
    datum: read(formData, "datum"),
    aenderung: read(formData, "aenderung"),
    stornobedingungen: read(formData, "stornobedingungen"),
  };
}

export async function createNachtrag(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = readNachtrag(formData);
  const zurueck = sichereZurueck(read(formData, "zurueck"));
  const errors = validateNachtrag(values);

  if (!hasErrors(errors)) {
    const vertrag = await prisma.vertrag.findUnique({
      where: { id: values.vertragId },
      select: { id: true, buchungId: true },
    });
    if (!vertrag) errors.vertragId = "Der Vertrag existiert nicht mehr.";
  }

  if (hasErrors(errors)) return { errors, values };

  await prisma.nachtrag.create({
    data: {
      vertragId: values.vertragId,
      bezeichnung: values.bezeichnung,
      beschreibung: values.beschreibung || null,
      datum: parseDateInput(values.datum),
      aenderungCent: betragCent(values.aenderung) ?? 0,
      status: "UNVERBINDLICH",
      stornobedingungen: values.stornobedingungen || null,
    },
  });

  const vertrag = await prisma.vertrag.findUnique({
    where: { id: values.vertragId },
    select: { buchungId: true },
  });
  revalidateVertrag(values.vertragId, vertrag ? await veranstaltungIdZuBuchung(vertrag.buchungId) : null);
  redirect(zurueck);
}

export async function updateNachtrag(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const values = readNachtrag(formData);
  const zurueck = sichereZurueck(read(formData, "zurueck"));
  const errors = validateNachtrag(values);

  const bestehend = await prisma.nachtrag.findUnique({
    where: { id },
    select: { id: true, status: true, vertragId: true, vertrag: { select: { buchungId: true } } },
  });
  if (!bestehend) {
    errors.bezeichnung = "Dieser Nachtrag existiert nicht mehr.";
    return { errors, values };
  }
  if (bestehend.status === "VERBINDLICH") {
    errors.bezeichnung = "Ein verbindlich bestätigter Nachtrag kann nicht geändert werden.";
    return { errors, values };
  }

  if (hasErrors(errors)) return { errors, values };

  await prisma.nachtrag.update({
    where: { id },
    data: {
      bezeichnung: values.bezeichnung,
      beschreibung: values.beschreibung || null,
      datum: parseDateInput(values.datum),
      aenderungCent: betragCent(values.aenderung) ?? 0,
      stornobedingungen: values.stornobedingungen || null,
    },
  });

  revalidateVertrag(bestehend.vertragId, await veranstaltungIdZuBuchung(bestehend.vertrag.buchungId));
  redirect(zurueck);
}

/**
 * Bestaetigt einen Nachtrag verbindlich. Serverseitig geprueft werden die Bestaetigungsgrundlage
 * (BR02), die Anzahlung bei zusaetzlichen Verpflichtungen (BR01), die Budgetfreigabe (BR03) und
 * negative effektive Buchungskosten. Die Operation ist atomar und idempotent.
 */
export async function confirmNachtrag(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const grundlage = read(formData, "bestaetigungsgrundlage");
  const freigabe = read(formData, "freigabe") === "on";
  const freigabeBegruendung = read(formData, "freigabeBegruendung").trim() || null;
  const zurueck = sichereZurueck(read(formData, "zurueck"));
  const values = { bestaetigungsgrundlage: grundlage, freigabe: read(formData, "freigabe") };
  const errors: Record<string, string> = {};

  if (!istNachtragsgrundlageErlaubt(grundlage)) {
    errors.bestaetigungsgrundlage =
      "Bitte die Bestätigungsgrundlage auswählen (Nachtragsvertrag oder schriftliche Bestätigung). Eine mündliche Zusage reicht nicht.";
  }
  if (Object.keys(errors).length > 0) return { errors, values };

  let kontext: { vertragId: string; veranstaltungId: string } | null = null;

  try {
    await prisma.$transaction(async (tx) => {
      const nachtrag = await tx.nachtrag.findUnique({
        where: { id },
        select: {
          id: true,
          status: true,
          aenderungCent: true,
          vertragId: true,
          vertrag: {
            select: {
              status: true,
              buchung: { select: { id: true, status: true, veranstaltungId: true, bestaetigtCent: true } },
            },
          },
        },
      });
      if (!nachtrag) throw new NachtragFehler("bestaetigungsgrundlage", "Der Nachtrag existiert nicht mehr.");
      kontext = { vertragId: nachtrag.vertragId, veranstaltungId: nachtrag.vertrag.buchung.veranstaltungId };

      // Idempotent: eine wiederholte Bestaetigung veraendert nichts.
      if (nachtrag.status === "VERBINDLICH") return;

      const buchung = nachtrag.vertrag.buchung;

      // F-010: Für eine abgesagte Veranstaltung dürfen keine neuen positiven Nachträge für die
      // ursprüngliche Durchführung verbindlich werden.
      if (nachtrag.aenderungCent > 0) {
        const veranstaltung = await tx.veranstaltung.findUnique({
          where: { id: buchung.veranstaltungId },
          select: { veranstaltungsstatus: true },
        });
        if (veranstaltung?.veranstaltungsstatus === "ABGESAGT") {
          throw new NachtragFehler(
            "bestaetigungsgrundlage",
            "Für eine abgesagte Veranstaltung können keine neuen positiven Nachträge verbindlich bestätigt werden.",
          );
        }
      }

      if (!(VERBINDLICHE_KOSTEN_STATUS as readonly string[]).includes(buchung.status)) {
        throw new NachtragFehler(
          "bestaetigungsgrundlage",
          "Ein Nachtrag kann nur zu einer bereits verbindlich bestätigten Buchung verbindlich bestätigt werden.",
        );
      }
      if (nachtrag.vertrag.status !== "UNTERSCHRIEBEN") {
        throw new NachtragFehler(
          "bestaetigungsgrundlage",
          "Der Vertrag muss beidseitig unterzeichnet sein, bevor ein Nachtrag verbindlich wird.",
        );
      }

      const bisherigeNachtraege = await tx.nachtrag.findMany({
        where: { vertrag: { buchungId: buchung.id }, status: "VERBINDLICH", id: { not: id } },
        select: { aenderungCent: true, status: true },
      });
      if (wuerdeKostenNegativ(buchung.bestaetigtCent, bisherigeNachtraege, nachtrag.aenderungCent)) {
        throw new NachtragFehler(
          "bestaetigungsgrundlage",
          "Der Nachtrag würde die verbindlichen Buchungskosten unter 0 senken und ist so nicht zulässig.",
        );
      }

      // BR01: zusaetzliche finanzielle Verpflichtungen nur bei ausreichender Anzahlung.
      if (nachtrag.aenderungCent > 0) {
        const anzahlung = await ladeAnzahlungsuebersicht(buchung.veranstaltungId);
        if (!anzahlung.freigegeben) {
          throw new NachtragFehler(
            "bestaetigungsgrundlage",
            anzahlung.sperrgrund ?? "Die erforderliche Anzahlung ist noch nicht vollständig eingegangen.",
          );
        }
      }

      // BR03: Budgetfreigabe bei Ueberschreitung (kostensenkend/neutral ohne neue Freigabe).
      const budget = await ladeBudgetuebersicht(buchung.veranstaltungId, { client: tx });
      const verbindlichNachherCent = budget.verbindlichCent + nachtrag.aenderungCent;
      const benoetigtFreigabe = istGueltigesBudget(budget.budgetCent) && verbindlichNachherCent > budget.budgetCent;
      if (benoetigtFreigabe && !freigabe) {
        throw new NachtragFehler(
          "freigabe",
          "Dieser Nachtrag würde das Budget überschreiten. Bitte die Überschreitung ausdrücklich freigeben.",
        );
      }

      await tx.nachtrag.update({
        where: { id },
        data: { status: "VERBINDLICH", bestaetigungsgrundlage: grundlage, bestaetigtAm: new Date() },
      });

      if (benoetigtFreigabe && istGueltigesBudget(budget.budgetCent)) {
        await tx.budgetFreigabe.create({
          data: {
            veranstaltungId: buchung.veranstaltungId,
            buchungId: buchung.id,
            nachtragId: id,
            verbindlichVorherCent: budget.verbindlichCent,
            freigegebenCent: nachtrag.aenderungCent,
            verbindlichNachherCent,
            budgetCent: budget.budgetCent,
            ueberschreitungCent: verbindlichNachherCent - budget.budgetCent,
            begruendung: freigabeBegruendung,
          },
        });
      }
    });
  } catch (error) {
    if (error instanceof NachtragFehler) {
      errors[error.feld] = error.message;
      return { errors, values };
    }
    throw error;
  }

  if (kontext) {
    const c = kontext as { vertragId: string; veranstaltungId: string };
    revalidateVertrag(c.vertragId, c.veranstaltungId);
  }
  redirect(zurueck);
}

export async function deleteNachtrag(formData: FormData): Promise<void> {
  const id = read(formData, "id");
  const zurueck = sichereZurueck(read(formData, "zurueck"));
  const nachtrag = await prisma.nachtrag.findUnique({
    where: { id },
    select: {
      id: true,
      status: true,
      vertragId: true,
      vertrag: { select: { buchungId: true } },
      dokumente: { select: { speicherPfad: true } },
    },
  });
  if (!nachtrag) redirect(zurueck);
  // Nur unverbindliche Nachträge sind löschbar; verbindliche bleiben als Historie erhalten.
  if (nachtrag.status === "VERBINDLICH") redirect(zurueck);

  await prisma.$transaction(async (tx) => {
    await tx.vertragDokument.deleteMany({ where: { nachtragId: id } });
    await tx.nachtrag.delete({ where: { id } });
  });
  await Promise.all(nachtrag.dokumente.map((d) => loeschePdf(d.speicherPfad)));

  revalidateVertrag(nachtrag.vertragId, await veranstaltungIdZuBuchung(nachtrag.vertrag.buchungId));
  redirect(zurueck);
}

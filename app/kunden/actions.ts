"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { read, type FormState } from "@/lib/forms";
import { hasErrors, validateKunde } from "@/lib/validation";

function readKunde(formData: FormData): Record<string, string> {
  return {
    name: read(formData, "name"),
    ansprechpartner: read(formData, "ansprechpartner"),
    kundentyp: read(formData, "kundentyp") || "Firma",
    telefon: read(formData, "telefon"),
    email: read(formData, "email"),
    stammkunde: formData.get("stammkunde") === "on" ? "on" : "",
    praeferenzen: read(formData, "praeferenzen"),
    erfahrungsnotizen: read(formData, "erfahrungsnotizen"),
  };
}

export async function createKunde(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = readKunde(formData);
  const errors = validateKunde({ name: values.name, email: values.email, kundentyp: values.kundentyp });
  if (hasErrors(errors)) return { errors, values };

  const kunde = await prisma.kunde.create({
    data: {
      name: values.name,
      ansprechpartner: values.ansprechpartner || null,
      kundentyp: values.kundentyp,
      telefon: values.telefon || null,
      email: values.email || null,
      stammkunde: values.stammkunde === "on",
      praeferenzen: values.praeferenzen || null,
      erfahrungsnotizen: values.erfahrungsnotizen || null,
    },
  });

  revalidatePath("/kunden");
  revalidatePath("/");
  redirect(`/kunden/${kunde.id}`);
}

export async function updateKunde(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const values = readKunde(formData);
  const errors = validateKunde({ name: values.name, email: values.email, kundentyp: values.kundentyp });
  if (hasErrors(errors)) return { errors, values };

  await prisma.kunde.update({
    where: { id },
    data: {
      name: values.name,
      ansprechpartner: values.ansprechpartner || null,
      kundentyp: values.kundentyp,
      telefon: values.telefon || null,
      email: values.email || null,
      stammkunde: values.stammkunde === "on",
      praeferenzen: values.praeferenzen || null,
      erfahrungsnotizen: values.erfahrungsnotizen || null,
    },
  });

  revalidatePath("/kunden");
  revalidatePath(`/kunden/${id}`);
  revalidatePath("/");
  redirect(`/kunden/${id}`);
}

export async function deleteKunde(formData: FormData): Promise<void> {
  const id = read(formData, "id");

  const anzahlVeranstaltungen = await prisma.veranstaltung.count({ where: { kundeId: id } });
  if (anzahlVeranstaltungen > 0) {
    redirect(`/kunden/${id}?fehler=veranstaltungen`);
  }

  // F-011: Kundenbezogene Vorlagen schuetzen den Kunden vor versehentlichem Loeschen. Eine
  // kundenbezogene Vorlage darf dadurch nie unbemerkt zu einer allgemeinen Vorlage werden.
  const anzahlVorlagen = await prisma.veranstaltungVorlage.count({ where: { kundeId: id } });
  if (anzahlVorlagen > 0) {
    redirect(`/kunden/${id}?fehler=vorlagen`);
  }

  try {
    await prisma.kunde.delete({ where: { id } });
  } catch {
    // Sicherheitsnetz: falls die Datenbank das Löschen doch verweigert (z. B. durch einen
    // gleichzeitigen Datensatz), keine ungefangene Ausnahme, sondern eine freundliche Meldung.
    redirect(`/kunden/${id}?fehler=loeschen`);
  }

  revalidatePath("/kunden");
  revalidatePath("/");
  redirect("/kunden");
}

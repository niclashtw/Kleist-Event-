"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { read, type FormState } from "@/lib/forms";
import { hasErrors, validateDienstleister } from "@/lib/validation";

function readGewerke(formData: FormData): string[] {
  return formData.getAll("gewerkIds").map((value) => String(value)).filter(Boolean);
}

function readDienstleister(formData: FormData): Record<string, string> {
  return {
    firma: read(formData, "firma"),
    ansprechpartner: read(formData, "ansprechpartner"),
    telefon: read(formData, "telefon"),
    email: read(formData, "email"),
    zuverlaessigkeit: read(formData, "zuverlaessigkeit"),
    erfahrungsnotizen: read(formData, "erfahrungsnotizen"),
    gewerke: readGewerke(formData).join(","),
  };
}

function toData(values: Record<string, string>, gewerke: string[]) {
  const zuverlaessigkeit = values.zuverlaessigkeit ? Number(values.zuverlaessigkeit) : null;

  return {
    firma: values.firma,
    ansprechpartner: values.ansprechpartner || null,
    telefon: values.telefon || null,
    email: values.email || null,
    zuverlaessigkeit: zuverlaessigkeit && zuverlaessigkeit >= 1 ? zuverlaessigkeit : null,
    erfahrungsnotizen: values.erfahrungsnotizen || null,
    gewerke: { set: gewerke.map((id) => ({ id })) },
  };
}

export async function createDienstleister(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = readDienstleister(formData);
  const gewerke = readGewerke(formData);
  const errors = validateDienstleister({
    firma: values.firma,
    email: values.email,
    zuverlaessigkeit: values.zuverlaessigkeit,
  });
  if (hasErrors(errors)) return { errors, values };

  const dienstleister = await prisma.dienstleister.create({
    data: {
      firma: values.firma,
      ansprechpartner: values.ansprechpartner || null,
      telefon: values.telefon || null,
      email: values.email || null,
      zuverlaessigkeit: values.zuverlaessigkeit ? Number(values.zuverlaessigkeit) : null,
      erfahrungsnotizen: values.erfahrungsnotizen || null,
      gewerke: { connect: gewerke.map((id) => ({ id })) },
    },
  });

  revalidatePath("/dienstleister");
  revalidatePath("/");
  redirect(`/dienstleister/${dienstleister.id}`);
}

export async function updateDienstleister(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const values = readDienstleister(formData);
  const gewerke = readGewerke(formData);
  const errors = validateDienstleister({
    firma: values.firma,
    email: values.email,
    zuverlaessigkeit: values.zuverlaessigkeit,
  });
  if (hasErrors(errors)) return { errors, values };

  await prisma.dienstleister.update({ where: { id }, data: toData(values, gewerke) });

  revalidatePath("/dienstleister");
  revalidatePath(`/dienstleister/${id}`);
  revalidatePath("/");
  redirect(`/dienstleister/${id}`);
}

export async function deleteDienstleister(formData: FormData): Promise<void> {
  const id = read(formData, "id");

  const anzahlBuchungen = await prisma.buchung.count({ where: { dienstleisterId: id } });
  if (anzahlBuchungen > 0) {
    redirect(`/dienstleister/${id}?fehler=buchungen`);
  }

  try {
    await prisma.dienstleister.delete({ where: { id } });
  } catch {
    redirect(`/dienstleister/${id}?fehler=loeschen`);
  }

  revalidatePath("/dienstleister");
  revalidatePath("/");
  redirect("/dienstleister");
}

"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/prisma";
import { read, type FormState } from "@/lib/forms";
import { parseEuroToCents } from "@/lib/money";
import { hasErrors, validateBuchung } from "@/lib/validation";
import { istUnverbindlich } from "@/lib/options";

function readBuchung(formData: FormData): Record<string, string> {
  return {
    leistung: read(formData, "leistung"),
    dienstleisterId: read(formData, "dienstleisterId"),
    veranstaltungId: read(formData, "veranstaltungId"),
    geplant: read(formData, "geplant"),
    status: read(formData, "status") || "ANGEFRAGT",
  };
}

function geplantCent(geplant: string): number | null {
  const cents = parseEuroToCents(geplant);
  return cents === null || Number.isNaN(cents) ? null : cents;
}

export async function createBuchung(_prev: FormState, formData: FormData): Promise<FormState> {
  const values = readBuchung(formData);
  // BR01: Neue Anfragen beginnen immer unverbindlich als "Angefragt".
  const errors = validateBuchung({
    leistung: values.leistung,
    dienstleisterId: values.dienstleisterId,
    veranstaltungId: values.veranstaltungId,
    geplant: values.geplant,
    status: "ANGEFRAGT",
  });

  if (!hasErrors(errors)) {
    const [dienstleister, veranstaltung] = await Promise.all([
      prisma.dienstleister.findUnique({ where: { id: values.dienstleisterId } }),
      prisma.veranstaltung.findUnique({ where: { id: values.veranstaltungId } }),
    ]);
    if (!dienstleister) errors.dienstleisterId = "Der gewählte Dienstleister existiert nicht mehr.";
    if (!veranstaltung) errors.veranstaltungId = "Die Veranstaltung existiert nicht mehr.";
  }

  if (hasErrors(errors)) return { errors, values };

  const buchung = await prisma.buchung.create({
    data: {
      leistung: values.leistung,
      geplantCent: geplantCent(values.geplant),
      status: "ANGEFRAGT",
      veranstaltungId: values.veranstaltungId,
      dienstleisterId: values.dienstleisterId,
      statusHistorie: { create: { status: "ANGEFRAGT" } },
    },
  });

  revalidatePath(`/veranstaltungen/${values.veranstaltungId}`);
  revalidatePath(`/dienstleister/${values.dienstleisterId}`);
  revalidatePath("/dienstleister");
  revalidatePath("/");
  redirect(`/veranstaltungen/${buchung.veranstaltungId}`);
}

export async function updateBuchung(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const values = readBuchung(formData);
  const errors = validateBuchung({
    leistung: values.leistung,
    dienstleisterId: values.dienstleisterId,
    veranstaltungId: values.veranstaltungId,
    geplant: values.geplant,
    status: values.status,
  });
  if (hasErrors(errors)) return { errors, values };

  const bestehend = await prisma.buchung.findUnique({ where: { id } });
  if (!bestehend) {
    errors.leistung = "Die Buchung existiert nicht mehr.";
    return { errors, values };
  }

  await prisma.buchung.update({
    where: { id },
    data: {
      leistung: values.leistung,
      geplantCent: geplantCent(values.geplant),
      status: values.status,
      dienstleisterId: values.dienstleisterId,
    },
  });

  // Jeder Statuswechsel wird mit Zeitpunkt in der Historie dokumentiert.
  if (values.status !== bestehend.status && istUnverbindlich(values.status)) {
    await prisma.buchungStatusEreignis.create({ data: { buchungId: id, status: values.status } });
  }

  revalidatePath(`/veranstaltungen/${bestehend.veranstaltungId}`);
  revalidatePath(`/dienstleister/${values.dienstleisterId}`);
  revalidatePath(`/dienstleister/${bestehend.dienstleisterId}`);
  revalidatePath("/dienstleister");
  redirect(`/veranstaltungen/${bestehend.veranstaltungId}`);
}

export async function deleteBuchung(formData: FormData): Promise<void> {
  const id = read(formData, "id");
  const buchung = await prisma.buchung.findUnique({ where: { id } });
  if (!buchung) redirect("/veranstaltungen");

  await prisma.buchung.delete({ where: { id } });

  revalidatePath(`/veranstaltungen/${buchung.veranstaltungId}`);
  revalidatePath(`/dienstleister/${buchung.dienstleisterId}`);
  revalidatePath("/dienstleister");
  revalidatePath("/");
  redirect(`/veranstaltungen/${buchung.veranstaltungId}`);
}

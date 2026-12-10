import { prisma } from "./prisma";
import { GEWERKE_START } from "./options";

/**
 * Stellt sicher, dass die vereinbarten Gewerke in der Datenbank vorhanden sind.
 *
 * Idempotent und datenverlustfrei: fehlende Gewerke werden ergaenzt, bereits
 * vorhandene bleiben unveraendert. Es werden keine anderen Daten beruehrt und
 * keine Duplikate erzeugt (der Gewerk-Name ist eindeutig).
 */
export async function ensureGewerke(): Promise<void> {
  const vorhanden = await prisma.gewerk.findMany({ select: { name: true } });
  const namen = new Set(vorhanden.map((gewerk) => gewerk.name));
  const fehlend = GEWERKE_START.filter((name) => !namen.has(name));
  if (fehlend.length === 0) return;

  await prisma.$transaction(
    fehlend.map((name) => prisma.gewerk.upsert({ where: { name }, update: {}, create: { name } })),
  );
}

/** Initialisiert die Gewerke und liefert die vollstaendige, alphabetisch sortierte Liste. */
export async function ladeGewerke() {
  await ensureGewerke();
  return prisma.gewerk.findMany({ orderBy: { name: "asc" } });
}

import { prisma } from "./prisma";

/**
 * Sucht Dienstleister nach Name und/oder Gewerk.
 * Beide Kriterien greifen gemeinsam (UND), leer bedeutet "kein Filter".
 */
export async function findDienstleister(opts: { suche?: string; gewerkId?: string } = {}) {
  const suche = (opts.suche ?? "").trim();

  return prisma.dienstleister.findMany({
    where: {
      ...(suche ? { firma: { contains: suche } } : {}),
      ...(opts.gewerkId ? { gewerke: { some: { id: opts.gewerkId } } } : {}),
    },
    orderBy: { firma: "asc" },
    include: { gewerke: { orderBy: { name: "asc" } }, _count: { select: { buchungen: true } } },
  });
}

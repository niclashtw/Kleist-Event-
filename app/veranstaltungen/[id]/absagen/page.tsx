import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Card, PageHeader } from "@/components/ui";
import { AbsageForm } from "@/components/absage-form";
import { germanToday, toDateInput } from "@/lib/format";

export const dynamic = "force-dynamic";

function sichereZurueck(value: string | undefined, fallback: string): string {
  if (value && value.startsWith("/") && !value.startsWith("//")) return value;
  return fallback;
}

export default async function AbsagenPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ zurueck?: string }>;
}) {
  const { id } = await params;
  const { zurueck } = await searchParams;

  const [veranstaltung, aktiverVorgang] = await Promise.all([
    prisma.veranstaltung.findUnique({
      where: { id },
      select: { id: true, bezeichnung: true, veranstaltungsstatus: true },
    }),
    prisma.stornoVorgang.findFirst({ where: { veranstaltungId: id, aufgehobenAm: null }, select: { id: true } }),
  ]);

  if (!veranstaltung) notFound();

  const zielZurueck = sichereZurueck(zurueck, `/veranstaltungen/${id}?tab=stornierung`);
  const bereitsDokumentiert = aktiverVorgang !== null;

  return (
    <div>
      <PageHeader
        eyebrow="Absage"
        title={veranstaltung.bezeichnung}
        description="Absage dokumentieren: tatsächlicher Absagezeitpunkt, Absagegrund, Stornierungscheckliste und dienstleisterbezogene Bearbeitung."
        actions={
          <Link href={zielZurueck} className="btn btn-ghost">
            <ArrowLeft className="h-4 w-4" />
            Zurück
          </Link>
        }
      />

      <Card className="p-6">
        {bereitsDokumentiert ? (
          <div className="flex items-start gap-3 rounded-xl border border-warn-line bg-warn-soft px-4 py-3 text-sm text-warn-ink">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <p>Für diese Veranstaltung ist bereits eine Absage dokumentiert. Es wird kein zweiter Vorgang angelegt.</p>
          </div>
        ) : (
          <AbsageForm
            veranstaltungId={veranstaltung.id}
            standardDatum={toDateInput(germanToday())}
            zurueck={zielZurueck}
            istNachtraeglich={veranstaltung.veranstaltungsstatus === "ABGESAGT"}
          />
        )}
      </Card>
    </div>
  );
}

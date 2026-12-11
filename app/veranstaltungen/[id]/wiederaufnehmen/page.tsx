import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ShieldAlert } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Card, PageHeader } from "@/components/ui";
import { WiederaufnahmeForm } from "@/components/wiederaufnahme-form";

export const dynamic = "force-dynamic";

function sichereZurueck(value: string | undefined, fallback: string): string {
  if (value && value.startsWith("/") && !value.startsWith("//")) return value;
  return fallback;
}

export default async function WiederaufnehmenPage({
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

  return (
    <div>
      <PageHeader
        eyebrow="Wiederaufnahme"
        title={veranstaltung.bezeichnung}
        description="Absage aufheben. Die Absagehistorie, erledigte Checklistenpunkte und dokumentierte Stornierungen bleiben erhalten."
        actions={
          <Link href={zielZurueck} className="btn btn-ghost">
            <ArrowLeft className="h-4 w-4" />
            Zurück
          </Link>
        }
      />

      <Card className="p-6">
        {!aktiverVorgang ? (
          <div className="flex items-start gap-3 rounded-xl border border-warn-line bg-warn-soft px-4 py-3 text-sm text-warn-ink">
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
            <p>Für diese Veranstaltung ist keine laufende Absage dokumentiert.</p>
          </div>
        ) : (
          <WiederaufnahmeForm veranstaltungId={veranstaltung.id} zurueck={zielZurueck} />
        )}
      </Card>
    </div>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, Pencil } from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Badge, Card, CardHeader, DetailItem, PageHeader, StatCard } from "@/components/ui";
import { DeleteButton } from "@/components/delete-button";
import { deleteKunde } from "@/app/kunden/actions";
import { KUNDENTYPEN, VERANSTALTUNGSARTEN, VERANSTALTUNGSSTATUS, optionLabel, optionTone } from "@/lib/options";
import { deutscherKalendertag, formatDate } from "@/lib/format";
import { formatCents } from "@/lib/money";
import {
  istAbgeschlosseneVeranstaltung,
  istAbgesagteVeranstaltung,
  istAktiveVeranstaltung,
} from "@/lib/dashboard";

export const dynamic = "force-dynamic";

const STATUS_FILTER = [
  { value: "aktiv", label: "Aktiv" },
  { value: "durchgefuehrt", label: "Durchgeführt" },
  { value: "abgesagt", label: "Abgesagt" },
  { value: "abgelehnt", label: "Abgelehntes Angebot" },
];

type VeranstaltungZeile = {
  id: string;
  bezeichnung: string;
  datum: Date | null;
  art: string | null;
  veranstaltungsstatus: string;
  angebotsstatus: string;
  budgetCent: number | null;
  erfahrungsnotiz: string | null;
};

function istAbgelehnt(veranstaltung: { veranstaltungsstatus: string; angebotsstatus: string }): boolean {
  return veranstaltung.veranstaltungsstatus === "GEPLANT" && veranstaltung.angebotsstatus === "ABGELEHNT";
}

function gruppe(veranstaltung: VeranstaltungZeile): string {
  if (istAbgesagteVeranstaltung(veranstaltung)) return "abgesagt";
  if (istAbgeschlosseneVeranstaltung(veranstaltung)) return "durchgefuehrt";
  if (istAbgelehnt(veranstaltung)) return "abgelehnt";
  if (istAktiveVeranstaltung(veranstaltung)) return "aktiv";
  return "aktiv";
}

export default async function KundeDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ fehler?: string; jahr?: string; art?: string; status?: string }>;
}) {
  const { id } = await params;
  const { fehler, jahr, art, status } = await searchParams;

  const kunde = await prisma.kunde.findUnique({
    where: { id },
    include: {
      veranstaltungen: {
        orderBy: { datum: "desc" },
        select: {
          id: true,
          bezeichnung: true,
          datum: true,
          art: true,
          veranstaltungsstatus: true,
          angebotsstatus: true,
          budgetCent: true,
          erfahrungsnotiz: true,
        },
      },
    },
  });

  if (!kunde) notFound();

  const jahre = [
    ...new Set(
      kunde.veranstaltungen
        .filter((veranstaltung) => veranstaltung.datum)
        .map((veranstaltung) => deutscherKalendertag(veranstaltung.datum as Date).jahr),
    ),
  ].sort((a, b) => b - a);

  const gefiltert = kunde.veranstaltungen.filter((veranstaltung) => {
    if (jahr && (!veranstaltung.datum || deutscherKalendertag(veranstaltung.datum).jahr !== Number(jahr))) return false;
    if (art && veranstaltung.art !== art) return false;
    if (status && gruppe(veranstaltung) !== status) return false;
    return true;
  });

  const filterAktiv = Boolean(jahr || art || status);
  const kennzahlen = {
    gesamt: gefiltert.length,
    aktiv: gefiltert.filter((veranstaltung) => gruppe(veranstaltung) === "aktiv").length,
    durchgefuehrt: gefiltert.filter((veranstaltung) => gruppe(veranstaltung) === "durchgefuehrt").length,
    abgesagt: gefiltert.filter((veranstaltung) => gruppe(veranstaltung) === "abgesagt").length,
    abgelehnt: gefiltert.filter((veranstaltung) => gruppe(veranstaltung) === "abgelehnt").length,
    auftragswertDurchgefuehrtCent: gefiltert
      .filter((veranstaltung) => gruppe(veranstaltung) === "durchgefuehrt")
      .reduce((summe, veranstaltung) => summe + (veranstaltung.budgetCent ?? 0), 0),
  };

  const gruppen: Array<{ key: string; label: string; eintraege: VeranstaltungZeile[] }> = [
    { key: "aktiv", label: "Aktuell laufend", eintraege: gefiltert.filter((v) => gruppe(v) === "aktiv") },
    { key: "durchgefuehrt", label: "Durchgeführt", eintraege: gefiltert.filter((v) => gruppe(v) === "durchgefuehrt") },
    { key: "abgesagt", label: "Abgesagt", eintraege: gefiltert.filter((v) => gruppe(v) === "abgesagt") },
    { key: "abgelehnt", label: "Abgelehnte Angebote", eintraege: gefiltert.filter((v) => gruppe(v) === "abgelehnt") },
  ];

  const kennzahlenScope = filterAktiv ? "Gefilterter Zeitraum (Jahr/Art/Status)" : "Gesamte Kundenhistorie";

  return (
    <div>
      <PageHeader
        eyebrow="Kunde"
        title={kunde.name}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone="neutral">{optionLabel(KUNDENTYPEN, kunde.kundentyp)}</Badge>
            {kunde.stammkunde ? <Badge tone="accent">Stammkunde</Badge> : null}
          </span>
        }
        actions={
          <>
            <Link href="/kunden" className="btn btn-ghost">
              <ArrowLeft className="h-4 w-4" />
              Zurück
            </Link>
            <Link href={`/kunden/${kunde.id}/bearbeiten`} className="btn btn-secondary">
              <Pencil className="h-4 w-4" />
              Bearbeiten
            </Link>
            <DeleteButton
              action={deleteKunde}
              id={kunde.id}
              message={`Kunde "${kunde.name}" wirklich löschen? Dies kann nicht rückgängig gemacht werden.`}
            />
          </>
        }
      />

      {fehler === "veranstaltungen" ? (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-warn-line bg-warn-soft px-4 py-3 text-sm text-warn-ink">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Dieser Kunde hat noch Veranstaltungen und kann deshalb nicht gelöscht werden. Bitte entfernen oder
            verschieben Sie zuerst die zugehörigen Veranstaltungen.
          </p>
        </div>
      ) : null}

      {fehler === "vorlagen" ? (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-warn-line bg-warn-soft px-4 py-3 text-sm text-warn-ink">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Dieser Kunde hat kundenbezogene Veranstaltungsvorlagen und kann deshalb nicht gelöscht werden. Bitte
            entfernen Sie zuerst diese Vorlagen oder wandeln Sie sie bewusst in allgemeine Vorlagen um.
          </p>
        </div>
      ) : null}

      {fehler === "loeschen" ? (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-danger-line bg-danger-soft px-4 py-3 text-sm text-danger-ink">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>Der Kunde konnte nicht gelöscht werden. Bitte versuchen Sie es erneut.</p>
        </div>
      ) : null}

      <section aria-label="Kundenkennzahlen" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <StatCard label="Veranstaltungen gesamt" value={kennzahlen.gesamt} hint={kennzahlenScope} tone="hellblau" />
        <StatCard label="Aktiv" value={kennzahlen.aktiv} hint="Geplant oder bestätigt" tone="salbei" />
        <StatCard label="Durchgeführt" value={kennzahlen.durchgefuehrt} tone="lavendel" />
        <StatCard label="Abgesagt" value={kennzahlen.abgesagt} tone="rose" />
        <StatCard
          label="Auftragswert durchgeführter"
          value={formatCents(kennzahlen.auftragswertDurchgefuehrtCent)}
          hint="Kein tatsächlich realisierter Umsatz"
          tone="apricot"
        />
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-3">
        <Card className="lg:col-span-1">
          <CardHeader title="Kontakt" />
          <dl className="grid gap-5 p-5">
            <DetailItem label="Ansprechpartner">{kunde.ansprechpartner ?? "—"}</DetailItem>
            <DetailItem label="Telefon">{kunde.telefon ?? "—"}</DetailItem>
            <DetailItem label="E-Mail">{kunde.email ?? "—"}</DetailItem>
            <DetailItem label="Erfasst am">{formatDate(kunde.erstelltAm)}</DetailItem>
          </dl>
        </Card>

        <div className="flex flex-col gap-6 lg:col-span-2">
          <Card>
            <CardHeader title="Präferenzen" />
            <p className="whitespace-pre-line p-5 text-sm text-ink-soft">{kunde.praeferenzen || "Keine Angaben."}</p>
          </Card>

          <Card>
            <CardHeader title="Erfahrungsnotizen (Kunde)" />
            <p className="whitespace-pre-line p-5 text-sm text-ink-soft">{kunde.erfahrungsnotizen || "Keine Angaben."}</p>
          </Card>
        </div>
      </div>

      <Card className="mt-6 overflow-hidden">
        <CardHeader
          title="Veranstaltungshistorie"
          description={`${gefiltert.length} von ${kunde.veranstaltungen.length} Veranstaltungen`}
        />
        <form method="get" className="flex flex-wrap items-end gap-3 border-b border-line px-5 py-4">
          <div className="flex flex-col">
            <label htmlFor="jahr" className="label">
              Jahr
            </label>
            <select id="jahr" name="jahr" className="select" defaultValue={jahr ?? ""}>
              <option value="">Alle Jahre</option>
              {jahre.map((wert) => (
                <option key={wert} value={String(wert)}>
                  {wert}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col">
            <label htmlFor="art" className="label">
              Veranstaltungsart
            </label>
            <select id="art" name="art" className="select" defaultValue={art ?? ""}>
              <option value="">Alle Arten</option>
              {VERANSTALTUNGSARTEN.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div className="flex flex-col">
            <label htmlFor="status" className="label">
              Status
            </label>
            <select id="status" name="status" className="select" defaultValue={status ?? ""}>
              <option value="">Alle Status</option>
              {STATUS_FILTER.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <button type="submit" className="btn btn-secondary">
            Filtern
          </button>
          {filterAktiv ? (
            <Link href={`/kunden/${kunde.id}`} className="btn btn-ghost">
              Zurücksetzen
            </Link>
          ) : null}
        </form>

        {gefiltert.length === 0 ? (
          <p className="p-5 text-sm text-ink-soft">
            {kunde.veranstaltungen.length === 0
              ? "Diesem Kunden sind noch keine Veranstaltungen zugeordnet."
              : "Keine Veranstaltungen für die gewählten Filter."}
          </p>
        ) : (
          <div className="flex flex-col">
            {gruppen
              .filter((gruppeEintrag) => gruppeEintrag.eintraege.length > 0)
              .map((gruppeEintrag) => (
                <div key={gruppeEintrag.key}>
                  <p className="bg-surface-muted/60 px-5 py-2 text-xs font-semibold uppercase tracking-wide text-muted">
                    {gruppeEintrag.label} · {gruppeEintrag.eintraege.length}
                  </p>
                  <ul className="divide-y divide-line">
                    {gruppeEintrag.eintraege.map((veranstaltung) => (
                      <li key={veranstaltung.id}>
                        <Link
                          href={`/veranstaltungen/${veranstaltung.id}`}
                          className="block px-5 py-3.5 transition hover:bg-surface-muted/60"
                        >
                          <span className="flex items-center justify-between gap-4">
                            <span className="font-medium text-ink">{veranstaltung.bezeichnung}</span>
                            <span className="flex items-center gap-4">
                              <span className="text-sm tabular-nums text-ink-soft">{formatDate(veranstaltung.datum)}</span>
                              <Badge tone={optionTone(VERANSTALTUNGSSTATUS, veranstaltung.veranstaltungsstatus)}>
                                {optionLabel(VERANSTALTUNGSSTATUS, veranstaltung.veranstaltungsstatus)}
                              </Badge>
                            </span>
                          </span>
                          {veranstaltung.erfahrungsnotiz ? (
                            <span className="mt-1 block truncate text-xs text-muted">
                              Erfahrung: {veranstaltung.erfahrungsnotiz}
                            </span>
                          ) : null}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
          </div>
        )}
      </Card>
    </div>
  );
}

import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Info,
  LayoutTemplate,
  Lock,
  Pencil,
  Plus,
  Receipt,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { prisma } from "@/lib/prisma";
import { Badge, Card, CardHeader, DetailItem, PageHeader, PageTabs, ProgressBar, cn } from "@/components/ui";
import { BudgetOverview, type BudgetFreigabeEintrag } from "@/components/budget-overview";
import { DeleteButton } from "@/components/delete-button";
import { deleteVeranstaltung, speichereErfahrungsnotiz } from "@/app/veranstaltungen/actions";
import { deleteAnzahlung } from "@/app/anzahlungen/actions";
import { ErfahrungsnotizForm } from "@/components/erfahrungsnotiz-form";
import {
  ANGEBOTSSTATUS,
  ANZAHLUNGSSTATUS,
  BUCHUNGSSTATUS,
  RECHNUNGSART,
  VERANSTALTUNGSSTATUS,
  optionLabel,
  optionTone,
} from "@/lib/options";
import { formatCents } from "@/lib/money";
import { formatDate, formatDateTime, istZukunftsDatum } from "@/lib/format";
import { berechneAnzahlung, summeAnzahlungenCent } from "@/lib/anzahlung";
import { berechneBudget, zuBuchungKosten } from "@/lib/budget";
import { effektiveBuchungskostenCent } from "@/lib/nachtraege";
import { berechneVendorCutoffUebersicht, cutoffStatusLabel } from "@/lib/cutoff";
import { berechneRechnungsKennzahlen, ladeRechnungenFuerVeranstaltung } from "@/lib/rechnungen";
import { berechneFinanzuebersicht } from "@/lib/finanzen";
import { berechneBr05 } from "@/lib/br05";
import { FinanzenDetailBereich } from "@/components/finanzen-detail-bereich";
import { VendorCutoffOverview } from "@/components/vendor-cutoff-overview";
import { AufgabenDetailBereich } from "@/components/aufgaben-detail-bereich";
import { TermineDetailBereich } from "@/components/termine-detail-bereich";
import { VertraegeDetailBereich } from "@/components/vertraege-detail-bereich";
import { findeUeberschneidungen, ladeAlleTermine } from "@/lib/termine";
import { istAktiveAufgabenVeranstaltung } from "@/lib/aufgaben";
import { ladeAenderungsverlauf } from "@/lib/aenderungen";
import { ladeStornoProzess } from "@/lib/storno";
import { ladeVertraegeFuerVeranstaltung } from "@/lib/vertraege";
import { AenderungBereich, type AenderungBuchungOption } from "@/components/aenderung-bereich";
import { StornoProzessBereich } from "@/components/storno-prozess-bereich";

export const dynamic = "force-dynamic";

const AKTION_LABEL: Record<string, string> = {
  ERFASST: "Erfasst",
  KORRIGIERT: "Korrigiert",
  GELOESCHT: "Gelöscht",
};

// Kompakte Kurzhinweise zur Buchungsfrist, die unabhängig vom gewählten Tab sichtbar bleiben.
const CUTOFF_HINWEIS: Partial<Record<string, string>> = {
  KEINE_ERFASST: "Es sind noch keine Dienstleister erfasst.",
  KEIN_DATUM: "Kein Veranstaltungsdatum hinterlegt – die Buchungsfrist ist nicht berechenbar.",
  VORWARNUNG: "Die Buchungsfrist rückt näher. Offene Buchungen sollten geklärt werden.",
  HEUTE: "Die Buchungsfrist ist heute erreicht.",
  UEBERSCHRITTEN: "Die Buchungsfrist ist überschritten – offene Buchungen bewusst entscheiden.",
  RISIKO_AKZEPTIERT: "Alle offenen Buchungen sind bewusst als Risiko akzeptiert und bleiben unverbindlich.",
};

// Kompakter BR05-Hinweis (Restrechnung spätestens 14 Tage vor der Veranstaltung versendet).
const BR05_HINWEIS: Partial<Record<string, string>> = {
  FEHLT: "Die Restrechnung fehlt. Sie muss spätestens 14 Tage vor der Veranstaltung versendet werden.",
  NICHT_VERSENDET: "Die Restrechnung ist noch nicht als versendet dokumentiert (BR05).",
  VERSPAETET: "Die Restrechnung wurde verspätet versendet (BR05).",
};

const TABS = [
  { key: "uebersicht", label: "Übersicht" },
  { key: "buchungen", label: "Buchungen" },
  { key: "vertraege", label: "Verträge" },
  { key: "finanzen", label: "Finanzen" },
  { key: "aenderungen", label: "Änderungen" },
  { key: "stornierung", label: "Stornierung" },
  { key: "aufgaben", label: "Aufgaben" },
  { key: "termine", label: "Termine" },
] as const;

type TabKey = (typeof TABS)[number]["key"];

export default async function VeranstaltungDetailPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ fehler?: string; tab?: string }>;
}) {
  const { id } = await params;
  const { fehler, tab: tabParam } = await searchParams;
  const [veranstaltung, alleTermine, rechnungen, aenderungsverlauf, stornoProzess, veranstaltungVertraege] = await Promise.all([
    prisma.veranstaltung.findUnique({
      where: { id },
      include: {
      kunde: true,
      buchungen: {
        orderBy: { erstelltAm: "desc" },
        include: {
          dienstleister: { select: { id: true, firma: true } },
          vertraege: { select: { nachtraege: { select: { aenderungCent: true, status: true } } } },
          stornoBuchungen: { select: { bearbeitungsstatus: true } },
        },
      },
      anzahlungen: { orderBy: [{ eingangAm: "asc" }, { erstelltAm: "asc" }] },
      anzahlungEreignisse: { orderBy: { zeitpunkt: "desc" }, take: 12 },
      aufgaben: { orderBy: { erstelltAm: "asc" } },
      termine: { orderBy: [{ datum: "asc" }, { beginnMinuten: "asc" }] },
      budgetFreigaben: {
        orderBy: { zeitpunkt: "desc" },
        include: { buchung: { select: { leistung: true, dienstleister: { select: { firma: true } } } } },
      },
      risikoakzeptanzen: { orderBy: { zeitpunkt: "desc" } },
      },
    }),
    ladeAlleTermine(),
    ladeRechnungenFuerVeranstaltung(id),
    ladeAenderungsverlauf(id),
    ladeStornoProzess(id),
    ladeVertraegeFuerVeranstaltung(id),
  ]);

  if (!veranstaltung) notFound();

  const tab: TabKey = TABS.some((eintrag) => eintrag.key === tabParam) ? (tabParam as TabKey) : "uebersicht";
  const tabHref = (key: TabKey) => `/veranstaltungen/${veranstaltung.id}?tab=${key}`;

  const ueberschneidungen = findeUeberschneidungen(
    alleTermine.filter((termin) => istAktiveAufgabenVeranstaltung(termin.veranstaltung)),
  );

  const uebersicht = berechneAnzahlung(veranstaltung.budgetCent, summeAnzahlungenCent(veranstaltung.anzahlungen));
  const heute = new Date();
  const zukuenftigeCent = veranstaltung.anzahlungen.reduce(
    (summe, anzahlung) => (istZukunftsDatum(anzahlung.eingangAm, heute) ? summe + anzahlung.betragCent : summe),
    0,
  );
  const budget = berechneBudget(veranstaltung.budgetCent, veranstaltung.buchungen.map(zuBuchungKosten));
  const buchungenFinanz = veranstaltung.buchungen.map((buchung) => ({
    id: buchung.id,
    status: buchung.status,
    bestaetigtCent: buchung.bestaetigtCent,
    verbindlicheKostenCent: effektiveBuchungskostenCent(
      buchung.bestaetigtCent,
      buchung.vertraege.flatMap((vertrag) => vertrag.nachtraege),
    ),
    dokumentierteZahlungenCent: rechnungen
      .filter((rechnung) => rechnung.buchung?.id === buchung.id && rechnung.richtung === "EINGANG")
      .reduce((summe, rechnung) => summe + rechnung.zahlungen.reduce((teil, zahlung) => teil + zahlung.betragCent, 0), 0),
  }));
  const finanz = berechneFinanzuebersicht({
    auftragswertCent: veranstaltung.budgetCent,
    verbindlicheDienstleisterkostenCent: budget.verbindlichCent,
    rechnungen,
    anzahlungen: veranstaltung.anzahlungen,
    buchungen: buchungenFinanz,
    heute,
  });
  const br05 = berechneBr05({
    datum: veranstaltung.datum,
    veranstaltungsstatus: veranstaltung.veranstaltungsstatus,
    angebotsstatus: veranstaltung.angebotsstatus,
    rechnungen,
    heute,
  });
  const rechnungZeilen = rechnungen.map((rechnung) => ({
    ...rechnung,
    kennzahlen: berechneRechnungsKennzahlen(rechnung, heute),
  }));
  const buchungOptionen: AenderungBuchungOption[] = veranstaltung.buchungen.map((buchung) => ({
    id: buchung.id,
    dienstleister: buchung.dienstleister.firma,
    leistung: buchung.leistung,
    status: buchung.status,
    verbindlichCent: formatCents(
      effektiveBuchungskostenCent(buchung.bestaetigtCent, buchung.vertraege.flatMap((vertrag) => vertrag.nachtraege)),
    ),
  }));
  const positionBuchungen = veranstaltung.buchungen.map((buchung) => ({
    id: buchung.id,
    label: `${buchung.dienstleister.firma} · ${buchung.leistung}`,
  }));
  const positionRechnungen = rechnungen.map((rechnung) => ({
    id: rechnung.id,
    label: `${rechnung.rechnungsnummer ?? optionLabel(RECHNUNGSART, rechnung.art)} · ${formatCents(rechnung.betragCent)}`,
  }));
  const vertraegeByBuchung: Record<string, Array<{ id: string; bezeichnung: string; status: string }>> = {};
  for (const vertrag of veranstaltungVertraege) {
    const buchungId = vertrag.buchung.id;
    (vertraegeByBuchung[buchungId] ??= []).push({
      id: vertrag.id,
      bezeichnung: vertrag.bezeichnung,
      status: vertrag.status,
    });
  }
  const stornoRelevant =
    veranstaltung.veranstaltungsstatus === "ABGESAGT" ||
    stornoProzess.aktiv !== null ||
    stornoProzess.historisch.length > 0;

  const cutoffUebersicht = berechneVendorCutoffUebersicht({
    datum: veranstaltung.datum,
    veranstaltungsstatus: veranstaltung.veranstaltungsstatus,
    buchungen: veranstaltung.buchungen,
    akzeptanzen: veranstaltung.risikoakzeptanzen,
  });
  const freigaben: BudgetFreigabeEintrag[] = veranstaltung.budgetFreigaben.map((freigabe) => ({
    id: freigabe.id,
    freigegebenCent: freigabe.freigegebenCent,
    verbindlichVorherCent: freigabe.verbindlichVorherCent,
    verbindlichNachherCent: freigabe.verbindlichNachherCent,
    budgetCent: freigabe.budgetCent,
    ueberschreitungCent: freigabe.ueberschreitungCent,
    begruendung: freigabe.begruendung,
    zeitpunkt: freigabe.zeitpunkt,
    leistung: freigabe.buchung.leistung,
    dienstleister: freigabe.buchung.dienstleister.firma,
  }));
  const hatBestaetigte = veranstaltung.buchungen.some((buchung) => buchung.status === "BESTAETIGT");
  const fortschritt =
    uebersicht.erforderlicheCent && uebersicht.erforderlicheCent > 0
      ? Math.min(100, Math.round((uebersicht.eingegangenCent / uebersicht.erforderlicheCent) * 100))
      : 0;

  return (
    <div>
      <PageHeader
        eyebrow={veranstaltung.art ?? "Veranstaltung"}
        title={veranstaltung.bezeichnung}
        description={
          <span className="flex flex-wrap items-center gap-2">
            <Badge tone={optionTone(VERANSTALTUNGSSTATUS, veranstaltung.veranstaltungsstatus)}>
              {optionLabel(VERANSTALTUNGSSTATUS, veranstaltung.veranstaltungsstatus)}
            </Badge>
            <Badge tone={optionTone(ANZAHLUNGSSTATUS, uebersicht.status)}>
              {optionLabel(ANZAHLUNGSSTATUS, uebersicht.status)}
            </Badge>
            <Badge tone={optionTone(ANGEBOTSSTATUS, veranstaltung.angebotsstatus)}>
              Angebot: {optionLabel(ANGEBOTSSTATUS, veranstaltung.angebotsstatus)}
            </Badge>
            <Badge tone={uebersicht.freigegeben ? "success" : "danger"}>
              {uebersicht.freigegeben ? "Verbindliche Buchungen frei" : "Verbindliche Buchungen gesperrt"}
            </Badge>
          </span>
        }
        actions={
          <>
            <Link href="/veranstaltungen" className="btn btn-ghost">
              <ArrowLeft className="h-4 w-4" />
              Zurück
            </Link>
            {!stornoProzess.aktiv ? (
              <Link href={`/veranstaltungen/${veranstaltung.id}/absagen`} className="btn btn-secondary">
                <ShieldAlert className="h-4 w-4" />
                {veranstaltung.veranstaltungsstatus === "ABGESAGT" ? "Absage dokumentieren" : "Absagen"}
              </Link>
            ) : null}
            <Link href={`/veranstaltungen/${veranstaltung.id}/bearbeiten`} className="btn btn-secondary">
              <Pencil className="h-4 w-4" />
              Bearbeiten
            </Link>
            <Link href={`/veranstaltungen/${veranstaltung.id}/als-vorlage`} className="btn btn-secondary">
              <LayoutTemplate className="h-4 w-4" />
              Als Vorlage speichern
            </Link>
            <DeleteButton
              action={deleteVeranstaltung}
              id={veranstaltung.id}
              message={`Veranstaltung "${veranstaltung.bezeichnung}" wirklich löschen? Dies kann nicht rückgängig gemacht werden.`}
            />
          </>
        }
      />

      {fehler === "buchungen" ? (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-warn-line bg-warn-soft px-4 py-3 text-sm text-warn-ink">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Diese Veranstaltung hat bereits Dienstleisterbuchungen und kann deshalb nicht gelöscht werden. Bitte
            entfernen Sie zuerst die zugehörigen Buchungen.
          </p>
        </div>
      ) : null}

      {fehler === "aufgaben" ? (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-warn-line bg-warn-soft px-4 py-3 text-sm text-warn-ink">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Diese Veranstaltung hat erfasste Aufgaben und kann deshalb nicht gelöscht werden. Bitte löschen Sie zuerst
            die zugehörigen Aufgaben.
          </p>
        </div>
      ) : null}

      {fehler === "termine" ? (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-warn-line bg-warn-soft px-4 py-3 text-sm text-warn-ink">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Diese Veranstaltung hat erfasste Termine und kann deshalb nicht gelöscht werden. Bitte löschen Sie zuerst die
            zugehörigen Termine.
          </p>
        </div>
      ) : null}

      {fehler === "loeschen" ? (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-danger-line bg-danger-soft px-4 py-3 text-sm text-danger-ink">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>Die Veranstaltung konnte nicht gelöscht werden. Bitte versuchen Sie es erneut.</p>
        </div>
      ) : null}

      {fehler === "vertraege" ? (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-warn-line bg-warn-soft px-4 py-3 text-sm text-warn-ink">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Diese Buchung hat zugehörige Verträge und kann deshalb nicht gelöscht werden. Bitte entfernen Sie zuerst die
            zugehörigen Verträge.
          </p>
        </div>
      ) : null}

      {fehler === "finanzen" ? (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-warn-line bg-warn-soft px-4 py-3 text-sm text-warn-ink">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Diese Veranstaltung oder Buchung hat finanzielle Nachweise (Anzahlungen, Rechnungen, Budgetfreigaben oder
            Risikoakzeptanzen) und kann deshalb nicht gelöscht werden. Die Nachweise bleiben vollständig erhalten.
          </p>
        </div>
      ) : null}

      {fehler === "historie" ? (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-warn-line bg-warn-soft px-4 py-3 text-sm text-warn-ink">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            Diese Veranstaltung oder Buchung hat einen Änderungsverlauf oder Stornierungsvorgänge und kann deshalb
            nicht gelöscht werden. Die Historie bleibt dauerhaft erhalten.
          </p>
        </div>
      ) : null}

      {hatBestaetigte && !uebersicht.freigegeben ? (
        <div className="mb-6 flex items-start gap-3 rounded-xl border border-danger-line bg-danger-soft px-4 py-3 text-sm text-danger-ink">
          <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          <div>
            <p className="font-medium">Konflikt: Anzahlung unter 30 % bei bereits bestätigten Buchungen</p>
            <p className="mt-1 leading-relaxed">
              Durch eine Budgetänderung oder Zahlungskorrektur liegt die Anzahlung unter der erforderlichen Grenze.
              Bereits verbindlich bestätigte Buchungen bleiben bestehen und werden nicht automatisch aufgehoben. Neue
              verbindliche Buchungen sind gesperrt, bis die Anzahlung wieder ausreicht.
            </p>
          </div>
        </div>
      ) : null}

      {tab !== "buchungen" && !cutoffUebersicht.inaktiv && CUTOFF_HINWEIS[cutoffUebersicht.status] ? (
        <div
          className={cn(
            "mb-6 flex flex-wrap items-start gap-3 rounded-2xl border px-4 py-3 text-sm",
            cutoffUebersicht.status === "HEUTE" || cutoffUebersicht.status === "UEBERSCHRITTEN"
              ? "border-danger-line bg-danger-soft text-danger-ink"
              : cutoffUebersicht.status === "VORWARNUNG" || cutoffUebersicht.status === "RISIKO_AKZEPTIERT"
                ? "border-warn-line bg-warn-soft text-warn-ink"
                : "border-line bg-surface-muted text-ink-soft",
          )}
        >
          {cutoffUebersicht.status === "HEUTE" || cutoffUebersicht.status === "UEBERSCHRITTEN" ? (
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
          ) : cutoffUebersicht.status === "VORWARNUNG" || cutoffUebersicht.status === "RISIKO_AKZEPTIERT" ? (
            <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0" />
          ) : (
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <div className="min-w-0 flex-1">
            <p className="font-medium">{cutoffStatusLabel(cutoffUebersicht.status)}</p>
            <p className="mt-0.5 text-xs leading-relaxed">{CUTOFF_HINWEIS[cutoffUebersicht.status]}</p>
          </div>
          {cutoffUebersicht.status === "KEINE_ERFASST" ? (
            <Link
              href={`/veranstaltungen/${veranstaltung.id}/dienstleister/neu`}
              className="btn btn-primary shrink-0 self-center px-3 py-1.5 text-xs"
            >
              <Plus className="h-3.5 w-3.5" />
              Anfrage erfassen
            </Link>
          ) : (
            <Link
              href={tabHref("buchungen")}
              className="btn btn-secondary shrink-0 self-center px-3 py-1.5 text-xs"
            >
              Buchungen
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          )}
        </div>
      ) : null}

      <div data-testid="detail-tabs">
        {tab !== "finanzen" && br05.warnungAktiv && BR05_HINWEIS[br05.status] ? (
          <div
            className={cn(
              "mb-6 flex flex-wrap items-start gap-3 rounded-2xl border px-4 py-3 text-sm",
              br05.status === "FEHLT" ? "border-danger-line bg-danger-soft text-danger-ink" : "border-warn-line bg-warn-soft text-warn-ink",
            )}
          >
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <div className="min-w-0 flex-1">
              <p className="font-medium">Restrechnung (BR05)</p>
              <p className="mt-0.5 text-xs leading-relaxed">{BR05_HINWEIS[br05.status]}</p>
            </div>
            <Link href={tabHref("finanzen")} className="btn btn-secondary shrink-0 self-center px-3 py-1.5 text-xs">
              Finanzen
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        ) : null}
        <PageTabs
          items={TABS.filter((eintrag) => eintrag.key !== "stornierung" || stornoRelevant).map((eintrag) => ({
            href: tabHref(eintrag.key),
            label: eintrag.label,
          }))}
          active={tabHref(tab)}
        />
      </div>

      {tab === "uebersicht" ? (
        <>
          <div className="grid gap-6 lg:grid-cols-3">
            <Card className="lg:col-span-2">
              <CardHeader title="Eckdaten" />
              <dl className="grid gap-5 p-5 sm:grid-cols-2">
                <DetailItem label="Datum">{formatDate(veranstaltung.datum)}</DetailItem>
                <DetailItem label="Ort">{veranstaltung.ort ?? "—"}</DetailItem>
                <DetailItem label="Teilnehmerzahl">
                  <span className="tabular-nums">
                    {veranstaltung.teilnehmerzahl ? veranstaltung.teilnehmerzahl.toLocaleString("de-DE") : "—"}
                  </span>
                </DetailItem>
                <DetailItem label="Auftragswert (Budget)">
                  <span className="tabular-nums">{formatCents(veranstaltung.budgetCent)}</span>
                </DetailItem>
                <DetailItem label="Vendor-Cutoff">{formatDate(veranstaltung.vendorCutoff)}</DetailItem>
                <DetailItem label="Art">{veranstaltung.art ?? "—"}</DetailItem>
              </dl>
            </Card>

            <Card>
              <CardHeader title="Kunde" />
              <div className="p-5">
                <Link href={`/kunden/${veranstaltung.kunde.id}`} className="font-medium text-ink hover:text-brand-strong">
                  {veranstaltung.kunde.name}
                </Link>
                <p className="mt-1 text-sm text-ink-soft">{veranstaltung.kunde.kundentyp}</p>
                {veranstaltung.kunde.ansprechpartner ? (
                  <p className="mt-3 text-sm text-ink-soft">Ansprechpartner: {veranstaltung.kunde.ansprechpartner}</p>
                ) : null}
                {veranstaltung.kunde.email ? (
                  <p className="mt-1 text-sm text-ink-soft">{veranstaltung.kunde.email}</p>
                ) : null}
              </div>
            </Card>
          </div>

          <Card className="mt-6">
            <CardHeader
              title="Erfahrungen aus dieser Veranstaltung"
              description="Kompakte Notiz: Was lief gut? Welche Schwierigkeiten gab es? Was beim nächsten Mal beachten?"
            />
            <div className="p-5">
              <ErfahrungsnotizForm
                action={speichereErfahrungsnotiz.bind(null, veranstaltung.id)}
                initial={{ errors: {}, values: { erfahrungsnotiz: veranstaltung.erfahrungsnotiz ?? "" } }}
              />
            </div>
          </Card>

          <Card className="mt-6">
            <CardHeader
              title="Budgetüberwachung"
              description="Auftragswert und verbindlich bestätigte Dienstleisterkosten."
              actions={
                <Link href={tabHref("buchungen")} className="btn btn-ghost px-2.5 py-1.5 text-xs">
                  Details
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              }
            />
            <div className="grid gap-5 px-5 pt-5 sm:grid-cols-3">
              <DetailItem label="Auftragswert (Budget)">
                <span className="tabular-nums">{formatCents(budget.budgetCent)}</span>
              </DetailItem>
              <DetailItem label="Verbindlich bestätigt">
                <span className="tabular-nums">{formatCents(budget.verbindlichCent)}</span>
              </DetailItem>
              <DetailItem label="Verbleibendes Budget">
                <span className="tabular-nums">{formatCents(budget.verbleibendCent)}</span>
              </DetailItem>
            </div>
            <div className="p-5">
              <ProgressBar
                value={budget.auslastungProzent ?? 0}
                tone={
                  budget.status === "UEBERSCHRITTEN"
                    ? "danger"
                    : budget.status === "WARNUNG"
                      ? "warn"
                      : budget.status === "GRUEN"
                        ? "ok"
                        : "brand"
                }
              />
              <div className="mt-2 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs tabular-nums text-muted">
                  {budget.auslastungProzent === null ? "Keine verbindlichen Kosten erfasst" : `${Math.round(budget.auslastungProzent)} % verbindliche Budgetauslastung`} · Warnschwelle 85 %
                </p>
                {budget.status === "UEBERSCHRITTEN" ? (
                  <Badge tone="danger">Budget überschritten</Badge>
                ) : budget.status === "WARNUNG" ? (
                  <Badge tone="warning">Budget fast ausgeschöpft</Badge>
                ) : budget.status === "GRUEN" ? (
                  <Badge tone="success">Im Budget</Badge>
                ) : null}
              </div>
            </div>
          </Card>

          <Card className="mt-6 overflow-hidden">
            <CardHeader
              title="Anzahlung"
              description="Erforderliche Kundenanzahlung: 30 % des Auftragswerts. Erst danach sind verbindliche Buchungen möglich."
              actions={
                <Link href={`/veranstaltungen/${veranstaltung.id}/anzahlungen/neu`} className="btn btn-primary">
                  <Plus className="h-4 w-4" />
                  Zahlungseingang erfassen
                </Link>
              }
            />

            <div className="grid gap-5 border-b border-line p-5 sm:grid-cols-2 lg:grid-cols-4">
              <DetailItem label="Auftragswert">
                <span className="tabular-nums">{formatCents(uebersicht.auftragswertCent)}</span>
              </DetailItem>
              <DetailItem label="Erforderliche Anzahlung (30 %)">
                <span className="tabular-nums">{formatCents(uebersicht.erforderlicheCent)}</span>
              </DetailItem>
              <DetailItem label="Eingegangener Betrag">
                <span className="tabular-nums text-ok-ink">{formatCents(uebersicht.eingegangenCent)}</span>
              </DetailItem>
              <DetailItem label="Fehlender Betrag">
                <span
                  className={
                    uebersicht.fehlendCent === 0
                      ? "tabular-nums text-ok-ink"
                      : uebersicht.fehlendCent === null
                        ? "tabular-nums text-ink-soft"
                        : "tabular-nums text-danger-ink"
                  }
                >
                  {formatCents(uebersicht.fehlendCent)}
                </span>
              </DetailItem>
            </div>

            {uebersicht.ueberzahlungCent > 0 ? (
              <div className="flex items-start gap-3 border-b border-line bg-info-soft/60 px-5 py-3 text-sm text-info-ink">
                <Info className="mt-0.5 h-4 w-4 shrink-0" />
                <p>
                  Die erfassten Kundenzahlungen übersteigen den Auftragswert um{" "}
                  <span className="font-medium tabular-nums">{formatCents(uebersicht.ueberzahlungCent)}</span>. Das
                  Veranstaltungsbudget wird dadurch nicht verändert.
                </p>
              </div>
            ) : null}

            <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line bg-surface-muted/40 px-5 py-4">
              <div className="flex items-center gap-3">
                {uebersicht.freigegeben ? (
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-ok-soft text-ok-ink">
                    <ShieldCheck className="h-4 w-4" />
                  </span>
                ) : (
                  <span className="flex h-9 w-9 items-center justify-center rounded-full bg-danger-soft text-danger-ink">
                    <Lock className="h-4 w-4" />
                  </span>
                )}
                <div>
                  <p className="flex items-center gap-2 text-sm font-semibold text-ink">
                    {uebersicht.freigegeben ? "Verbindliche Buchungen freigegeben" : "Verbindliche Buchungen gesperrt"}
                    <Badge tone={optionTone(ANZAHLUNGSSTATUS, uebersicht.status)}>
                      {optionLabel(ANZAHLUNGSSTATUS, uebersicht.status)}
                    </Badge>
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-ink-soft">
                    {uebersicht.freigegeben
                      ? "Die erforderliche Anzahlung ist vollständig eingegangen."
                      : uebersicht.sperrgrund}
                  </p>
                </div>
              </div>
              <div className="w-full max-w-xs">
                <div className="h-2 w-full overflow-hidden rounded-full bg-canvas-deep">
                  <div
                    className={uebersicht.freigegeben ? "h-full bg-ok-ink" : "h-full bg-brand"}
                    style={{ width: `${fortschritt}%` }}
                  />
                </div>
                <p className="mt-1 text-right text-xs tabular-nums text-muted">
                  {fortschritt} % der erforderlichen Anzahlung
                </p>
              </div>
            </div>

            {zukuenftigeCent > 0 ? (
              <div className="border-b border-line bg-warn-soft/60 px-5 py-3">
                <p className="text-xs leading-relaxed text-warn-ink">
                  <span className="font-medium">{formatCents(zukuenftigeCent)}</span> sind erst ab dem jeweiligen
                  Eingangsdatum angerechnet. Zahlungseingänge mit zukünftigem Datum zählen noch nicht zur erforderlichen
                  Anzahlung.
                </p>
              </div>
            ) : null}

            {veranstaltung.anzahlungen.length === 0 ? (
              <p className="border-t border-line p-5 text-sm text-ink-soft">
                Noch keine Zahlungseingänge erfasst. Eine Kundenzusage oder eine ausgestellte Rechnung zählt nicht als
                Zahlungseingang.
              </p>
            ) : (
              <>
              <div className="overflow-x-auto border-t border-line">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-muted">
                      <th className="px-5 py-3 font-medium">Eingang am</th>
                      <th className="px-5 py-3 font-medium">Zahlungsreferenz</th>
                      <th className="px-5 py-3 text-right font-medium">Betrag</th>
                      <th className="px-5 py-3 text-right font-medium">Aktion</th>
                    </tr>
                  </thead>
                  <tbody>
                    {veranstaltung.anzahlungen.map((anzahlung) => (
                      <tr
                        key={anzahlung.id}
                        className="border-b border-line/70 transition last:border-0 hover:bg-surface-muted/50"
                      >
                        <td className="px-5 py-3.5 tabular-nums text-ink-soft">{formatDate(anzahlung.eingangAm)}</td>
                        <td className="px-5 py-3.5 text-ink-soft">{anzahlung.notiz ?? "—"}</td>
                        <td className="px-5 py-3.5 text-right tabular-nums text-ink">
                          <span className="inline-flex items-center justify-end gap-2">
                            {formatCents(anzahlung.betragCent)}
                            {istZukunftsDatum(anzahlung.eingangAm, heute) ? (
                              <Badge tone="warning">Noch nicht angerechnet</Badge>
                            ) : null}
                          </span>
                        </td>
                        <td className="px-5 py-3.5">
                          <div className="flex items-center justify-end gap-2">
                            <Link
                              href={`/anzahlungen/${anzahlung.id}/bearbeiten`}
                              className="btn btn-ghost px-2 py-1 text-xs"
                              aria-label={`Zahlungseingang über ${formatCents(anzahlung.betragCent)} bearbeiten`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Bearbeiten
                            </Link>
                            <DeleteButton
                              action={deleteAnzahlung}
                              id={anzahlung.id}
                              label="Löschen"
                              message="Diesen Zahlungseingang wirklich löschen? Die Löschung wird in der Anzahlungshistorie dokumentiert."
                            />
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <div className="flex justify-end border-t border-line px-5 py-3">
                <Link href={`/veranstaltungen/${veranstaltung.id}/anzahlungen/neu`} className="btn btn-secondary">
                  <Plus className="h-4 w-4" />
                  Weitere Zahlung erfassen
                </Link>
              </div>
              </>
            )}

            {veranstaltung.anzahlungEreignisse.length > 0 ? (
              <div className="border-t border-line bg-surface-muted/30 px-5 py-4">
                <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wide text-muted">
                  <Receipt className="h-3.5 w-3.5" />
                  Anzahlungshistorie
                </p>
                <ul className="mt-3 space-y-2">
                  {veranstaltung.anzahlungEreignisse.map((ereignis) => (
                    <li key={ereignis.id} className="flex flex-wrap items-center justify-between gap-2 text-xs text-ink-soft">
                      <span>
                        <span className="font-medium text-ink">{AKTION_LABEL[ereignis.aktion] ?? ereignis.aktion}</span>
                        {ereignis.aktion === "KORRIGIERT"
                          ? `: ${formatCents(ereignis.betragVorherCent)} → ${formatCents(ereignis.betragNachherCent)}`
                          : ereignis.aktion === "GELOESCHT"
                            ? `: ${formatCents(ereignis.betragVorherCent)}`
                            : `: ${formatCents(ereignis.betragNachherCent)}`}
                        {ereignis.notiz ? ` · ${ereignis.notiz}` : ""}
                      </span>
                      <span className="tabular-nums text-muted">{formatDateTime(ereignis.zeitpunkt)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}
          </Card>
        </>
      ) : null}

      {tab === "buchungen" ? (
        <>
          <VendorCutoffOverview
            veranstaltungId={veranstaltung.id}
            datum={veranstaltung.datum}
            uebersicht={cutoffUebersicht}
          />

          <BudgetOverview uebersicht={budget} freigaben={freigaben} />

          <Card className="mt-6 overflow-hidden">
            <CardHeader
              title="Dienstleister & Buchungen"
              description="Unverbindliche Anfragen als Prognose und verbindlich bestätigte Buchungen getrennt."
              actions={
                <Link href={`/veranstaltungen/${veranstaltung.id}/dienstleister/neu`} className="btn btn-primary">
                  <Plus className="h-4 w-4" />
                  Anfrage erfassen
                </Link>
              }
            />
            {veranstaltung.buchungen.length === 0 ? (
              <p className="p-5 text-sm text-ink-soft">
                Noch keine Dienstleister angefragt. Erfassen Sie eine unverbindliche Anfrage, um hier den Überblick zu
                behalten.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-sm">
                  <thead>
                    <tr className="border-b border-line text-left text-xs uppercase tracking-wide text-muted">
                      <th className="px-5 py-3 font-medium">Dienstleister</th>
                      <th className="px-5 py-3 font-medium">Leistung</th>
                      <th className="px-5 py-3 font-medium">Status</th>
                      <th className="px-5 py-3 text-right font-medium">Geplante Kosten</th>
                      <th className="px-5 py-3 text-right font-medium">Bestätigte Kosten</th>
                      <th className="px-5 py-3 text-right font-medium">Aktion</th>
                    </tr>
                  </thead>
                  <tbody>
                    {veranstaltung.buchungen.map((buchung) => (
                      <tr
                        key={buchung.id}
                        className="border-b border-line/70 transition last:border-0 hover:bg-surface-muted/50"
                      >
                        <td className="px-5 py-3.5">
                          <Link
                            href={`/dienstleister/${buchung.dienstleister.id}`}
                            className="font-medium text-ink hover:text-brand-strong"
                          >
                            {buchung.dienstleister.firma}
                          </Link>
                        </td>
                        <td className="px-5 py-3.5 text-ink-soft">{buchung.leistung}</td>
                        <td className="px-5 py-3.5">
                          <Badge tone={optionTone(BUCHUNGSSTATUS, buchung.status)}>
                            {optionLabel(BUCHUNGSSTATUS, buchung.status)}
                          </Badge>
                        </td>
                        <td className="px-5 py-3.5 text-right tabular-nums text-ink-soft">
                          {formatCents(buchung.geplantCent)}
                        </td>
                        <td className="px-5 py-3.5 text-right tabular-nums text-ink">
                          {buchung.status === "BESTAETIGT"
                            ? formatCents(
                                effektiveBuchungskostenCent(
                                  buchung.bestaetigtCent,
                                  buchung.vertraege.flatMap((vertrag) => vertrag.nachtraege),
                                ),
                              )
                            : "—"}
                        </td>
                        <td className="px-5 py-3.5 text-right">
                          <div className="flex items-center justify-end gap-1">
                            <Link
                              href={`/rechnungen/neu?veranstaltungId=${veranstaltung.id}&buchungId=${buchung.id}`}
                              className="btn btn-ghost px-2 py-1 text-xs"
                            >
                              <Receipt className="h-3.5 w-3.5" />
                              Rechnung
                            </Link>
                            <Link
                              href={`/buchungen/${buchung.id}/bearbeiten`}
                              className="btn btn-ghost px-2 py-1 text-xs"
                              aria-label={`Buchung für ${buchung.dienstleister.firma} bearbeiten`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              Bearbeiten
                            </Link>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Card>
        </>
      ) : null}

      {tab === "aufgaben" ? (
        <AufgabenDetailBereich
          veranstaltungId={veranstaltung.id}
          veranstaltungBezeichnung={veranstaltung.bezeichnung}
          aufgaben={veranstaltung.aufgaben}
        />
      ) : null}

      {tab === "termine" ? (
        <TermineDetailBereich
          veranstaltungId={veranstaltung.id}
          veranstaltungBezeichnung={veranstaltung.bezeichnung}
          termine={veranstaltung.termine}
          ueberschneidungen={ueberschneidungen}
        />
      ) : null}

      {tab === "aenderungen" ? (
        <AenderungBereich
          veranstaltungId={veranstaltung.id}
          gruppen={aenderungsverlauf}
          buchungen={buchungOptionen}
          zurueck={tabHref("aenderungen")}
        />
      ) : null}

      {tab === "stornierung" ? (
        <StornoProzessBereich
          veranstaltungId={veranstaltung.id}
          veranstaltungsstatus={veranstaltung.veranstaltungsstatus}
          prozess={stornoProzess}
          buchungen={positionBuchungen}
          rechnungen={positionRechnungen}
          vertraegeByBuchung={vertraegeByBuchung}
          zurueck={tabHref("stornierung")}
        />
      ) : null}

      {tab === "vertraege" ? <VertraegeDetailBereich veranstaltungId={veranstaltung.id} /> : null}
      {tab === "finanzen" ? (
        <FinanzenDetailBereich
          veranstaltungId={veranstaltung.id}
          uebersicht={finanz}
          br05={br05}
          rechnungen={rechnungZeilen}
        />
      ) : null}
    </div>
  );
}

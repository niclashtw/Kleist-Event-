import Link from "next/link";
import { Pencil } from "lucide-react";
import { Badge, cn } from "@/components/ui";
import { DeleteButton } from "@/components/delete-button";
import { AufgabeCheckbox } from "@/components/aufgabe-checkbox";
import { deleteAufgabe, erledigeAufgabe, oeffneAufgabe } from "@/app/aufgaben/actions";
import {
  faelligkeitBadge,
  kategorisiereFaelligkeit,
  type AufgabeKurz,
} from "@/lib/aufgaben";
import { formatDate } from "@/lib/format";

export type AufgabeAnzeige = AufgabeKurz & {
  veranstaltung?: { id: string; bezeichnung: string };
};

/**
 * Gemeinsame Aufgabenliste fuer die Veranstaltungsdetailseite, die zentrale Uebersicht und
 * das Dashboard. Direktes Abhaken (Checkbox), Bearbeiten (eigene Seite) und Loeschen (mit
 * Bestaetigung). Die kompakte Variante ("compact") wird auf dem Dashboard genutzt: eine
 * Zeile pro Aufgabe, ohne Beschreibung und ohne Bearbeiten/Loeschen, aber mit demselben
 * direkten Abhaken ueber die bestehenden Server Actions.
 */
export function AufgabenListe({
  aufgaben,
  zurueck,
  zeigeVeranstaltung = false,
  heute,
  variant = "full",
}: {
  aufgaben: AufgabeAnzeige[];
  zurueck: string;
  zeigeVeranstaltung?: boolean;
  heute: Date;
  variant?: "full" | "compact";
}) {
  if (variant === "compact") {
    return (
      <ul className="divide-y divide-line">
        {aufgaben.map((aufgabe) => {
          const kategorie = kategorisiereFaelligkeit(aufgabe, heute);
          const badge = faelligkeitBadge(kategorie);
          return (
            <li key={aufgabe.id} className="flex items-center gap-3 px-3.5 py-2.5">
              <AufgabeCheckbox
                id={aufgabe.id}
                erledigt={aufgabe.erledigt}
                zurueck={zurueck}
                action={aufgabe.erledigt ? oeffneAufgabe : erledigeAufgabe}
              />
              <div className="min-w-0 flex-1">
                <p className={cn("truncate text-sm font-medium", aufgabe.erledigt ? "text-muted line-through" : "text-ink")}>
                  {aufgabe.bezeichnung}
                </p>
                <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-muted">
                  {zeigeVeranstaltung && aufgabe.veranstaltung ? (
                    <Link
                      href={`/veranstaltungen/${aufgabe.veranstaltung.id}`}
                      className="max-w-[12rem] truncate font-medium text-brand-strong hover:underline"
                    >
                      {aufgabe.veranstaltung.bezeichnung}
                    </Link>
                  ) : null}
                  {aufgabe.faelligkeit ? (
                    <span className="tabular-nums">Fällig: {formatDate(aufgabe.faelligkeit)}</span>
                  ) : (
                    <span>Ohne Fälligkeit</span>
                  )}
                </div>
              </div>
              {badge ? <Badge tone={badge.tone}>{badge.label}</Badge> : null}
            </li>
          );
        })}
      </ul>
    );
  }

  return (
    <ul className="divide-y divide-line">
      {aufgaben.map((aufgabe) => {
        const kategorie = kategorisiereFaelligkeit(aufgabe, heute);
        const badge = faelligkeitBadge(kategorie);
        const bearbeitenHref = `/aufgaben/${aufgabe.id}/bearbeiten?zurueck=${encodeURIComponent(zurueck)}`;

        return (
          <li key={aufgabe.id} className="flex items-start gap-3 px-5 py-4">
            <AufgabeCheckbox
              id={aufgabe.id}
              erledigt={aufgabe.erledigt}
              zurueck={zurueck}
              action={aufgabe.erledigt ? oeffneAufgabe : erledigeAufgabe}
            />

            <div className="min-w-0 flex-1">
              <p
                className={cn(
                  "text-sm font-medium",
                  aufgabe.erledigt ? "text-muted line-through" : "text-ink",
                )}
              >
                {aufgabe.bezeichnung}
              </p>
              {aufgabe.beschreibung ? (
                <p className="mt-1 whitespace-pre-line text-sm text-ink-soft">{aufgabe.beschreibung}</p>
              ) : null}

              <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-muted">
                {zeigeVeranstaltung && aufgabe.veranstaltung ? (
                  <Link
                    href={`/veranstaltungen/${aufgabe.veranstaltung.id}`}
                    className="font-medium text-brand-strong hover:underline"
                  >
                    {aufgabe.veranstaltung.bezeichnung}
                  </Link>
                ) : null}
                {aufgabe.faelligkeit ? (
                  <span className="tabular-nums">Fällig: {formatDate(aufgabe.faelligkeit)}</span>
                ) : (
                  <span>Ohne Fälligkeit</span>
                )}
                {badge ? <Badge tone={badge.tone}>{badge.label}</Badge> : null}
                {aufgabe.erledigt && aufgabe.erledigtAm ? (
                  <span className="tabular-nums">Erledigt: {formatDate(aufgabe.erledigtAm)}</span>
                ) : null}
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              <Link
                href={bearbeitenHref}
                className="btn btn-ghost px-2 py-1 text-xs"
                aria-label={`Aufgabe „${aufgabe.bezeichnung}“ bearbeiten`}
              >
                <Pencil className="h-3.5 w-3.5" />
                Bearbeiten
              </Link>
              <DeleteButton
                action={deleteAufgabe}
                id={aufgabe.id}
                message={`Aufgabe „${aufgabe.bezeichnung}“ wirklich löschen?`}
                label="Löschen"
                extraFelder={{ zurueck }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

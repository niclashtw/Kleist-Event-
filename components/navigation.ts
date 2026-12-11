import {
  CalendarClock,
  CalendarDays,
  FileSignature,
  LayoutDashboard,
  ListChecks,
  Receipt,
  Truck,
  Users,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon };
export type NavGroup = { label: string; items: NavItem[] };

/**
 * Navigationsstruktur mit thematischen Gruppen. Die Gruppierung ist rein visuell –
 * es werden keine neuen oder funktionslosen Punkte angelegt. Fuer die spaeteren
 * Bereiche Vertraege/Rechnungen (F-008/F-009) ist die Struktur vorbereitet: Es genuegt,
 * der Liste eine weitere Gruppe mit Eintraegen hinzuzufuegen.
 */
export const navigationGroups: NavGroup[] = [
  {
    label: "Arbeit",
    items: [{ href: "/", label: "Übersicht", icon: LayoutDashboard }],
  },
  {
    label: "Planung",
    items: [
      { href: "/veranstaltungen", label: "Veranstaltungen", icon: CalendarDays },
      { href: "/termine", label: "Termine", icon: CalendarClock },
      { href: "/aufgaben", label: "Aufgaben", icon: ListChecks },
    ],
  },
  {
    label: "Kontakte",
    items: [
      { href: "/kunden", label: "Kunden", icon: Users },
      { href: "/dienstleister", label: "Dienstleister", icon: Truck },
    ],
  },
  {
    label: "Verwaltung",
    items: [
      { href: "/vertraege", label: "Verträge", icon: FileSignature },
      { href: "/rechnungen", label: "Rechnungen", icon: Receipt },
    ],
  },
];

export const navigation: NavItem[] = navigationGroups.flatMap((group) => group.items);

export function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

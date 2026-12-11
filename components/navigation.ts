import {
  CalendarClock,
  CalendarDays,
  LayoutDashboard,
  ListChecks,
  Truck,
  Users,
  type LucideIcon,
} from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon };

export const navigation: NavItem[] = [
  { href: "/", label: "Übersicht", icon: LayoutDashboard },
  { href: "/termine", label: "Termine", icon: CalendarClock },
  { href: "/aufgaben", label: "Aufgaben", icon: ListChecks },
  { href: "/veranstaltungen", label: "Veranstaltungen", icon: CalendarDays },
  { href: "/kunden", label: "Kunden", icon: Users },
  { href: "/dienstleister", label: "Dienstleister", icon: Truck },
];

export function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

import { CalendarDays, LayoutDashboard, Users, type LucideIcon } from "lucide-react";

export type NavItem = { href: string; label: string; icon: LucideIcon };

export const navigation: NavItem[] = [
  { href: "/", label: "Übersicht", icon: LayoutDashboard },
  { href: "/veranstaltungen", label: "Veranstaltungen", icon: CalendarDays },
  { href: "/kunden", label: "Kunden", icon: Users },
];

export function isActive(pathname: string, href: string): boolean {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}

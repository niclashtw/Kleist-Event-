"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/components/ui";
import { isActive, navigationGroups } from "@/components/navigation";

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="sticky top-3 ml-3 hidden h-[calc(100vh-1.5rem)] w-64 shrink-0 flex-col overflow-y-auto rounded-3xl bg-sidebar px-4 py-6 lg:flex">
      <Link href="/" className="mb-8 flex items-center gap-3 px-2">
        <span className="flex h-10 w-10 items-center justify-center rounded-2xl bg-brand text-white shadow-lg shadow-brand/20">
          <span aria-hidden className="font-display text-lg font-semibold">K</span>
        </span>
        <span className="flex flex-col leading-tight">
          <span className="font-display text-base font-semibold text-white">Kleist Event</span>
          <span className="text-xs text-sidebar-muted">Eventagentur</span>
        </span>
      </Link>

      <nav className="flex flex-1 flex-col gap-6">
        {navigationGroups.map((group) => (
          <div key={group.label}>
            <p className="mb-2 px-3 text-[11px] font-semibold uppercase tracking-[0.16em] text-sidebar-muted/70">
              {group.label}
            </p>
            <div className="flex flex-col gap-1">
              {group.items.map((item) => {
                const active = isActive(pathname, item.href);
                const Icon = item.icon;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn("nav-link", active ? "nav-link-active" : "nav-link-idle")}
                  >
                    <Icon className={cn("h-4 w-4", active && "text-brand")} strokeWidth={2} />
                    {item.label}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </nav>

      <div className="mt-6 rounded-2xl bg-sidebar-elevated px-4 py-3 text-xs text-sidebar-muted">
        <p className="font-semibold text-white">Version 1</p>
        <p className="mt-0.5">Nur Sabine Kleist als Nutzerin.</p>
      </div>
    </aside>
  );
}

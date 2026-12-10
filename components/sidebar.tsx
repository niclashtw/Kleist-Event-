"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/components/ui";
import { isActive, navigation } from "@/components/navigation";

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="sticky top-0 hidden h-screen w-64 shrink-0 flex-col border-r border-line bg-surface/80 px-4 py-6 backdrop-blur lg:flex">
      <Link href="/" className="mb-8 flex items-center gap-3 px-2">
        <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-accent text-white shadow-sm">
          <span aria-hidden className="font-display text-lg font-semibold">K</span>
        </span>
        <span className="flex flex-col leading-tight">
          <span className="font-display text-lg font-semibold text-ink">Kleist Event</span>
          <span className="text-xs text-muted">Eventmanagement</span>
        </span>
      </Link>

      <nav className="flex flex-col gap-1">
        {navigation.map((item) => {
          const active = isActive(pathname, item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition",
                active ? "bg-accent-soft text-accent-strong" : "text-ink-soft hover:bg-surface-muted",
              )}
            >
              <Icon className="h-4 w-4" strokeWidth={2} />
              {item.label}
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto rounded-xl bg-surface-muted px-4 py-3 text-xs text-ink-soft">
        <p className="font-medium text-ink">Version 1</p>
        <p className="mt-0.5">Nur Sabine Kleist als Nutzerin.</p>
      </div>
    </aside>
  );
}

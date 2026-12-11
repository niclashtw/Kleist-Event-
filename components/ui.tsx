import type { ReactNode } from "react";
import Link from "next/link";
import { Star } from "lucide-react";
import type { LucideIcon } from "lucide-react";
import type { BadgeTone } from "@/lib/options";

export function cn(...classes: Array<string | false | null | undefined>): string {
  return classes.filter(Boolean).join(" ");
}

const toneClasses: Record<BadgeTone, string> = {
  neutral: "bg-surface-muted text-ink-soft border-line",
  info: "bg-info-soft text-info-ink border-info-line",
  success: "bg-ok-soft text-ok-ink border-ok-line",
  warning: "bg-warn-soft text-warn-ink border-warn-line",
  danger: "bg-danger-soft text-danger-ink border-danger-line",
  accent: "bg-brand-soft text-brand-strong border-brand/25",
};

export function Badge({ children, tone = "neutral" }: { children: ReactNode; tone?: BadgeTone }) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
        toneClasses[tone],
      )}
    >
      {children}
    </span>
  );
}

export function Zuverlaessigkeit({ wert }: { wert: number | null | undefined }) {
  if (!wert) {
    return <span className="text-xs text-muted">Nicht bewertet</span>;
  }
  return (
    <span className="inline-flex items-center gap-0.5" title={`${wert} von 5`}>
      {[1, 2, 3, 4, 5].map((stufe) => (
        <Star
          key={stufe}
          className={cn("h-3.5 w-3.5", stufe <= wert ? "fill-[#e0b23c] text-[#e0b23c]" : "text-line-strong")}
        />
      ))}
      <span className="ml-1 text-xs tabular-nums text-ink-soft">{wert}/5</span>
    </span>
  );
}

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <header className="mb-7 flex flex-wrap items-end justify-between gap-4">
      <div className="max-w-2xl">
        {eyebrow ? (
          <p className="mb-2 flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-brand">
            <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-brand" />
            {eyebrow}
          </p>
        ) : null}
        <h1 className="font-display text-[1.9rem] font-semibold leading-tight tracking-tight text-ink sm:text-4xl">
          {title}
        </h1>
        {description ? <div className="mt-2.5 text-sm leading-relaxed text-ink-soft">{description}</div> : null}
      </div>
      {actions ? <div className="flex flex-wrap items-center gap-2">{actions}</div> : null}
    </header>
  );
}

export function Card({
  children,
  className,
  as: Tag = "div",
  testId,
}: {
  children: ReactNode;
  className?: string;
  as?: "div" | "section" | "article";
  testId?: string;
}) {
  return (
    <Tag className={cn("card", className)} data-testid={testId}>
      {children}
    </Tag>
  );
}

export function CardHeader({
  title,
  description,
  actions,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-wrap items-start justify-between gap-3 border-b border-line px-5 py-4">
      <div className="min-w-0">
        <h2 className="font-display text-base font-semibold tracking-tight text-ink">{title}</h2>
        {description ? <p className="mt-0.5 text-sm text-ink-soft">{description}</p> : null}
      </div>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export function SectionHeading({
  title,
  description,
  actions,
  icon: Icon,
}: {
  title: ReactNode;
  description?: ReactNode;
  actions?: ReactNode;
  icon?: LucideIcon;
}) {
  return (
    <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
      <div className="flex items-center gap-2.5">
        {Icon ? (
          <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-soft text-brand-strong">
            <Icon className="h-4 w-4" />
          </span>
        ) : null}
        <div>
          <h2 className="font-display text-lg font-semibold tracking-tight text-ink">{title}</h2>
          {description ? <p className="text-xs text-muted">{description}</p> : null}
        </div>
      </div>
      {actions ? <div className="flex items-center gap-2">{actions}</div> : null}
    </div>
  );
}

export type StatTone = "plain" | "rose" | "gelb" | "salbei" | "hellblau" | "lavendel" | "apricot";

const statToneClasses: Record<StatTone, { card: string; chip: string }> = {
  plain: { card: "bg-surface", chip: "bg-surface-muted text-ink-soft" },
  rose: { card: "bg-rose-soft border-rose/30", chip: "bg-white/70 text-rose-strong" },
  gelb: { card: "bg-gelb-soft border-gelb/40", chip: "bg-white/70 text-gelb-strong" },
  salbei: { card: "bg-salbei-soft border-salbei/40", chip: "bg-white/70 text-salbei-strong" },
  hellblau: { card: "bg-hellblau-soft border-hellblau/40", chip: "bg-white/70 text-hellblau-strong" },
  lavendel: { card: "bg-lavendel-soft border-lavendel/40", chip: "bg-white/70 text-lavendel-strong" },
  apricot: { card: "bg-apricot-soft border-apricot/40", chip: "bg-white/70 text-apricot-strong" },
};

export function StatCard({
  label,
  value,
  hint,
  testId,
  tone = "plain",
  icon: Icon,
  emphasis = false,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  testId?: string;
  tone?: StatTone;
  icon?: LucideIcon;
  emphasis?: boolean;
}) {
  const toneClass = statToneClasses[tone];
  return (
    <div
      data-testid={testId}
      className={cn(
        "flex flex-col justify-between rounded-[var(--radius-card)] border border-line p-4 sm:p-5",
        toneClass.card,
        emphasis && "sm:p-5",
      )}
    >
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-semibold uppercase tracking-wide text-ink-soft/80">{label}</p>
        {Icon ? (
          <span className={cn("flex h-8 w-8 items-center justify-center rounded-lg", toneClass.chip)}>
            <Icon className="h-4 w-4" />
          </span>
        ) : null}
      </div>
      <p
        className={cn(
          "mt-3 font-display font-semibold tracking-tight tabular-nums text-ink",
          emphasis ? "text-3xl sm:text-4xl" : "text-2xl sm:text-3xl",
        )}
      >
        {value}
      </p>
      {hint ? <p className="mt-1.5 text-xs text-ink-soft">{hint}</p> : null}
    </div>
  );
}

export function EmptyState({
  title,
  description,
  action,
  icon: Icon,
}: {
  title: string;
  description?: ReactNode;
  action?: ReactNode;
  icon?: LucideIcon;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-[var(--radius-card)] border border-dashed border-line-strong bg-surface-inset px-6 py-12 text-center">
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-2xl bg-brand-soft text-brand-strong">
        {Icon ? <Icon className="h-5 w-5" /> : <span aria-hidden className="font-display text-xl">✦</span>}
      </div>
      <h3 className="font-display text-base font-semibold text-ink">{title}</h3>
      {description ? <p className="mt-1.5 max-w-md text-sm text-ink-soft">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}

export function ProgressBar({ value, tone = "brand" }: { value: number; tone?: "brand" | "ok" | "warn" | "danger" }) {
  const colors: Record<string, string> = {
    brand: "bg-brand",
    ok: "bg-ok-ink",
    warn: "bg-warn-ink",
    danger: "bg-danger-ink",
  };
  const width = Math.min(100, Math.max(0, value));
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-canvas-deep">
      <div className={cn("h-full rounded-full transition-all", colors[tone])} style={{ width: `${width}%` }} />
    </div>
  );
}

export function Field({
  label,
  htmlFor,
  required,
  error,
  hint,
  children,
  className,
}: {
  label: string;
  htmlFor: string;
  required?: boolean;
  error?: string;
  hint?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col", className)}>
      <label htmlFor={htmlFor} className="label">
        {label}
        {required ? <span className="ml-1 text-brand">*</span> : null}
      </label>
      {children}
      {error ? (
        <p className="mt-1.5 text-xs font-medium text-danger-ink" role="alert">
          {error}
        </p>
      ) : hint ? (
        <p className="mt-1.5 text-xs text-muted">{hint}</p>
      ) : null}
    </div>
  );
}

export function DetailItem({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</dt>
      <dd className="mt-1 text-sm text-ink">{children}</dd>
    </div>
  );
}

export type TabItem = { href: string; label: string; count?: number };

/** Linkbasierte Tab-Navigation (server-gerendert, ohne Client-State). */
export function PageTabs({ items, active }: { items: TabItem[]; active: string }) {
  return (
    <div className="mb-6 flex flex-wrap gap-1 rounded-2xl border border-line bg-surface p-1.5">
      {items.map((item) => {
        const isActive = item.href === active;
        return (
          <Link
            key={item.href}
            href={item.href}
            aria-current={isActive ? "page" : undefined}
            className={cn(
              "inline-flex items-center gap-2 rounded-xl px-3.5 py-2 text-sm font-semibold transition",
              isActive ? "bg-accent text-ink-invert" : "text-ink-soft hover:bg-surface-muted",
            )}
          >
            {item.label}
            {typeof item.count === "number" ? (
              <span
                className={cn(
                  "rounded-full px-1.5 py-0.5 text-[11px] tabular-nums",
                  isActive ? "bg-white/20 text-ink-invert" : "bg-surface-muted text-ink-soft",
                )}
              >
                {item.count}
              </span>
            ) : null}
          </Link>
        );
      })}
    </div>
  );
}

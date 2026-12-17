import type { ReactNode } from "react";
import { Chip, type ChipColor } from "@/components/base/badges/chip";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { cx } from "@/utils/cx";

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="m-0 text-title-1-medium text-text-primary">{title}</h1>
        {description && <p className="m-0 mt-1 max-w-[60ch] text-body-regular text-text-secondary">{description}</p>}
      </div>
      {actions}
    </div>
  );
}

export function Card({ title, aside, children, className }: { title?: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={cx("adm-card rounded-3xl border border-border-button-default bg-background-primary-default", className)}>
      {title && (
        <header className="adm-card-head flex items-baseline justify-between gap-3 px-5 pt-4">
          <h2 className="adm-card-title m-0 text-headline-semibold text-text-primary">{title}</h2>
          {aside}
        </header>
      )}
      {children}
    </section>
  );
}

const TONE: Record<string, { color: ChipColor; label?: string }> = {
  new: { color: "orange" },
  contacted: { color: "blue" },
  forwarded: { color: "purple" },
  confirmed: { color: "lime" },
  cancelled: { color: "gray" },
  on: { color: "lime", label: "On" },
  off: { color: "gray", label: "Off" },
  owner: { color: "orange" },
  editor: { color: "blue" },
};

/** Status, role or on/off as a tinted chip. The text always says it; colour only reinforces. */
export function Badge({ tone, children }: { tone: string; children?: ReactNode }) {
  const t = TONE[tone] ?? { color: "neutral" as const };
  return (
    <Chip variant="caption" color={t.color} className="capitalize">
      {children ?? t.label ?? tone}
    </Chip>
  );
}

/** The page's own shapes (KPI strip, then two cards) so nothing jumps when data arrives. */
export const LOADING = (
  <div aria-busy="true" role="status">
    <span className="sr-only">Loading…</span>
    <Skeleton className="mb-4 h-[84px] w-full rounded-3xl" />
    <div className="grid gap-4 lg:grid-cols-2">
      <Skeleton className="h-[260px] w-full rounded-3xl" />
      <Skeleton className="h-[260px] w-full rounded-3xl" />
    </div>
  </div>
);

export { formatStamp } from "@/lib/booking/format";

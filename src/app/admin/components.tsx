import type { ReactNode } from "react";

export function PageHeader({ title, description, actions }: { title: string; description?: string; actions?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="m-0 text-[26px] leading-tight">{title}</h1>
        {description && <p className="m-0 mt-1 max-w-[60ch] text-ink-700">{description}</p>}
      </div>
      {actions}
    </div>
  );
}

export function Card({ title, aside, children, className = "" }: { title?: string; aside?: ReactNode; children: ReactNode; className?: string }) {
  return (
    <section className={`adm-card ${className}`}>
      {title && (
        <header className="adm-card-head">
          <h2 className="adm-card-title">{title}</h2>
          {aside}
        </header>
      )}
      {children}
    </section>
  );
}

const TONE_LABEL: Record<string, string> = { on: "On", off: "Off" };

/** Status, role or on/off as a tinted pill. The text always says it; colour only reinforces. */
export function Badge({ tone, children }: { tone: string; children?: ReactNode }) {
  return (
    <span className="adm-badge" data-tone={tone}>
      {children ?? TONE_LABEL[tone] ?? tone}
    </span>
  );
}

/** Skeleton Loader: the page's own shapes (KPI strip, then two cards) so nothing jumps when data arrives. aria-busy + text status for assistive tech. */
export const LOADING = (
  <div aria-busy="true" role="status">
    <span className="sr-only">Loading…</span>
    <div className="adm-skel mb-4 h-[84px]" />
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="adm-skel h-[260px]" />
      <div className="adm-skel h-[260px]" />
    </div>
  </div>
);

export { formatStamp } from "@/lib/booking/format";

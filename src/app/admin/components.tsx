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

export const LOADING = <p className="m-0 p-6 text-ink-700">Loading…</p>;

export const formatStamp = (iso: string) => `${iso.slice(0, 10)} ${iso.slice(11, 16)} UTC`;

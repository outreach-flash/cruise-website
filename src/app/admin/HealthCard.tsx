import type { CSSProperties } from "react";
import Link from "next/link";
import { RiErrorWarningFill } from "@remixicon/react";
import { Card } from "./components";

export type HealthItem = { slug: string; title: string; warnings: string[] };

/**
 * BoardUI's Important Alerts card, adapted: one row per experience that needs a look,
 * amber (a warning, not an alarm), each row links to the fix. Rendered as a plain admin Card list.
 */
export function HealthCard({ items, total }: { items: HealthItem[]; total: number }) {
  return (
    <Card
      title="Experience health"
      aside={<span className="text-caption-1-medium text-text-secondary tabular-nums">{items.length ? `${items.length} to check` : "All good"}</span>}
    >
      {items.length === 0 ? (
        <p className="m-0 px-5 py-4 text-body-regular text-text-secondary">All {total} experiences are live and bookable.</p>
      ) : (
        <ul className="m-0 mt-2 list-none divide-y divide-separator-border border-t border-separator-border p-0">
          {items.map((x, i) => (
            <li key={x.slug} className="adm-rise" style={{ "--i": i } as CSSProperties}>
              <Link
                href={`/admin/experiences/${x.slug}`}
                className="group flex items-center gap-3 px-5 py-3 outline-none transition-colors duration-150 hover:bg-background-secondary-hover focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-border-focus-ring"
              >
                <RiErrorWarningFill className="size-4 shrink-0 text-status-orange-text" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block text-body-medium text-text-primary">{x.title}</span>
                  <span className="block truncate text-body-2-regular text-text-secondary">{x.warnings.join(" · ")}</span>
                </span>
                <span className="shrink-0 text-body-medium text-text-secondary group-hover:text-text-primary">Fix</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}

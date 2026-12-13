"use client";

import { RiCalendarEventLine, RiInboxLine, RiLineChartLine, RiSailboatLine, RiErrorWarningLine } from "@remixicon/react";
import { StatCards, type Stat, type StatTone } from "@/components/application/dashboard/stat-cards";
import { RollNumber } from "./RollNumber";

const ICONS = { inbox: RiInboxLine, trend: RiLineChartLine, trips: RiCalendarEventLine, live: RiSailboatLine, check: RiErrorWarningLine };

export type Kpi = {
  icon: keyof typeof ICONS;
  label: string;
  value: number;
  suffix?: string;
  caption: string;
  delta: string;
  deltaColor: Stat["deltaColor"];
  trend?: Stat["trend"];
  tone?: StatTone;
  href?: string;
};

/** BoardUI stat cards; icons resolve here because components can't cross the server boundary. Values roll up from 0. */
export function Kpis({ items }: { items: Kpi[] }) {
  const stats: Stat[] = items.map(({ icon, value, suffix, ...k }) => ({
    ...k,
    icon: ICONS[icon],
    value: (
      <>
        <RollNumber value={value} />
        {suffix && <span className="text-title-3-medium text-text-tertiary">{suffix}</span>}
      </>
    ),
  }));
  return <StatCards variant="footer" stats={stats} columns={items.length >= 4 ? 4 : 2} className="mb-4" />;
}

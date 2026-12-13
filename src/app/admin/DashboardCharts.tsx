"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { formatDate } from "@/lib/booking/format";
import { type BookingEvent, type RangeKey, countByBucket, inRange, resolveRange, tally } from "@/lib/admin/booking-stats";

// MUI's emotion styles are client-only here, so the chart code never runs on the server.
const Charts = dynamic(() => import("./DashboardChartsMui"), {
  ssr: false,
  loading: () => <div className="h-[300px] animate-pulse rounded-lg bg-paper" aria-hidden="true" />,
});

const RANGES: { key: RangeKey; label: string }[] = [
  { key: "today", label: "Today" },
  { key: "7d", label: "7 days" },
  { key: "30d", label: "30 days" },
  { key: "12m", label: "12 months" },
  { key: "custom", label: "Custom" },
];

export type DashboardProps = {
  events: BookingEvent[];
  today: string;
  experiences: { slug: string; title: string }[];
};

export function DashboardCharts({ events, today, experiences }: DashboardProps) {
  const [key, setKey] = useState<RangeKey>("30d");
  const [custom, setCustom] = useState({ from: today.slice(0, 8) + "01", to: today });
  const range = useMemo(() => resolveRange(key, today, custom), [key, today, custom]);
  const series = useMemo(() => countByBucket(events, range), [events, range]);
  const hits = useMemo(() => inRange(events, range), [events, range]);
  const byStatus = useMemo(() => tally(hits, (e) => e.s), [hits]);
  const byExperience = useMemo(() => tally(hits, (e) => e.e), [hits]);

  return (
    <div className="grid gap-4">
      <div className="adm-card">
        <div className="adm-card-head flex-wrap">
          <div>
            <h2 className="adm-card-title">Booking requests received</h2>
            <p className="m-0 mt-1 text-[13px] text-ink-700" aria-live="polite">
              <strong className="adm-tnum text-[22px] text-ink-950">{series.total}</strong>{" "}
              {series.total === 1 ? "request" : "requests"} · {range.from === range.to ? formatDate(range.from) : `${formatDate(range.from)} to ${formatDate(range.to)}`}
            </p>
          </div>
          <div role="group" aria-label="Time range" className="flex flex-wrap gap-1 rounded-lg border border-mist bg-paper p-1">
            {RANGES.map((r) => (
              <button
                key={r.key}
                type="button"
                onClick={() => setKey(r.key)}
                aria-pressed={key === r.key}
                className="min-h-8 rounded-md px-3 text-[13px] font-bold text-ink-700 transition-colors hover:text-ink-950 aria-pressed:bg-white aria-pressed:text-ink-950 aria-pressed:shadow-sm"
              >
                {r.label}
              </button>
            ))}
          </div>
        </div>
        <div className="adm-card-body">
          <Charts view="time" range={range} series={series} custom={key === "custom" ? custom : null} onCustom={setCustom} today={today} />
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className="adm-card">
          <div className="adm-card-head">
            <h2 className="adm-card-title">By experience</h2>
          </div>
          <div className="adm-card-body">
            {hits.length === 0 ? (
              <Empty />
            ) : (
              <Charts
                key={`x${range.from}|${range.to}`}
                view="experience"
                rows={experiences.map((x) => ({ label: x.title, value: byExperience.get(x.slug) ?? 0 }))}
              />
            )}
          </div>
        </div>
        <div className="adm-card">
          <div className="adm-card-head">
            <h2 className="adm-card-title">By status</h2>
          </div>
          <div className="adm-card-body">
            {hits.length === 0 ? (
              <Empty />
            ) : (
              <Charts
                key={`s${range.from}|${range.to}`}
                view="status"
                rows={(["new", "contacted", "confirmed", "cancelled"] as const).map((s) => ({ label: s[0].toUpperCase() + s.slice(1), value: byStatus.get(s) ?? 0, status: s }))}
              />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

const Empty = () => <p className="m-0 grid h-[200px] place-items-center text-ink-700">No requests in this period.</p>;

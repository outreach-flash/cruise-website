"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import { SegmentedControl, SegmentedControlItem } from "@/components/base/segmented-control/segmented-control";
import { Skeleton } from "@/components/base/skeleton/skeleton";
import { BOOKING_STATUSES } from "@/db/schema";
import { formatDate } from "@/lib/booking/format";
import { Card } from "./components";
import { type BookingEvent, type RangeKey, countByBucket, inRange, resolveRange, tally } from "@/lib/admin/booking-stats";

// MUI's emotion styles are client-only here, so the chart code never runs on the server.
const Charts = dynamic(() => import("./DashboardChartsMui"), {
  ssr: false,
  loading: () => <Skeleton className="h-[300px] w-full rounded-2xl" />,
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
      <Card>
        <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-4">
          <div>
            <h2 className="m-0 text-headline-semibold text-text-primary">Booking requests received</h2>
            <p className="m-0 mt-1 text-caption-1-medium text-text-secondary" aria-live="polite">
              <strong className="me-1 text-title-2-medium text-text-primary tabular-nums">{series.total}</strong>
              {series.total === 1 ? "request" : "requests"} · {range.from === range.to ? formatDate(range.from) : `${formatDate(range.from)} to ${formatDate(range.to)}`}
            </p>
          </div>
          <SegmentedControl
            aria-label="Time range"
            selectedKeys={[key]}
            onSelectionChange={(keys) => {
              const k = [...keys][0];
              if (k) setKey(k as RangeKey);
            }}
            className="max-w-full flex-wrap"
          >
            {RANGES.map((r) => (
              <SegmentedControlItem key={r.key} id={r.key}>{r.label}</SegmentedControlItem>
            ))}
          </SegmentedControl>
        </div>
        <div className="p-5">
          <Charts view="time" range={range} series={series} custom={key === "custom" ? custom : null} onCustom={setCustom} today={today} />
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="By experience">
          <div className="p-5">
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
        </Card>
        <Card title="By status">
          <div className="p-5">
            {hits.length === 0 ? (
              <Empty />
            ) : (
              <Charts
                key={`s${range.from}|${range.to}`}
                view="status"
                rows={BOOKING_STATUSES.map((s) => ({ label: s[0].toUpperCase() + s.slice(1), value: byStatus.get(s) ?? 0, status: s }))}
              />
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}

const Empty = () => <p className="m-0 grid h-[200px] place-items-center text-body-regular text-text-secondary">No requests in this period.</p>;

/** Pure range and bucketing maths for the dashboard charts. Dates are India-local `YYYY-MM-DD`; callers pass event times through `localStamp` first. */
export type BookingEvent = { c: string; s: string; e: string }; // created at (India-local "YYYY-MM-DDTHH:mm"), status, experience slug
export type RangeKey = "today" | "7d" | "30d" | "12m" | "custom";
export type Grain = "hour" | "day" | "month";
export type Range = { from: string; to: string; grain: Grain };

const DAY = 86_400_000;
const iso = (ms: number) => new Date(ms).toISOString().slice(0, 10);
export const addDays = (date: string, n: number) => iso(Date.parse(date) + n * DAY);
const dayCount = (r: { from: string; to: string }) => Math.round((Date.parse(r.to) - Date.parse(r.from)) / DAY) + 1;

export function resolveRange(key: RangeKey, today: string, custom?: { from: string; to: string }): Range {
  if (key === "today") return { from: today, to: today, grain: "hour" };
  if (key === "7d") return { from: addDays(today, -6), to: today, grain: "day" };
  if (key === "30d") return { from: addDays(today, -29), to: today, grain: "day" };
  if (key === "12m") {
    const [y, m] = today.split("-").map(Number);
    const start = new Date(Date.UTC(y, m - 12, 1));
    return { from: iso(start.getTime()), to: today, grain: "month" };
  }
  const [from, to] = custom && custom.from > custom.to ? [custom.to, custom.from] : [custom?.from ?? today, custom?.to ?? today];
  const span = dayCount({ from, to });
  return { from, to, grain: span <= 1 ? "hour" : span > 92 ? "month" : "day" };
}

export const bucketOf = (createdAt: string, grain: Grain) => createdAt.slice(0, { hour: 13, day: 10, month: 7 }[grain]);

export function bucketKeys({ from, to, grain }: Range): string[] {
  if (grain === "hour") return Array.from({ length: 24 }, (_, h) => `${from}T${String(h).padStart(2, "0")}`);
  if (grain === "day") return Array.from({ length: dayCount({ from, to }) }, (_, i) => addDays(from, i));
  const keys: string[] = [];
  const end = to.slice(0, 7);
  for (let [y, m] = from.split("-").map(Number); ; m++) {
    if (m > 12) [y, m] = [y + 1, 1];
    const key = `${y}-${String(m).padStart(2, "0")}`;
    keys.push(key);
    if (key >= end) return keys;
  }
}

export const inRange = (events: BookingEvent[], { from, to }: Range) =>
  events.filter((ev) => ev.c.slice(0, 10) >= from && ev.c.slice(0, 10) <= to);

export function countByBucket(events: BookingEvent[], range: Range) {
  const keys = bucketKeys(range);
  const counts = new Map(keys.map((k) => [k, 0]));
  const hits = inRange(events, range);
  for (const ev of hits) {
    const key = bucketOf(ev.c, range.grain);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return { keys, counts: keys.map((k) => counts.get(k) ?? 0), total: hits.length };
}

export function tally(events: BookingEvent[], pick: (ev: BookingEvent) => string) {
  const out = new Map<string, number>();
  for (const ev of events) out.set(pick(ev), (out.get(pick(ev)) ?? 0) + 1);
  return out;
}

import type { CSSProperties, ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, count, eq, gte, lte, ne } from "drizzle-orm";
import { Suspense } from "react";
import { getDb } from "@/db";
import { bookings } from "@/db/schema";
import { defineAbilityFor } from "@/lib/auth/ability";
import { requireStaff } from "@/lib/auth/dal";
import { addDays } from "@/lib/admin/booking-stats";
import { experienceWarnings, percentChange, waiting } from "@/lib/admin/dashboard";
import { formatDate } from "@/lib/booking/format";
import { getExperiences } from "@/lib/data/experiences";
import { Badge, Card, LOADING, PageHeader } from "./components";
import { DashboardCharts } from "./DashboardCharts";
import { RollNumber } from "./RollNumber";
import { localStamp, todayISO } from "@/lib/booking/format";

export const metadata: Metadata = { title: "Dashboard" };

export default function AdminHome() {
  return (
    <Suspense fallback={LOADING}>
      <Dashboard />
    </Suspense>
  );
}

const rise = (i: number) => ({ "--i": i }) as CSSProperties;

/** One number, its meaning, and (optionally) where to go. Only the awaiting-reply KPI takes the accent colour. */
function Kpi({ label, value, suffix, hint, href, accent }: { label: string; value: number; suffix?: string; hint: ReactNode; href?: string; accent?: boolean }) {
  const body = (
    <>
      <p className="m-0 text-[13px] font-bold text-ink-700">{label}</p>
      <p className="adm-kpi-value m-0 mt-1">
        <RollNumber value={value} />
        {suffix && <span className="text-[16px] font-bold text-ink-700">{suffix}</span>}
      </p>
      <p className="m-0 mt-1 text-[13px] text-ink-700">{hint}</p>
    </>
  );
  return href ? (
    <Link href={href} className="adm-kpi adm-press focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-copper-deep" data-accent={accent}>
      {body}
    </Link>
  ) : (
    <div className="adm-kpi" data-accent={accent}>
      {body}
    </div>
  );
}

async function Dashboard() {
  const user = await requireStaff();
  const canSeeBookings = defineAbilityFor(user).can("read", "Booking");
  const experiences = await getExperiences({ includeDisabled: true });
  const now = new Date().getTime();
  const today = todayISO(new Date(now));
  const live = experiences.filter((x) => x.enabled).length;
  const flagged = experiences.map((x) => ({ x, warnings: experienceWarnings(x, today) })).filter((f) => f.warnings.length > 0);

  const health = (
    <Card title="Experience health" aside={flagged.length > 0 ? <Badge tone="warn">{flagged.length} to check</Badge> : undefined}>
      {flagged.length === 0 ? (
        <p className="m-0 p-5 text-ink-700">All {experiences.length} experiences are live and bookable.</p>
      ) : (
        <ul className="adm-queue">
          {flagged.map(({ x, warnings }, i) => (
            <li key={x.slug} className="adm-rise" style={rise(i)}>
              <Link href={`/admin/experiences/${x.slug}`} className="adm-row adm-press items-start">
                <span className="min-w-0">
                  <span className="block truncate font-bold">{x.title}</span>
                  {warnings.map((w) => (
                    <span key={w} className="adm-warn">
                      {w}
                    </span>
                  ))}
                </span>
                <span className="adm-age">Fix</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );

  if (!canSeeBookings) {
    return (
      <div className="adm-reveal">
        <PageHeader title="Dashboard" description={`Welcome, ${user.name}. You can edit experience wording and photos.`} />
        <div className="adm-kpis mb-4">
          <Kpi label="Experiences live" value={live} suffix={` of ${experiences.length}`} hint="Shown on the public site" href="/admin/experiences" />
          <Kpi label="Need a look" value={flagged.length} hint={flagged.length ? "See the list below" : "Nothing to check"} />
        </div>
        {health}
      </div>
    );
  }

  const db = await getDb();
  // Narrow reads: counts and 6-row lists in SQL; chart events only for the last 12 months plus a day (the chart's longest preset).
  const [[{ waitingCount }], queue, trips, rawEvents] = await Promise.all([
    db.select({ waitingCount: count() }).from(bookings).where(eq(bookings.status, "new")),
    db
      .select({ reference: bookings.reference, name: bookings.contactName, slug: bookings.experienceSlug, date: bookings.date, guests: bookings.guests, createdAt: bookings.createdAt })
      .from(bookings)
      .where(eq(bookings.status, "new"))
      .orderBy(asc(bookings.createdAt))
      .limit(6),
    db
      .select({ reference: bookings.reference, name: bookings.contactName, slug: bookings.experienceSlug, date: bookings.date, guests: bookings.guests, status: bookings.status })
      .from(bookings)
      .where(and(gte(bookings.date, today), lte(bookings.date, addDays(today, 7)), ne(bookings.status, "cancelled")))
      .orderBy(asc(bookings.date))
      .limit(6),
    // shortcut: a custom chart range older than 13 months shows nothing; widen this window if that ever matters.
    db.select({ c: bookings.createdAt, s: bookings.status, e: bookings.experienceSlug }).from(bookings).where(gte(bookings.createdAt, addDays(today, -400))),
  ]);
  // Stored times are UTC; the charts and week counts group by India day.
  const events = rawEvents.map((x) => ({ ...x, c: localStamp(x.c) }));
  const titles = new Map(experiences.map((x) => [x.slug, x.title]));
  const thisWeek = events.filter((x) => x.c.slice(0, 10) >= addDays(today, -6)).length;
  const lastWeek = events.filter((x) => x.c.slice(0, 10) >= addDays(today, -13) && x.c.slice(0, 10) < addDays(today, -6)).length;
  const change = percentChange(thisWeek, lastWeek);
  const oldest = queue[0] ? waiting(queue[0].createdAt, now) : null;

  return (
    <div className="adm-reveal">
      <PageHeader title="Dashboard" description="What needs a reply, what is coming up, and how requests are trending." />

      <div className="adm-kpis mb-4">
        <Kpi
          label="Awaiting reply"
          value={waitingCount}
          hint={oldest ? `Oldest has waited ${oldest.label}` : "Nothing waiting"}
          href="/admin/bookings?status=new"
          accent
        />
        <Kpi label="Last 7 days" value={thisWeek} hint={change === null ? "No requests the week before" : `${change >= 0 ? "▲" : "▼"} ${Math.abs(change)}% vs the 7 days before`} />
        <Kpi label="Trips in 7 days" value={trips.length} suffix={trips.length === 6 ? "+" : undefined} hint={trips[0] ? `Next: ${formatDate(trips[0].date)}` : "None scheduled"} />
        <Kpi label="Experiences live" value={live} suffix={` of ${experiences.length}`} hint={flagged.length ? `${flagged.length} to check below` : "All healthy"} href="/admin/experiences" />
      </div>

      <div className="mb-4 grid gap-4 lg:grid-cols-[3fr_2fr]">
        <Card
          title="Needs a reply"
          aside={
            <Link href="/admin/bookings?status=new" className="text-link">
              Open inbox
            </Link>
          }
        >
          {queue.length === 0 ? (
            <p className="m-0 p-5 text-ink-700">All caught up. New requests appear here the moment someone books.</p>
          ) : (
            <ul className="adm-queue">
              {queue.map((b, i) => {
                const w = waiting(b.createdAt, now);
                return (
                  <li key={b.reference} className="adm-rise" style={rise(i)}>
                    <Link href={`/admin/bookings/${b.reference}`} className="adm-row adm-press">
                      <span className="min-w-0">
                        <span className="block truncate font-bold">{b.name}</span>
                        <span className="block truncate text-[13px] text-ink-700">
                          {titles.get(b.slug) ?? b.slug} · {formatDate(b.date)} · {b.guests} guests
                        </span>
                      </span>
                      <span className="adm-age" data-stale={w.stale}>
                        {w.label}
                      </span>
                    </Link>
                  </li>
                );
              })}
            </ul>
          )}
        </Card>

        <Card title="Next 7 days">
          {trips.length === 0 ? (
            <p className="m-0 p-5 text-ink-700">No trips in the coming week.</p>
          ) : (
            <ul className="adm-queue">
              {trips.map((b, i) => (
                <li key={b.reference} className="adm-rise" style={rise(i)}>
                  <Link href={`/admin/bookings/${b.reference}`} className="adm-row adm-press">
                    <span className="min-w-0">
                      <span className="block truncate font-bold">{formatDate(b.date)}</span>
                      <span className="block truncate text-[13px] text-ink-700">
                        {b.name} · {titles.get(b.slug) ?? b.slug} · {b.guests} guests
                      </span>
                    </span>
                    <Badge tone={b.status} />
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      <DashboardCharts events={events} today={today} experiences={experiences.map((x) => ({ slug: x.slug, title: x.title }))} />

      <div className="mt-4">{health}</div>
    </div>
  );
}

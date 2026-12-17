import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, count, eq, gte, isNull, lte, ne } from "drizzle-orm";
import { Suspense } from "react";
import { getDb } from "@/db";
import { bookings } from "@/db/schema";
import { defineAbilityFor } from "@/lib/auth/ability";
import { requireStaff } from "@/lib/auth/dal";
import { addDays } from "@/lib/admin/booking-stats";
import { experienceWarnings, percentChange, waiting } from "@/lib/admin/dashboard";
import { formatDate } from "@/lib/booking/format";
import { getAdminExperiences, getAdminProducts } from "@/lib/data/experiences";
import { Badge, Card, LOADING, PageHeader } from "./components";
import { DashboardCharts } from "./DashboardCharts";
import { HealthCard } from "./HealthCard";
import { Kpis } from "./Kpis";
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

async function Dashboard() {
  const user = await requireStaff();
  const canSeeBookings = defineAbilityFor(user).can("read", "Booking");
  const experiences = await getAdminExperiences();
  const now = new Date().getTime();
  const today = todayISO(new Date(now));
  const live = experiences.filter((x) => x.enabled).length;
  // Health is a product property (dates, placeholder), so flag products and link to their experience.
  const products = (await Promise.all(experiences.map(async (x) => (await getAdminProducts(x.slug)).map((p) => ({ x, p }))))).flat();
  const flagged = products.map(({ x, p }) => ({ x, p, warnings: experienceWarnings(p, today) })).filter((f) => f.warnings.length > 0);

  const health = <HealthCard items={flagged.map(({ x, p, warnings }) => ({ slug: x.slug, title: `${x.title} · ${p.title}`, warnings }))} total={products.length} />;

  if (!canSeeBookings) {
    return (
      <div className="adm-reveal">
        <PageHeader title="Dashboard" description={`Welcome, ${user.name}. You can edit experience wording and photos.`} />
        <Kpis
          items={[
            { icon: "live", label: "Experiences live", value: live, suffix: ` of ${experiences.length}`, caption: "Shown on the public site", delta: live === experiences.length ? "All" : `${experiences.length - live} off`, deltaColor: live === experiences.length ? "lime" : "neutral", href: "/admin/experiences" },
            { icon: "check", label: "Need a look", value: flagged.length, caption: flagged.length ? "See the list below" : "Nothing to check", delta: flagged.length ? "Check" : "OK", deltaColor: flagged.length ? "neutral" : "lime", tone: "orange" },
          ]}
        />
        {health}
      </div>
    );
  }

  const db = await getDb();
  // Narrow reads: counts and 6-row lists in SQL; chart events only for the last 12 months plus a day (the chart's longest preset).
  const [[{ waitingCount }], queue, trips, rawEvents] = await Promise.all([
    db.select({ waitingCount: count() }).from(bookings).where(and(eq(bookings.status, "new"), isNull(bookings.deletedAt))),
    db
      .select({ reference: bookings.reference, name: bookings.contactName, slug: bookings.experienceSlug, date: bookings.date, guests: bookings.guests, createdAt: bookings.createdAt })
      .from(bookings)
      .where(and(eq(bookings.status, "new"), isNull(bookings.deletedAt)))
      .orderBy(asc(bookings.createdAt))
      .limit(6),
    db
      .select({ reference: bookings.reference, name: bookings.contactName, slug: bookings.experienceSlug, date: bookings.date, guests: bookings.guests, status: bookings.status })
      .from(bookings)
      .where(and(gte(bookings.date, today), lte(bookings.date, addDays(today, 7)), ne(bookings.status, "cancelled"), isNull(bookings.deletedAt)))
      .orderBy(asc(bookings.date))
      .limit(6),
    // shortcut: a custom chart range older than 13 months shows nothing; widen this window if that ever matters.
    db.select({ c: bookings.createdAt, s: bookings.status, e: bookings.experienceSlug }).from(bookings).where(and(gte(bookings.createdAt, addDays(today, -400)), isNull(bookings.deletedAt))),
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

      <Kpis
        items={[
          { icon: "inbox", label: "Awaiting reply", value: waitingCount, caption: oldest ? `Oldest waited ${oldest.label}` : "Nothing waiting", delta: oldest?.stale ? "Late" : waitingCount ? "Reply" : "Clear", deltaColor: oldest?.stale ? "rose" : waitingCount ? "neutral" : "lime", tone: "orange", href: "/admin/bookings?status=new" },
          { icon: "trend", label: "Last 7 days", value: thisWeek, caption: "vs the 7 days before", delta: change === null ? "New" : `${Math.abs(change)}%`, deltaColor: change === null || change === 0 ? "neutral" : change > 0 ? "lime" : "rose", trend: change === null || change === 0 ? undefined : change > 0 ? "up" : "down", tone: "sky" },
          { icon: "trips", label: "Trips in 7 days", value: trips.length, suffix: trips.length === 6 ? "+" : undefined, caption: trips[0] ? `Next: ${formatDate(trips[0].date)}` : "None scheduled", delta: trips.length ? "Booked" : "None", deltaColor: "neutral", tone: "emerald" },
          { icon: "live", label: "Experiences live", value: live, suffix: ` of ${experiences.length}`, caption: flagged.length ? `${flagged.length} to check below` : "All healthy", delta: flagged.length ? "Check" : "OK", deltaColor: flagged.length ? "neutral" : "lime", tone: "blue", href: "/admin/experiences" },
        ]}
      />

      <div className="mb-4 grid gap-4 lg:grid-cols-[3fr_2fr]">
        <Card
          title="Needs a reply"
          aside={
            <Link href="/admin/bookings?status=new" className="text-body-medium text-accent-600 hover:text-accent-700">
              Open inbox
            </Link>
          }
        >
          {queue.length === 0 ? (
            <p className="m-0 p-5 text-body-regular text-text-secondary">All caught up. New requests appear here the moment someone books.</p>
          ) : (
            <ul className="adm-queue">
              {queue.map((b, i) => {
                const w = waiting(b.createdAt, now);
                return (
                  <li key={b.reference} className="adm-rise" style={rise(i)}>
                    <Link href={`/admin/bookings/${b.reference}`} className="adm-row adm-press">
                      <span className="min-w-0">
                        <span className="block truncate text-body-medium text-text-primary">{b.name}</span>
                        <span className="block truncate text-caption-1-medium text-text-secondary">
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
            <p className="m-0 p-5 text-body-regular text-text-secondary">No trips in the coming week.</p>
          ) : (
            <ul className="adm-queue">
              {trips.map((b, i) => (
                <li key={b.reference} className="adm-rise" style={rise(i)}>
                  <Link href={`/admin/bookings/${b.reference}`} className="adm-row adm-press">
                    <span className="min-w-0">
                      <span className="block truncate text-body-medium text-text-primary">{formatDate(b.date)}</span>
                      <span className="block truncate text-caption-1-medium text-text-secondary">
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

import type { Metadata } from "next";
import Link from "next/link";
import { asc, desc, gte, ne, and } from "drizzle-orm";
import { Suspense } from "react";
import { getDb } from "@/db";
import { bookings } from "@/db/schema";
import { defineAbilityFor } from "@/lib/auth/ability";
import { requireStaff } from "@/lib/auth/dal";
import { addDays } from "@/lib/admin/booking-stats";
import { formatDate } from "@/lib/booking/format";
import { getExperiences } from "@/lib/data/experiences";
import { Badge, Card, LOADING, PageHeader } from "./components";
import { DashboardCharts } from "./DashboardCharts";

export const metadata: Metadata = { title: "Dashboard" };

export default function AdminHome() {
  return (
    <Suspense fallback={LOADING}>
      <Dashboard />
    </Suspense>
  );
}

const Stat = ({ label, value, hint, href }: { label: string; value: string | number; hint: string; href?: string }) => {
  const body = (
    <div className="adm-card h-full p-5">
      <p className="m-0 text-[13px] font-bold text-ink-700">{label}</p>
      <p className="adm-tnum m-0 mt-1 text-[32px] font-bold leading-none">{value}</p>
      <p className="m-0 mt-2 text-[13px] text-ink-700">{hint}</p>
    </div>
  );
  return href ? (
    <Link href={href} className="block rounded-xl focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-copper-deep">
      {body}
    </Link>
  ) : (
    body
  );
};

async function Dashboard() {
  const user = await requireStaff();
  const canSeeBookings = defineAbilityFor(user).can("read", "Booking");
  const experiences = await getExperiences({ includeDisabled: true });
  const live = experiences.filter((x) => x.enabled);
  const today = new Date().toISOString().slice(0, 10);

  if (!canSeeBookings) {
    return (
      <>
        <PageHeader title="Dashboard" description={`Welcome, ${user.name}. You can edit experience wording and photos.`} />
        <div className="grid gap-4 sm:grid-cols-2">
          <Stat label="Experiences live" value={`${live.length} of ${experiences.length}`} hint="Shown on the public site" href="/admin/experiences" />
          <Stat label="Switched off" value={experiences.length - live.length} hint="Hidden from the public site" href="/admin/experiences" />
        </div>
      </>
    );
  }

  const db = await getDb();
  const [events, upcoming, recent] = await Promise.all([
    db.select({ c: bookings.createdAt, s: bookings.status, e: bookings.experienceSlug }).from(bookings),
    db.select().from(bookings).where(and(gte(bookings.date, today), ne(bookings.status, "cancelled"))).orderBy(asc(bookings.date)).limit(5),
    db.select().from(bookings).orderBy(desc(bookings.createdAt)).limit(6),
  ]);
  const titles = new Map(experiences.map((x) => [x.slug, x.title]));
  const fresh = events.filter((x) => x.s === "new");
  const oldest = fresh.map((x) => x.c).sort()[0];
  const lastWeek = events.filter((x) => x.c.slice(0, 10) >= addDays(today, -6)).length;

  return (
    <>
      <PageHeader title="Dashboard" description="Booking requests and what needs a reply." />
      <div className="mb-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Awaiting reply" value={fresh.length} hint={oldest ? `Oldest from ${oldest.slice(0, 10)}` : "Nothing waiting"} href="/admin/bookings" />
        <Stat label="Last 7 days" value={lastWeek} hint="New booking requests" />
        <Stat label="Upcoming trips" value={upcoming.length === 5 ? "5+" : upcoming.length} hint={upcoming[0] ? `Next on ${formatDate(upcoming[0].date)}` : "None scheduled"} />
        <Stat label="Experiences live" value={`${live.length} of ${experiences.length}`} hint="Shown on the public site" href="/admin/experiences" />
      </div>

      <DashboardCharts events={events} today={today} experiences={experiences.map((x) => ({ slug: x.slug, title: x.title }))} />

      <div className="mt-4 grid gap-4 lg:grid-cols-2">
        <Card title="Latest requests" aside={<Link href="/admin/bookings" className="text-link">View all</Link>}>
          <List rows={recent} titles={titles} empty="No requests yet. They appear here as soon as someone books." />
        </Card>
        <Card title="Upcoming trips">
          <List rows={upcoming} titles={titles} showDate empty="No upcoming trips." />
        </Card>
      </div>
    </>
  );
}

function List({ rows, titles, showDate, empty }: { rows: (typeof bookings.$inferSelect)[]; titles: Map<string, string>; showDate?: boolean; empty: string }) {
  if (rows.length === 0) return <p className="m-0 p-5 text-ink-700">{empty}</p>;
  return (
    <ul className="m-0 list-none p-2">
      {rows.map((b) => (
        <li key={b.reference}>
          <Link href={`/admin/bookings/${b.reference}`} className="flex items-center justify-between gap-3 rounded-lg px-3 py-3 hover:bg-paper">
            <span className="min-w-0">
              <span className="block truncate font-bold">{b.contactName}</span>
              <span className="block truncate text-[13px] text-ink-700">
                {titles.get(b.experienceSlug) ?? b.experienceSlug} · {showDate ? formatDate(b.date) : b.createdAt.slice(0, 10)} · {b.guests} guests
              </span>
            </span>
            <Badge tone={b.status} />
          </Link>
        </li>
      ))}
    </ul>
  );
}

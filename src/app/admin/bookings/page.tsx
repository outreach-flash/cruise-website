import type { Metadata } from "next";
import Link from "next/link";
import { desc } from "drizzle-orm";
import { Suspense } from "react";
import { getDb } from "@/db";
import { bookings } from "@/db/schema";
import { requireAbility } from "@/lib/auth/dal";
import { formatDate } from "@/lib/booking/format";
import { getExperiences } from "@/lib/data/experiences";
import { Badge, Card, LOADING, PageHeader, formatStamp } from "../components";

export const metadata: Metadata = { title: "Bookings" };

export default function BookingsPage() {
  return (
    <>
      <PageHeader title="Bookings" description="Quote requests from the public site, newest first." />
      <Suspense fallback={LOADING}>
        <BookingTable />
      </Suspense>
    </>
  );
}

async function BookingTable() {
  await requireAbility("read", "Booking");
  // shortcut: newest 500 only, no paging; add paging if the inbox ever grows past that.
  const [rows, experiences] = await Promise.all([
    (await getDb()).select().from(bookings).orderBy(desc(bookings.createdAt)).limit(500),
    getExperiences({ includeDisabled: true }),
  ]);
  const titles = new Map(experiences.map((x) => [x.slug, x.title]));
  if (!rows.length) return <Card><p className="m-0 p-6 text-ink-700">No booking requests yet. They appear here as soon as someone books.</p></Card>;
  return (
    <Card>
      <div className="adm-table-wrap">
        <table className="adm-table">
          <thead>
            <tr>
              <th>Reference</th>
              <th>Guest</th>
              <th>Experience</th>
              <th>Trip date</th>
              <th className="adm-num">Guests</th>
              <th>Status</th>
              <th>Received</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.reference}>
                <td>
                  <Link href={`/admin/bookings/${row.reference}`} className="text-link">
                    {row.reference}
                  </Link>
                </td>
                <td>{row.contactName}</td>
                <td>{titles.get(row.experienceSlug) ?? row.experienceSlug}</td>
                <td>
                  {formatDate(row.date)} {row.time}
                </td>
                <td className="adm-num">{row.guests}</td>
                <td>
                  <Badge tone={row.status} />
                </td>
                <td>{formatStamp(row.createdAt)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  );
}

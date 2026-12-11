import type { Metadata } from "next";
import Link from "next/link";
import { desc } from "drizzle-orm";
import { Suspense } from "react";
import { getDb } from "@/db";
import { bookings } from "@/db/schema";
import { requireAbility } from "@/lib/auth/dal";
import { formatDate } from "@/lib/booking/format";

export const metadata: Metadata = { title: "Bookings" };

export default function BookingsPage() {
  return (
    <section>
      <h1 className="mb-8 font-display text-[40px] leading-none">Bookings</h1>
      <Suspense fallback={<p className="text-[14px] text-ink-700">Loading…</p>}>
        <BookingTable />
      </Suspense>
    </section>
  );
}

async function BookingTable() {
  await requireAbility("read", "Booking");
  // shortcut: newest 500 only, no paging; add paging if the inbox ever grows past that.
  const rows = await (await getDb()).select().from(bookings).orderBy(desc(bookings.createdAt)).limit(500);
  if (!rows.length) return <p className="text-[14px] text-ink-700">No booking requests yet.</p>;
  return (
    <table className="w-full border-collapse text-left text-[14px]">
      <thead>
        <tr className="border-b border-mist text-ink-700">
          <th className="py-2 pr-4 font-normal">Reference</th>
          <th className="py-2 pr-4 font-normal">Status</th>
          <th className="py-2 pr-4 font-normal">Experience</th>
          <th className="py-2 pr-4 font-normal">Date</th>
          <th className="py-2 pr-4 font-normal">Guests</th>
          <th className="py-2 pr-4 font-normal">Guest</th>
          <th className="py-2 font-normal">Received</th>
        </tr>
      </thead>
      <tbody>
        {rows.map((row) => (
          <tr key={row.reference} className="border-b border-mist">
            <td className="py-3 pr-4">
              <Link href={`/admin/bookings/${row.reference}`} className="text-link">
                {row.reference}
              </Link>
            </td>
            <td className="py-3 pr-4">{row.status}</td>
            <td className="py-3 pr-4">{row.experienceSlug}</td>
            <td className="py-3 pr-4">
              {formatDate(row.date)} {row.time}
            </td>
            <td className="py-3 pr-4">{row.guests}</td>
            <td className="py-3 pr-4">{row.contactName}</td>
            <td className="py-3">{row.createdAt.slice(0, 16).replace("T", " ")} UTC</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

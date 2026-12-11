import type { Metadata } from "next";
import Link from "next/link";
import { eq } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getDb } from "@/db";
import { BOOKING_STATUSES, bookings } from "@/db/schema";
import { requireAbility } from "@/lib/auth/dal";
import { formatDate, formatMoney } from "@/lib/booking/format";
import { ActionForm } from "../../ActionForm";
import { setBookingStatus } from "../actions";

export const metadata: Metadata = { title: "Booking" };

// Same as the experience editor: blocks on the session and the reference (no static shell per booking).
export const instant = false;

export default function BookingPage({ params }: PageProps<"/admin/bookings/[reference]">) {
  return (
    <section className="max-w-2xl">
      <Link href="/admin/bookings" className="text-link text-[14px]">
        ← All bookings
      </Link>
      <Suspense fallback={<p className="text-[14px] text-ink-700">Loading…</p>}>
        <Booking params={params} />
      </Suspense>
    </section>
  );
}

async function Booking({ params }: Pick<PageProps<"/admin/bookings/[reference]">, "params">) {
  await requireAbility("read", "Booking");
  const { reference } = await params;
  const [b] = await (await getDb()).select().from(bookings).where(eq(bookings.reference, reference)).limit(1);
  if (!b) notFound();
  const price = b.priceSummary;

  const rows: [string, string][] = [
    ["Experience", b.experienceSlug],
    ["Date", `${formatDate(b.date)} ${b.time}`],
    ["Guests", String(b.guests)],
    ["Duration", b.durationId ?? "—"],
    ["Package", b.packageId ?? "—"],
    ["Extras", b.extras.join(", ") || "—"],
    ["Name", b.contactName],
    ["Contact", `${b.contactMethod}: ${b.contactValue}`],
    ["Notes", b.notes || "—"],
    ["Received", `${b.createdAt.slice(0, 16).replace("T", " ")} UTC`],
  ];

  return (
    <>
      <h1 className="mt-4 mb-8 font-display text-[40px] leading-none">{b.reference}</h1>
      <ActionForm action={setBookingStatus.bind(null, b.reference)} submit="Save status">
        <label className="field-label" htmlFor="status">
          Status
        </label>
        <select id="status" name="status" defaultValue={b.status} className="field-input">
          {BOOKING_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </ActionForm>

      <dl className="mt-8 grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2 text-[14px]">
        {rows.map(([k, v]) => (
          <div key={k} className="contents">
            <dt className="text-ink-700">{k}</dt>
            <dd className="m-0 whitespace-pre-wrap">{v}</dd>
          </div>
        ))}
      </dl>

      <h2 className="mt-8 mb-3 text-[20px]">Price at booking</h2>
      <ul className="m-0 grid list-none gap-1 p-0 text-[14px]">
        {price.lines.map((line, i) => (
          <li key={i}>
            {line.label}
            {line.detail && ` (${line.detail})`}: {line.amount === null ? "included / on request" : formatMoney(line.amount, price.kind === "priced" ? price.currency : undefined)}
          </li>
        ))}
        <li className="mt-2 font-semibold">
          {price.kind === "priced" ? `Total: ${formatMoney(price.total, price.currency)}` : "Price on request (quote)"}
        </li>
      </ul>
    </>
  );
}

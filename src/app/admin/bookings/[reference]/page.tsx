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
import { Badge, Card, LOADING, formatStamp } from "../../components";

export const metadata: Metadata = { title: "Booking" };

// Same as the experience editor: blocks on the session and the reference (no static shell per booking).
export const instant = false;

export default function BookingPage({ params }: PageProps<"/admin/bookings/[reference]">) {
  return (
    <>
      <Link href="/admin/bookings" className="text-link mb-4 inline-block">
        ← All bookings
      </Link>
      <Suspense fallback={LOADING}>
        <Booking params={params} />
      </Suspense>
    </>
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
    ["Received", formatStamp(b.createdAt)],
  ];

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="m-0 text-[26px] leading-tight">{b.reference}</h1>
        <Badge tone={b.status} />
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[1fr_340px]">
        <Card title="Request">
          <dl className="adm-card-body m-0 grid grid-cols-[max-content_1fr] gap-x-6 gap-y-3">
            {rows.map(([k, v]) => (
              <div key={k} className="contents">
                <dt className="text-ink-700">{k}</dt>
                <dd className="m-0 whitespace-pre-wrap">{v}</dd>
              </div>
            ))}
          </dl>
        </Card>
        <div className="grid gap-4">
          <Card title="Status">
            <div className="adm-card-body">
              <ActionForm action={setBookingStatus.bind(null, b.reference)} submit="Save status" className="grid gap-3">
                <label className="field-label" htmlFor="status">
                  Move this request to
                </label>
                <select id="status" name="status" defaultValue={b.status} className="field-input">
                  {BOOKING_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s[0].toUpperCase() + s.slice(1)}
                    </option>
                  ))}
                </select>
              </ActionForm>
            </div>
          </Card>
          <Card title="Price at booking">
            <ul className="adm-card-body m-0 grid list-none gap-2">
              {price.lines.map((line, i) => (
                <li key={i} className="flex justify-between gap-4">
                  <span>
                    {line.label}
                    {line.detail && <span className="text-ink-700"> ({line.detail})</span>}
                  </span>
                  <span className="tabular-nums">{line.amount === null ? "On request" : formatMoney(line.amount, price.kind === "priced" ? price.currency : undefined)}</span>
                </li>
              ))}
              <li className="mt-1 flex justify-between gap-4 border-t border-mist pt-3 font-bold">
                <span>{price.kind === "priced" ? "Total" : "Price"}</span>
                <span className="tabular-nums">{price.kind === "priced" ? formatMoney(price.total, price.currency) : "Quote"}</span>
              </li>
            </ul>
          </Card>
        </div>
      </div>
    </>
  );
}

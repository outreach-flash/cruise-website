import type { Metadata } from "next";
import type { ReactNode } from "react";
import { and, desc, eq, isNull } from "drizzle-orm";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { getDb } from "@/db";
import { bookingEvents, bookings } from "@/db/schema";
import { requireAbility } from "@/lib/auth/dal";
import { fieldsFor, showValue } from "@/lib/booking/custom-fields";
import { formatDate, formatMoney } from "@/lib/booking/format";
import { getBookingFields } from "@/lib/data/booking-fields";
import { productKey, statusOptions } from "@/lib/admin/booking-status";
import { getExperienceAnyState, getProductAnyState } from "@/lib/data/experiences";
import { ActionForm } from "../../ActionForm";
import { Segmented } from "../../experiences/[slug]/products/[product]/controls";
import { StatusSelect } from "../StatusSelect";
import { CustomFieldInput, ExtrasChecks, NotesField } from "./EditFields";
import { BackLink } from "../../BackLink";
import { setBookingStatus, updateBooking } from "../actions";
import { DeleteBooking } from "./DeleteBooking";
import { Badge, Card, LOADING, formatStamp } from "../../components";

export const metadata: Metadata = { title: "Booking" };

// Same as the experience editor: blocks on the session and the reference (no static shell per booking).
export const instant = false;

export default function BookingPage({ params }: PageProps<"/admin/bookings/[reference]">) {
  return (
    <>
      <BackLink href="/admin/bookings" parent="Bookings" />
      <Suspense fallback={LOADING}>
        <Booking params={params} />
      </Suspense>
    </>
  );
}

const LockIcon = () => (
  <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true" className="adm-lockicon">
    <path d="M4.5 7V5a3.5 3.5 0 017 0v2M3.5 7h9v6.5h-9z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
  </svg>
);

function Row({ label, locked, children }: { label: string; locked?: boolean; children: ReactNode }) {
  return (
    <div className="contents">
      <dt className="flex items-center gap-1.5 text-body-regular text-text-secondary">
        {label}
        {locked && (
          <span title="Fixed once booked" className="inline-flex">
            <LockIcon />
            <span className="sr-only">(fixed once booked)</span>
          </span>
        )}
      </dt>
      <dd className="m-0 whitespace-pre-wrap text-body-regular text-text-primary">{children}</dd>
    </div>
  );
}

async function Booking({ params }: Pick<PageProps<"/admin/bookings/[reference]">, "params">) {
  const { ability } = await requireAbility("read", "Booking");
  const canDelete = ability.can("manage", "Booking");
  const canEdit = ability.can("update", "Booking");
  const { reference } = await params;
  const db = await getDb();
  const [b] = await db.select().from(bookings).where(and(eq(bookings.reference, reference), isNull(bookings.deletedAt))).limit(1);
  if (!b) notFound();
  const [product, expRecord, defs, events] = await Promise.all([
    getProductAnyState(productKey(b)),
    getExperienceAnyState(b.experienceSlug),
    getBookingFields(),
    db.select().from(bookingEvents).where(eq(bookingEvents.bookingId, b.id)).orderBy(desc(bookingEvents.at)).limit(30),
  ]);
  const options = product?.options;
  const durations = options?.durations ?? [];
  const pkg = options?.package;
  const extras = options?.extras ?? [];
  const fields = fieldsFor(defs, b.experienceSlug);
  const staffFields = fields.filter((f) => f.filledBy === "staff");
  const guestFields = fields.filter((f) => f.filledBy === "customer");
  const price = b.priceSummary;
  const money = (n: number | null) => (n === null ? "On request" : formatMoney(n, price.kind === "priced" ? price.currency : undefined));

  return (
    <>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="m-0 text-title-1-medium text-text-primary">{b.reference}</h1>
        <Badge tone={b.status} />
        <span className="text-text-secondary">{expRecord?.title ?? b.experienceSlug}{product && ` · ${product.title}`}</span>
      </div>
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="grid gap-4">
          <Card title="Booked details" aside={<span className="text-caption-1-medium text-text-secondary">Fixed once booked</span>}>
            <dl className="adm-card-body m-0 grid grid-cols-[max-content_1fr] gap-x-6 gap-y-3">
              <Row label="Experience" locked>
                {expRecord?.title ?? b.experienceSlug}
              </Row>
              <Row label="Product" locked>
                {product?.title ?? b.productSlug}
              </Row>
              <Row label="Date" locked>
                {formatDate(b.date)} · {b.time}
              </Row>
              <Row label="Guests" locked>
                {b.guests}
              </Row>
              <Row label="Name" locked>
                {b.contactName}
              </Row>
              <Row label="Contact" locked>
                {b.contactMethod}: {b.contactValue}
              </Row>
              <Row label="Received" locked>
                {formatStamp(b.createdAt)}
              </Row>
            </dl>
          </Card>

          <Card title="Choices and notes" aside={!canEdit && <span className="text-caption-1-medium text-text-secondary">Read only for your role</span>}>
            <ActionForm action={updateBooking.bind(null, b.reference)} submit="Save changes" className="adm-card-body grid gap-6">
              {/* What the booking already has but the experience no longer offers is sent back untouched, so saving never clears it. */}
              {canEdit && !durations.length && b.durationId && <input type="hidden" name="durationId" value={b.durationId} />}
              {canEdit && !pkg && b.packageId && <input type="hidden" name="packageId" value={b.packageId} />}
              {canEdit && b.extras.filter((id) => !extras.some((x) => x.id === id)).map((id) => <input key={id} type="hidden" name="extras" value={id} />)}
              {durations.length > 0 && (
                <fieldset className="m-0 grid gap-2 border-0 p-0" disabled={!canEdit}>
                  <legend className="mb-1 text-caption-1-semibold text-text-secondary">Duration</legend>
                  <Segmented name="durationId" label="Duration" options={durations.map((d) => ({ value: d.id, label: d.label }))} defaultValue={b.durationId ?? ""} disabled={!canEdit} />
                </fieldset>
              )}
              {pkg && (
                <fieldset className="m-0 grid gap-2 border-0 p-0" disabled={!canEdit}>
                  <legend className="mb-1 text-caption-1-semibold text-text-secondary">{pkg.label}</legend>
                  <Segmented name="packageId" label={pkg.label} options={pkg.choices.map((c) => ({ value: c.id, label: c.label }))} defaultValue={b.packageId ?? ""} disabled={!canEdit} />
                </fieldset>
              )}
              {extras.length > 0 && (
                <fieldset className="m-0 grid gap-2 border-0 p-0" disabled={!canEdit}>
                  <legend className="mb-1 text-caption-1-semibold text-text-secondary">Extras</legend>
                  <ExtrasChecks extras={extras} selected={b.extras} disabled={!canEdit} />
                </fieldset>
              )}
              <NotesField defaultValue={b.notes ?? ""} disabled={!canEdit} />
              {staffFields.map((f) => (
                <CustomFieldInput key={f.key} f={f} value={b.custom[f.key]} disabled={!canEdit} />
              ))}
              {canEdit && <p className="m-0 text-caption-1-medium text-text-secondary">Changing the duration, package or extras works the price out again from today&apos;s prices and special-date rules.</p>}
            </ActionForm>
          </Card>

          {guestFields.length > 0 && (
            <Card title="Answered by the guest" aside={<span className="text-caption-1-medium text-text-secondary">Fixed once booked</span>}>
              <dl className="adm-card-body m-0 grid grid-cols-[max-content_1fr] gap-x-6 gap-y-3">
                {guestFields.map((f) => (
                  <Row key={f.key} label={f.label} locked>
                    {showValue(b.custom[f.key], f.type)}
                  </Row>
                ))}
              </dl>
            </Card>
          )}
        </div>

        <div className="grid gap-4">
          <Card title="Status">
            <div className="adm-card-body">
              <ActionForm action={setBookingStatus.bind(null, b.reference)} submit="Save status" className="grid gap-3">
                <StatusSelect defaultValue={b.status} options={statusOptions(b.status, product?.own ?? true)} disabled={!canEdit} />
              </ActionForm>
            </div>
            {canDelete && <DeleteBooking reference={b.reference} />}
          </Card>
          <Card title="Price">
            <ul className="adm-card-body m-0 grid list-none gap-2">
              {price.lines.map((line, i) => (
                <li key={i} className="flex justify-between gap-4">
                  <span>
                    {line.label}
                    {line.detail && <span className="text-text-secondary"> ({line.detail})</span>}
                  </span>
                  <span className="tabular-nums">{money(line.amount)}</span>
                </li>
              ))}
              <li className="mt-1 flex justify-between gap-4 border-t border-separator-border pt-3 text-body-medium">
                <span>{price.kind === "priced" ? "Total" : "Price"}</span>
                <span className="tabular-nums">{price.kind === "priced" ? formatMoney(price.total, price.currency) : "Quote"}</span>
              </li>
            </ul>
          </Card>
          <Card title="History">
            {events.length === 0 ? (
              <p className="adm-card-body m-0 text-body-regular text-text-secondary">No changes since this request came in.</p>
            ) : (
              <ol className="adm-card-body m-0 grid list-none gap-4 p-0">
                {events.map((e) => (
                  <li key={e.id} className="grid gap-1 text-caption-1-medium text-text-primary">
                    <span className="text-text-secondary">
                      {e.actorName} · {formatStamp(e.at)}
                    </span>
                    {e.changes.map((c, i) => (
                      <span key={i}>
                        <b>{c.field}:</b> {String(c.from)} → {String(c.to)}
                      </span>
                    ))}
                  </li>
                ))}
              </ol>
            )}
          </Card>
        </div>
      </div>
    </>
  );
}

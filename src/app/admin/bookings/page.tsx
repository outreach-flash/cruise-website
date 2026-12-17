import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, count, desc, eq, gte, isNull, like, lte, or, type SQL } from "drizzle-orm";
import { Suspense } from "react";
import { getDb } from "@/db";
import { BOOKING_STATUSES, bookings } from "@/db/schema";
import { requireAbility } from "@/lib/auth/dal";
import { waiting } from "@/lib/admin/dashboard";
import { activeFilterCount, effectiveSort, parseBookingQuery, type Sort } from "@/lib/admin/booking-query";
import { formatDate } from "@/lib/booking/format";
import { contactMethods } from "@/lib/booking/schema";
import { productKey, statusOptions } from "@/lib/admin/booking-status";
import { getAdminExperiences, getExperienceAnyState, getProductAnyState } from "@/lib/data/experiences";
import { ActionForm } from "../ActionForm";
import { Badge, Card, LOADING, PageHeader } from "../components";
import { setBookingStatus } from "./actions";
import { InboxPager, InboxToolbar, StatusTabs } from "./InboxControls";
import { StatusSelect } from "./StatusSelect";

export const metadata: Metadata = { title: "Bookings" };

const PAGE = 20;
type Status = (typeof BOOKING_STATUSES)[number];
const SORTS: { key: Sort; label: string; desc: string; asc: string }[] = [
  { key: "received", label: "Received", desc: "Newest first", asc: "Oldest first" },
  { key: "trip", label: "Trip date", desc: "Latest first", asc: "Soonest first" },
  { key: "guests", label: "Guests", desc: "Most first", asc: "Fewest first" },
  { key: "name", label: "Name", desc: "Z to A", asc: "A to Z" },
];

const rise = (i: number) => ({ "--i": i }) as CSSProperties;

export default function BookingsPage({ searchParams }: PageProps<"/admin/bookings">) {
  return (
    <>
      <PageHeader title="Bookings" description="Quote requests from the public site. Pick a request to read it and update its status." />
      <Suspense fallback={LOADING}>
        <Inbox searchParams={searchParams} />
      </Suspense>
    </>
  );
}

async function Inbox({ searchParams }: Pick<PageProps<"/admin/bookings">, "searchParams">) {
  await requireAbility("read", "Booking");
  const query = parseBookingQuery(await searchParams);
  const { status, q, exp, page, ref } = query;
  const { sort, dir } = effectiveSort(query);
  const filters = activeFilterCount(query);
  const href = (patch: Record<string, string | undefined>) => {
    const next: Record<string, string | undefined> = {
      status, exp, q, method: query.method, tripFrom: query.tripFrom, tripTo: query.tripTo, recFrom: query.recFrom, recTo: query.recTo,
      gmin: query.guestsMin?.toString(), gmax: query.guestsMax?.toString(), sort: query.sort, dir: query.dir,
      page: page > 1 ? String(page) : undefined, ref, ...patch,
    };
    const qs = new URLSearchParams(Object.entries(next).filter((e): e is [string, string] => !!e[1]));
    return `/admin/bookings${qs.size ? `?${qs}` : ""}`;
  };

  const needle = q ? `%${q}%` : null;
  const byExperience = exp ? eq(bookings.experienceSlug, exp) : undefined;
  // The tab counts follow every filter except the status tab itself, so they always add up to what "All" shows.
  const scope: (SQL | undefined)[] = [
    isNull(bookings.deletedAt),
    byExperience,
    query.method ? eq(bookings.contactMethod, query.method) : undefined,
    query.tripFrom ? gte(bookings.date, query.tripFrom) : undefined,
    query.tripTo ? lte(bookings.date, query.tripTo) : undefined,
    query.recFrom ? gte(bookings.createdAt, `${query.recFrom}T00:00:00.000Z`) : undefined,
    query.recTo ? lte(bookings.createdAt, `${query.recTo}T23:59:59.999Z`) : undefined,
    query.guestsMin !== undefined ? gte(bookings.guests, query.guestsMin) : undefined,
    query.guestsMax !== undefined ? lte(bookings.guests, query.guestsMax) : undefined,
    needle ? or(like(bookings.contactName, needle), like(bookings.reference, needle), like(bookings.contactValue, needle)) : undefined,
  ];
  const where = and(...scope, status ? eq(bookings.status, status) : undefined);
  const column = { received: bookings.createdAt, trip: bookings.date, guests: bookings.guests, name: bookings.contactName }[sort];
  const order = [dir === "asc" ? asc(column) : desc(column), asc(bookings.id)];
  const db = await getDb();
  // Three narrow reads: per-status counts for the tabs, one page of list columns (+1 row to know if there is a next page), and the selected booking in full.
  const [tallies, rows, experiences] = await Promise.all([
    db.select({ s: bookings.status, n: count() }).from(bookings).where(and(...scope)).groupBy(bookings.status),
    db
      .select({ reference: bookings.reference, name: bookings.contactName, slug: bookings.experienceSlug, productSlug: bookings.productSlug, date: bookings.date, guests: bookings.guests, status: bookings.status, createdAt: bookings.createdAt })
      .from(bookings)
      .where(where)
      .orderBy(...order)
      .limit(PAGE + 1)
      .offset((page - 1) * PAGE),
    getAdminExperiences(),
  ]);
  const list = rows.slice(0, PAGE);
  const selectedRef = ref || list[0]?.reference;
  const [sel] = selectedRef ? await db.select().from(bookings).where(and(eq(bookings.reference, selectedRef), isNull(bookings.deletedAt))).limit(1) : [];
  // Deleted experiences and products still resolve to their names.
  const shownRows = [...list.map((b) => ({ experienceSlug: b.slug, productSlug: b.productSlug })), ...(sel ? [sel] : [])];
  const [expTitles, products] = await Promise.all([
    Promise.all([...new Set(shownRows.map((b) => b.experienceSlug))].map(async (s) => [s, (await getExperienceAnyState(s))?.title ?? s] as const)),
    Promise.all([...new Set(shownRows.map(productKey))].map(async (s) => [s, await getProductAnyState(s)] as const)),
  ]);
  const titles = new Map(expTitles);
  const productOf = new Map(products);
  const label = (b: { experienceSlug: string; productSlug: string }) => {
    const p = productOf.get(productKey(b));
    return p ? `${titles.get(b.experienceSlug)} · ${p.title}` : (titles.get(b.experienceSlug) ?? b.experienceSlug);
  };
  const counts = new Map(tallies.map((t) => [t.s, t.n]));
  const total = tallies.reduce((n, t) => n + t.n, 0);
  const shown = status ? (counts.get(status) ?? 0) : total;
  const now = new Date().getTime();

  return (
    <div className="adm-reveal grid gap-4">
      <StatusTabs
        selected={status ?? "all"}
        tabs={[undefined, ...BOOKING_STATUSES].map((s) => ({
          key: s ?? "all",
          label: s ? s[0].toUpperCase() + s.slice(1) : "All",
          count: s ? (counts.get(s as Status) ?? 0) : total,
          href: href({ status: s, page: undefined, ref: undefined }),
        }))}
      />
      <div className="flex flex-wrap items-center justify-between gap-3">
        <InboxToolbar
          filters={{
            status, q, exp, method: query.method, tripFrom: query.tripFrom, tripTo: query.tripTo, recFrom: query.recFrom, recTo: query.recTo,
            gmin: query.guestsMin?.toString(), gmax: query.guestsMax?.toString(), sort, dir,
          }}
          active={filters}
          clearHref={filters > 0 || q || query.sort ? (status ? `/admin/bookings?status=${status}` : "/admin/bookings") : undefined}
          experiences={experiences.map((x) => ({ slug: x.slug, title: x.title }))}
          methods={[...contactMethods]}
          sorts={SORTS}
        />
        <p className="m-0 text-caption-1-medium text-text-secondary tabular-nums" role="status">
          {shown} {shown === 1 ? "request" : "requests"}
          {filters > 0 && ` · ${filters} ${filters === 1 ? "filter" : "filters"} on`}
        </p>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card>
          {list.length === 0 ? (
            <p className="m-0 p-6 text-body-regular text-text-secondary">{q || status || filters ? "No requests match these filters." : "No booking requests yet. They appear here as soon as someone books."}</p>
          ) : (
            <ul className="adm-queue">
              {list.map((b, i) => (
                <li key={b.reference} className="adm-rise" style={rise(i)}>
                  <Link href={href({ ref: b.reference })} className="adm-row adm-press" data-selected={b.reference === sel?.reference}>
                    <span className="min-w-0">
                      <span className="block truncate text-body-medium text-text-primary">{b.name}</span>
                      <span className="block truncate text-caption-1-medium text-text-secondary">
                        {label({ experienceSlug: b.slug, productSlug: b.productSlug })} · {formatDate(b.date)} · {b.guests} guests
                      </span>
                    </span>
                    <span className="ml-auto flex items-center gap-3">
                      {b.status === "new" && (
                        <span className="adm-age" data-stale={waiting(b.createdAt, now).stale}>
                          {waiting(b.createdAt, now).label}
                        </span>
                      )}
                      <Badge tone={b.status} />
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
          <InboxPager page={page} totalPages={Math.max(page, Math.ceil(shown / PAGE))} base={href({ page: undefined, ref: undefined })} />
        </Card>

        <div className="lg:sticky lg:top-4" key={sel?.reference}>
          {sel ? (
            <Card
              title={sel.reference}
              aside={
                <Link href={`/admin/bookings/${sel.reference}`} className="text-body-medium text-accent-600 hover:text-accent-700">
                  Full details
                </Link>
              }
              className="adm-reveal"
            >
              <dl className="adm-card-body m-0 grid grid-cols-[max-content_1fr] gap-x-6 gap-y-2">
                {(
                  [
                    ["Guest", sel.contactName],
                    ["Contact", `${sel.contactMethod}: ${sel.contactValue}`],
                    ["Experience", label(sel)],
                    ["Trip", `${formatDate(sel.date)} · ${sel.time}`],
                    ["Guests", String(sel.guests)],
                    ["Notes", sel.notes || "—"],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt className="text-body-regular text-text-secondary">{k}</dt>
                    <dd className="m-0 whitespace-pre-wrap break-words text-body-regular text-text-primary">{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="adm-card-body border-t border-separator-border pt-4">
                <ActionForm action={setBookingStatus.bind(null, sel.reference)} submit="Save status" className="flex flex-wrap items-end gap-3">
                  <StatusSelect defaultValue={sel.status} options={statusOptions(sel.status, productOf.get(productKey(sel))?.own ?? true)} />
                </ActionForm>
              </div>
            </Card>
          ) : (
            <Card>
              <p className="m-0 p-6 text-body-regular text-text-secondary">Select a request to read it here.</p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

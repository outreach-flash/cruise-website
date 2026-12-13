import type { CSSProperties } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { and, asc, count, desc, eq, gte, like, lte, or, type SQL } from "drizzle-orm";
import { Suspense } from "react";
import { getDb } from "@/db";
import { BOOKING_STATUSES, bookings } from "@/db/schema";
import { requireAbility } from "@/lib/auth/dal";
import { waiting } from "@/lib/admin/dashboard";
import { activeFilterCount, effectiveSort, parseBookingQuery, type Sort } from "@/lib/admin/booking-query";
import { formatDate } from "@/lib/booking/format";
import { contactMethods } from "@/lib/booking/schema";
import { getExperiences } from "@/lib/data/experiences";
import { ActionForm } from "../ActionForm";
import { Badge, Card, LOADING, PageHeader } from "../components";
import { setBookingStatus } from "./actions";

export const metadata: Metadata = { title: "Bookings" };

const PAGE = 20;
type Status = (typeof BOOKING_STATUSES)[number];
const SORT_LABEL: Record<Sort, string> = { received: "Received", trip: "Trip date", guests: "Guests", name: "Name" };

function FilterField({ label, id, wide, children }: { label: string; id: string; wide?: boolean; children: React.ReactNode }) {
  return (
    <div className={wide ? "grid min-w-0 gap-1 sm:col-span-2" : "grid min-w-0 gap-1"}>
      <label htmlFor={id} className="text-[12px] font-bold text-ink-700">
        {label}
      </label>
      {children}
    </div>
  );
}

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
      .select({ reference: bookings.reference, name: bookings.contactName, slug: bookings.experienceSlug, date: bookings.date, guests: bookings.guests, status: bookings.status, createdAt: bookings.createdAt })
      .from(bookings)
      .where(where)
      .orderBy(...order)
      .limit(PAGE + 1)
      .offset((page - 1) * PAGE),
    getExperiences({ includeDisabled: true }),
  ]);
  const hasNext = rows.length > PAGE;
  const list = rows.slice(0, PAGE);
  const selectedRef = ref || list[0]?.reference;
  const [sel] = selectedRef ? await db.select().from(bookings).where(eq(bookings.reference, selectedRef)).limit(1) : [];
  const titles = new Map(experiences.map((x) => [x.slug, x.title]));
  const counts = new Map(tallies.map((t) => [t.s, t.n]));
  const total = tallies.reduce((n, t) => n + t.n, 0);
  const now = new Date().getTime();

  return (
    <div className="adm-reveal grid gap-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Filter by status" className="adm-tabs">
          {[undefined, ...BOOKING_STATUSES].map((s) => (
            <Link key={s ?? "all"} href={href({ status: s, page: undefined, ref: undefined })} className="adm-tab" aria-current={s === status ? "page" : undefined}>
              {s ? s[0].toUpperCase() + s.slice(1) : "All"}
              <span className="adm-tab-count adm-tnum">{s ? (counts.get(s as Status) ?? 0) : total}</span>
            </Link>
          ))}
        </nav>
        <p className="m-0 text-[13px] text-ink-700 adm-tnum" role="status">
          {total} {total === 1 ? "request" : "requests"}
          {filters > 0 && ` · ${filters} ${filters === 1 ? "filter" : "filters"} on`}
        </p>
      </div>

      <form action="/admin/bookings" role="search" aria-label="Search, filter and sort bookings" className="adm-card grid gap-3 p-4">
        {status && <input type="hidden" name="status" value={status} />}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <FilterField label="Search" id="q">
            <input id="q" name="q" defaultValue={q} placeholder="Name, reference or contact" className="field-input" />
          </FilterField>
          <FilterField label="Experience" id="exp">
            <select id="exp" name="exp" defaultValue={exp} className="field-input">
              <option value="">All experiences</option>
              {experiences.map((x) => (
                <option key={x.slug} value={x.slug}>
                  {x.title}
                </option>
              ))}
            </select>
          </FilterField>
          <FilterField label="Contact method" id="method">
            <select id="method" name="method" defaultValue={query.method ?? ""} className="field-input">
              <option value="">Any</option>
              {contactMethods.map((m) => (
                <option key={m} value={m}>
                  {m[0].toUpperCase() + m.slice(1)}
                </option>
              ))}
            </select>
          </FilterField>
          <FilterField label="Guests" id="gmin">
            <span className="grid grid-cols-2 gap-2 [&>input]:min-w-0">
              <input id="gmin" name="gmin" type="number" min={0} inputMode="numeric" defaultValue={query.guestsMin} placeholder="Min" aria-label="Minimum guests" className="field-input" />
              <input name="gmax" type="number" min={0} inputMode="numeric" defaultValue={query.guestsMax} placeholder="Max" aria-label="Maximum guests" className="field-input min-w-0" />
            </span>
          </FilterField>
          <FilterField label="Trip date" id="tripFrom" wide>
            <span className="grid grid-cols-2 gap-2 [&>input]:min-w-0">
              <input id="tripFrom" name="tripFrom" type="date" defaultValue={query.tripFrom} aria-label="Trip from" className="field-input" />
              <input name="tripTo" type="date" defaultValue={query.tripTo} aria-label="Trip to" className="field-input min-w-0" />
            </span>
          </FilterField>
          <FilterField label="Received" id="recFrom" wide>
            <span className="grid grid-cols-2 gap-2 [&>input]:min-w-0">
              <input id="recFrom" name="recFrom" type="date" defaultValue={query.recFrom} aria-label="Received from" className="field-input" />
              <input name="recTo" type="date" defaultValue={query.recTo} aria-label="Received to" className="field-input min-w-0" />
            </span>
          </FilterField>
          <FilterField label="Sort by" id="sort">
            <select id="sort" name="sort" defaultValue={sort} className="field-input">
              {(Object.entries(SORT_LABEL) as [Sort, string][]).map(([k, label]) => (
                <option key={k} value={k}>
                  {label}
                </option>
              ))}
            </select>
          </FilterField>
          <FilterField label="Order" id="dir">
            <select id="dir" name="dir" defaultValue={dir} className="field-input">
              <option value="desc">{sort === "name" ? "Z to A" : sort === "trip" ? "Latest first" : sort === "guests" ? "Most first" : "Newest first"}</option>
              <option value="asc">{sort === "name" ? "A to Z" : sort === "trip" ? "Soonest first" : sort === "guests" ? "Fewest first" : "Oldest first"}</option>
            </select>
          </FilterField>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button className="primary-button adm-press" type="submit">
            Apply
          </button>
          {(filters > 0 || q || query.sort) && (
            <Link href={status ? `/admin/bookings?status=${status}` : "/admin/bookings"} className="ghost-button adm-press">
              Clear all
            </Link>
          )}
        </div>
      </form>

      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
        <Card>
          {list.length === 0 ? (
            <p className="m-0 p-6 text-ink-700">{q || status || filters ? "No requests match these filters." : "No booking requests yet. They appear here as soon as someone books."}</p>
          ) : (
            <ul className="adm-queue">
              {list.map((b, i) => (
                <li key={b.reference} className="adm-rise" style={rise(i)}>
                  <Link href={href({ ref: b.reference })} className="adm-row adm-press" data-selected={b.reference === sel?.reference}>
                    <span className="min-w-0">
                      <span className="block truncate font-bold">{b.name}</span>
                      <span className="block truncate text-[13px] text-ink-700">
                        {titles.get(b.slug) ?? b.slug} · {formatDate(b.date)} · {b.guests} guests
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
          {(page > 1 || hasNext) && (
            <div className="flex items-center justify-between border-t border-[var(--adm-line)] px-4 py-3">
              {page > 1 ? (
                <Link className="text-link" href={href({ page: page > 2 ? String(page - 1) : undefined, ref: undefined })}>
                  ← Newer
                </Link>
              ) : (
                <span />
              )}
              <span className="adm-tnum text-[13px] text-ink-700">Page {page}</span>
              {hasNext ? (
                <Link className="text-link" href={href({ page: String(page + 1), ref: undefined })}>
                  Older →
                </Link>
              ) : (
                <span />
              )}
            </div>
          )}
        </Card>

        <div className="lg:sticky lg:top-4" key={sel?.reference}>
          {sel ? (
            <Card
              title={sel.reference}
              aside={
                <Link href={`/admin/bookings/${sel.reference}`} className="text-link">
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
                    ["Experience", titles.get(sel.experienceSlug) ?? sel.experienceSlug],
                    ["Trip", `${formatDate(sel.date)} · ${sel.time}`],
                    ["Guests", String(sel.guests)],
                    ["Notes", sel.notes || "—"],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k} className="contents">
                    <dt className="text-ink-700">{k}</dt>
                    <dd className="m-0 whitespace-pre-wrap break-words">{v}</dd>
                  </div>
                ))}
              </dl>
              <div className="adm-card-body border-t border-[var(--adm-line)] pt-4">
                <ActionForm action={setBookingStatus.bind(null, sel.reference)} submit="Save status" className="flex flex-wrap items-end gap-3">
                  <div className="grid gap-1">
                    <label className="field-label" htmlFor="status">
                      Move this request to
                    </label>
                    <select id="status" name="status" defaultValue={sel.status} className="field-input">
                      {BOOKING_STATUSES.map((s) => (
                        <option key={s} value={s}>
                          {s[0].toUpperCase() + s.slice(1)}
                        </option>
                      ))}
                    </select>
                  </div>
                </ActionForm>
              </div>
            </Card>
          ) : (
            <Card>
              <p className="m-0 p-6 text-ink-700">Select a request to read it here.</p>
            </Card>
          )}
        </div>
      </div>
    </div>
  );
}

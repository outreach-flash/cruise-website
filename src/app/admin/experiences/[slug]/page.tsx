import type { CSSProperties, ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { and, count, eq, gte, isNull, lte, ne } from "drizzle-orm";
import { getDb } from "@/db";
import { bookings } from "@/db/schema";
import { addDays } from "@/lib/admin/booking-stats";
import { experienceWarnings, nextBookable } from "@/lib/admin/dashboard";
import { EXPERIENCE_FORM_FIELDS } from "@/lib/admin/experience-form";
import { requireAbility } from "@/lib/auth/dal";
import { formatDate, formatFromPrice } from "@/lib/booking/format";
import { todayISO } from "@/lib/booking/format";
import { getExperience } from "@/lib/data/experiences";
import { restoreExperience, updateExperience } from "./actions";
import { Badge, LOADING, formatStamp } from "../../components";
import { RollNumber } from "../../RollNumber";
import { ExperienceForm } from "./ExperienceForm";
import { LiveSwitch } from "./LiveSwitch";
import { BackLink } from "../../BackLink";
import { ButtonLink } from "@/components/base/buttons/button";
import { RiExternalLinkLine } from "@remixicon/react";

export const metadata: Metadata = { title: "Edit experience" };

// Admin edit screens may block on the session and the slug (no static shell per experience).
export const instant = false;

export default function EditExperiencePage({ params }: PageProps<"/admin/experiences/[slug]">) {
  return (
    <>
      <BackLink href="/admin/experiences" parent="Experiences" />
      <Suspense fallback={LOADING}>
        <Editor params={params} />
      </Suspense>
    </>
  );
}

const rise = (i: number) => ({ "--i": i }) as CSSProperties;

function Stat({ label, hint, href, accent, children }: { label: string; hint: string; href?: string; accent?: boolean; children: ReactNode }) {
  const body = (
    <>
      <p className="m-0 text-caption-1-semibold text-text-secondary">{label}</p>
      <p className="adm-kpi-value adm-tnum m-0 mt-1">{children}</p>
      <p className="m-0 mt-1 text-caption-1-medium text-text-tertiary">{hint}</p>
    </>
  );
  return href ? (
    <Link href={href} className="adm-kpi adm-press focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-border-focus-ring" data-accent={accent}>
      {body}
    </Link>
  ) : (
    <div className="adm-kpi" data-accent={accent}>{body}</div>
  );
}

async function Editor({ params }: Pick<PageProps<"/admin/experiences/[slug]">, "params">) {
  const { ability } = await requireAbility("update", "Experience");
  const { slug } = await params;
  const record = await getExperience(slug, { includeDisabled: true });
  if (!record) notFound();
  const editable = EXPERIENCE_FORM_FIELDS.filter((field) => ability.can("update", "Experience", field));

  const today = todayISO();
  const warnings = experienceWarnings(record, today);
  const next = nextBookable(record, today);
  const price = formatFromPrice(record);

  // Two narrow reads for the header, only for staff who may see bookings: awaiting-reply count and trips in the next 30 days.
  let awaiting = 0;
  let upcoming = 0;
  const showBookings = ability.can("read", "Booking");
  if (showBookings) {
    const db = await getDb();
    const [[a], [u]] = await Promise.all([
      db.select({ n: count() }).from(bookings).where(and(eq(bookings.experienceSlug, slug), eq(bookings.status, "new"), isNull(bookings.deletedAt))),
      db
        .select({ n: count() })
        .from(bookings)
        .where(and(eq(bookings.experienceSlug, slug), ne(bookings.status, "cancelled"), gte(bookings.date, today), lte(bookings.date, addDays(today, 30)), isNull(bookings.deletedAt))),
    ]);
    awaiting = a?.n ?? 0;
    upcoming = u?.n ?? 0;
  }

  return (
    <>
      <header className="adm-xhead adm-rise" style={rise(0)}>
        <div className="min-w-0">
          <h1 className="m-0 text-title-1-medium text-text-primary">{record.title}</h1>
          <p className="m-0 mt-1 text-body-regular text-text-secondary">
            {record.tripType} · Updated {formatStamp(record.updatedAt)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <LiveSwitch slug={slug} enabled={record.enabled} canEdit={ability.can("update", "Experience", "enabled")} />
          <ButtonLink variant="secondary" href={`/experiences/${slug}`} trailingIcon={RiExternalLinkLine}>
            View public page
          </ButtonLink>
        </div>
      </header>

      <div className="adm-kpis adm-rise mt-4" style={rise(1)}>
        <Stat label="Price" hint={record.price.unit === "per_charter" ? "Per charter" : record.price.unit === "quote" ? "Guests request a quote" : "Per guest"}>
          {price.value}
        </Stat>
        <Stat label="Next bookable" hint={next ? "First open day" : "Nothing open in 60 days"}>
          {next ? formatDate(next) : "—"}
        </Stat>
        {showBookings && (
          <>
            <Stat label="Awaiting reply" hint="New requests" href={`/admin/bookings?status=new&exp=${slug}`} accent={awaiting > 0}>
              <RollNumber value={awaiting} />
            </Stat>
            <Stat label="Trips, next 30 days" hint="Not cancelled" href={`/admin/bookings?exp=${slug}`}>
              <RollNumber value={upcoming} />
            </Stat>
          </>
        )}
      </div>

      {warnings.length > 0 && (
        <ul className="adm-rise m-0 mt-3 flex list-none flex-wrap gap-2 p-0" style={rise(2)}>
          {warnings.map((w) => (
            <li key={w}>
              <Badge tone="warn">⚠ {w}</Badge>
            </li>
          ))}
        </ul>
      )}

      {/* slug is bound here on the server; the client never supplies which experience to update. */}
      <ExperienceForm
        record={record}
        editable={editable}
        action={updateExperience.bind(null, slug)}
        undo={restoreExperience.bind(null, slug)}
      />
    </>
  );
}

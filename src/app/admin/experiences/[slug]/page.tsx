import type { CSSProperties, ReactNode } from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { and, count, eq, gte, isNull, lte, ne } from "drizzle-orm";
import { getDb } from "@/db";
import { bookings } from "@/db/schema";
import { addDays } from "@/lib/admin/booking-stats";
import { requireAbility } from "@/lib/auth/dal";
import { todayISO } from "@/lib/booking/format";
import { EDITOR_EXPERIENCE_FIELDS } from "@/lib/auth/ability";
import { getAdminExperience, getAdminProducts } from "@/lib/data/experiences";
import { deleteExperience, restoreExperience, setExperienceEnabled, updateExperience } from "./actions";
import { Card, LOADING, formatStamp } from "../../components";
import { RollNumber } from "../../RollNumber";
import { DeleteConfirm } from "../../DeleteConfirm";
import { GroupForm } from "./GroupForm";
import { LiveSwitch } from "./LiveSwitch";
import { ProductsTable } from "./ProductsTable";
import { ActionForm } from "../../ActionForm";
import { Input } from "@/components/base/input/input";
import { Segmented } from "./products/[product]/controls";
import { createProduct } from "./products/[product]/actions";
import { productWarnings } from "@/lib/admin/dashboard";
import { formatFromPrice } from "@/lib/booking/format";
import { BackLink } from "../../BackLink";
import { ButtonLink } from "@/components/base/buttons/button";
import { RiExternalLinkLine } from "@remixicon/react";

export const metadata: Metadata = { title: "Experience" };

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
  const [record, productList] = await Promise.all([getAdminExperience(slug), getAdminProducts(slug)]);
  if (!record) notFound();
  const canManageProducts = ability.can("manage", "Product");
  const editable = EDITOR_EXPERIENCE_FIELDS.filter((field) => ability.can("update", "Experience", field));

  // Two narrow reads for the header, only for staff who may see bookings: awaiting-reply count and trips in the next 30 days.
  // Experience-level: they cover every product of this experience.
  const today = todayISO();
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
          <h1 className="m-0 text-title-1-medium text-text-primary">{record.title || "Untitled experience"}</h1>
          <p className="m-0 mt-1 text-body-regular text-text-secondary">
            {record.tripType || "No subtitle yet"} · Updated {formatStamp(record.updatedAt)}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {/* slug is bound here on the server; the client never supplies which experience to change. */}
          <LiveSwitch enabled={record.enabled} canEdit={ability.can("update", "Experience", "enabled")} onChange={setExperienceEnabled.bind(null, slug)} />
          <ButtonLink variant="secondary" href={`/experiences/${slug}`} trailingIcon={RiExternalLinkLine}>
            View public page
          </ButtonLink>
        </div>
      </header>

      {showBookings && (
        <div className="adm-kpis adm-rise mt-4" style={rise(1)}>
          <Stat label="Awaiting reply" hint="New requests" href={`/admin/bookings?status=new&exp=${slug}`} accent={awaiting > 0}>
            <RollNumber value={awaiting} />
          </Stat>
          <Stat label="Trips, next 30 days" hint="Not cancelled" href={`/admin/bookings?exp=${slug}`}>
            <RollNumber value={upcoming} />
          </Stat>
        </div>
      )}

      <Card title="Details" className="adm-rise mt-4">
        <GroupForm record={record} editable={editable} action={updateExperience.bind(null, slug)} undo={restoreExperience.bind(null, slug)} />
      </Card>

      <Card title="Products" className="adm-rise mt-4">
        <ProductsTable
          experience={slug}
          canManage={canManageProducts}
          rows={productList.map((p) => ({
            slug: p.slug, title: p.title, company: p.company, own: p.own, featured: p.featured, enabled: p.enabled,
            from: formatFromPrice(p).value, warnings: productWarnings(p, today),
          }))}
        />
        {canManageProducts && (
          <ActionForm action={createProduct.bind(null, slug)} submit="Create product" className="adm-card-body flex flex-wrap items-end gap-3 border-t border-separator-border">
            <Input name="title" label="New product" placeholder="e.g. Harbour Supper" isRequired />
            <Input name="company" label="Company" placeholder="Who runs it" isRequired />
            <Segmented name="own" label="Run by" defaultValue="true" options={[{ value: "true", label: "Own" }, { value: "false", label: "Partner" }]} />
          </ActionForm>
        )}
      </Card>

      {ability.can("manage", "Experience") && (
        <Card title="Delete" className="adm-rise mt-4">
          <DeleteConfirm
            className="adm-card-body grid gap-2"
            label="Delete experience"
            question={`Delete this experience and its ${productList.length} ${productList.length === 1 ? "product" : "products"}? They disappear from the site and the admin. Existing bookings stay.`}
            action={deleteExperience.bind(null, slug)}
            redirectTo="/admin/experiences"
          />
        </Card>
      )}
    </>
  );
}

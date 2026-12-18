import { index, integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { BookingMode, Experience, Product, ExperienceOptions, PriceRule } from "@/content/types";
import type { PriceSummary } from "@/lib/booking/pricing";

const json = <T>(name: string) => text(name, { mode: "json" }).$type<T>();

/** Experience groups: home card + Voyage chapter. Bookable details live on `products`. */
export const experiences = sqliteTable("experiences", {
  slug: text("slug").primaryKey(),
  title: text("title").notNull(),
  tripType: text("trip_type").notNull(),
  index: text("index").notNull(),
  shortName: text("short_name").notNull(),
  time: text("time").notNull(),
  meta: text("meta").notNull(),
  description: text("description").notNull(),
  chapter: json<Experience["chapter"]>("chapter").notNull(),
  image: json<Experience["image"]>("image").notNull(),
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  deletedAt: text("deleted_at"),
  updatedAt: text("updated_at").notNull(),
});

/** Bookable offerings; each belongs to one experience. `company` and `own` are admin-only. */
export const products = sqliteTable("products", {
  slug: text("slug").primaryKey(),
  experienceSlug: text("experience_slug").notNull(),
  title: text("title").notNull(),
  tripType: text("trip_type").notNull(),
  description: text("description").notNull(),
  location: text("location").notNull(),
  duration: text("duration").notNull(),
  highlight: text("highlight").notNull(),
  overview: text("overview").notNull(),
  bookingMode: text("booking_mode").$type<BookingMode>().notNull(),
  price: json<Product["price"]>("price").notNull(),
  image: json<Product["image"]>("image").notNull(),
  gallery: json<Product["gallery"]>("gallery").notNull(),
  highlights: json<string[]>("highlights").notNull(),
  schedule: json<Product["schedule"]>("schedule").notNull(),
  inclusions: json<string[]>("inclusions").notNull(),
  exclusions: json<string[]>("exclusions").notNull(),
  meetingPoint: json<Product["meetingPoint"]>("meeting_point").notNull(),
  policies: json<string[]>("policies").notNull(),
  options: json<ExperienceOptions>("options").notNull(),
  blockedDates: json<string[]>("blocked_dates").notNull().default([]),
  priceRules: json<PriceRule[]>("price_rules").notNull().default([]),
  placeholder: integer("placeholder", { mode: "boolean" }).notNull(),
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  bookingOpensOn: text("booking_opens_on"),
  bookingClosesOn: text("booking_closes_on"),
  company: text("company").notNull().default(""),
  own: integer("own", { mode: "boolean" }).notNull().default(false),
  featured: integer("featured", { mode: "boolean" }).notNull().default(false),
  deletedAt: text("deleted_at"),
  updatedAt: text("updated_at").notNull(),
}, (t) => [index("products_experience_idx").on(t.experienceSlug, t.sortOrder)]);

export const BOOKING_STATUSES = ["new", "contacted", "forwarded", "confirmed", "cancelled"] as const;

export const bookings = sqliteTable("bookings", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  reference: text("reference").notNull().unique(),
  experienceSlug: text("experience_slug").notNull(),
  productSlug: text("product_slug").notNull().default(""),
  date: text("date").notNull(),
  time: text("time").notNull(),
  durationId: text("duration_id"),
  packageId: text("package_id"),
  extras: json<string[]>("extras").notNull(),
  guests: integer("guests").notNull(),
  contactName: text("contact_name").notNull(),
  contactMethod: text("contact_method").notNull(),
  contactValue: text("contact_value").notNull(),
  notes: text("notes"),
  priceSummary: json<PriceSummary>("price_summary").notNull(),
  /** Answers to client-defined booking fields, keyed by field key. */
  custom: json<Record<string, string | number | boolean>>("custom").notNull().default({}),
  status: text("status").$type<(typeof BOOKING_STATUSES)[number]>().notNull().default("new"),
  deletedAt: text("deleted_at"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
}, (t) => [
  // Inbox tabs and the dashboard queue filter by status and order by age; trips filter by date.
  index("bookings_status_created_idx").on(t.status, t.createdAt),
  index("bookings_date_idx").on(t.date),
  index("bookings_experience_created_idx").on(t.experienceSlug, t.createdAt),
]);

export const BOOKING_FIELD_TYPES = ["text", "longtext", "number", "yesno", "choice", "date"] as const;

/** Extra booking questions the client defines. `filledBy` decides who answers: guests on the booking form, or staff. */
export const bookingFields = sqliteTable("booking_fields", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  /** Stable key stored in `bookings.custom`; never changes after creation. */
  key: text("key").notNull().unique(),
  label: text("label").notNull(),
  type: text("type").$type<(typeof BOOKING_FIELD_TYPES)[number]>().notNull(),
  options: json<string[]>("options").notNull().default([]),
  filledBy: text("filled_by").$type<"staff" | "customer">().notNull(),
  required: integer("required", { mode: "boolean" }).notNull().default(false),
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(true),
  position: integer("position").notNull().default(0),
  /** Experience slugs this field applies to; empty means all. */
  experiences: json<string[]>("experiences").notNull().default([]),
  createdAt: text("created_at").notNull(),
});

/** One row per staff change to a booking, with who and what (old and new values). */
export const bookingEvents = sqliteTable("booking_events", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  bookingId: integer("booking_id").notNull().references(() => bookings.id, { onDelete: "cascade" }),
  at: text("at").notNull(),
  actorId: text("actor_id").notNull(),
  actorName: text("actor_name").notNull(),
  changes: json<{ field: string; from: unknown; to: unknown }[]>("changes").notNull(),
}, (t) => [index("booking_events_booking_idx").on(t.bookingId, t.at)]);

/** Uploaded photos in R2. `key` is `<sha256>-<width>x<height>.<ext>` (see `src/lib/media.ts`), `src` is `/media/<key>`. */
export const media = sqliteTable("media", {
  key: text("key").primaryKey(),
  src: text("src").notNull(),
  width: integer("width").notNull(),
  height: integer("height").notNull(),
  alt: text("alt").notNull().default(""),
  createdAt: text("created_at").notNull(),
  deletedAt: text("deleted_at"),
});

export * from "./auth-schema";

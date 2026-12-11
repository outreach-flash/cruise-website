import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { BookingMode, Experience, ExperienceOptions } from "@/content/types";
import type { PriceSummary } from "@/lib/booking/pricing";

const json = <T>(name: string) => text(name, { mode: "json" }).$type<T>();

export const experiences = sqliteTable("experiences", {
  slug: text("slug").primaryKey(),
  title: text("title").notNull(),
  tripType: text("trip_type").notNull(),
  index: text("index").notNull(),
  shortName: text("short_name").notNull(),
  time: text("time").notNull(),
  meta: text("meta").notNull(),
  description: text("description").notNull(),
  location: text("location").notNull(),
  duration: text("duration").notNull(),
  highlight: text("highlight").notNull(),
  overview: text("overview").notNull(),
  bookingMode: text("booking_mode").$type<BookingMode>().notNull(),
  chapter: json<Experience["chapter"]>("chapter").notNull(),
  price: json<Experience["price"]>("price").notNull(),
  image: json<Experience["image"]>("image").notNull(),
  gallery: json<Experience["gallery"]>("gallery").notNull(),
  highlights: json<string[]>("highlights").notNull(),
  schedule: json<Experience["schedule"]>("schedule").notNull(),
  inclusions: json<string[]>("inclusions").notNull(),
  exclusions: json<string[]>("exclusions").notNull(),
  meetingPoint: json<Experience["meetingPoint"]>("meeting_point").notNull(),
  policies: json<string[]>("policies").notNull(),
  options: json<ExperienceOptions>("options").notNull(),
  blockedDates: json<string[]>("blocked_dates").notNull().default([]),
  placeholder: integer("placeholder", { mode: "boolean" }).notNull(),
  enabled: integer("enabled", { mode: "boolean" }).notNull().default(true),
  sortOrder: integer("sort_order").notNull().default(0),
  bookingOpensOn: text("booking_opens_on"),
  bookingClosesOn: text("booking_closes_on"),
  updatedAt: text("updated_at").notNull(),
});

export const BOOKING_STATUSES = ["new", "contacted", "confirmed", "cancelled"] as const;

export const bookings = sqliteTable("bookings", {
  id: integer("id").primaryKey({ autoIncrement: true }),
  reference: text("reference").notNull().unique(),
  experienceSlug: text("experience_slug").notNull(),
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
  status: text("status").$type<(typeof BOOKING_STATUSES)[number]>().notNull().default("new"),
  createdAt: text("created_at").notNull(),
  updatedAt: text("updated_at").notNull(),
});

export * from "./auth-schema";

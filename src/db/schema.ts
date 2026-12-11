import { integer, sqliteTable, text } from "drizzle-orm/sqlite-core";
import type { BookingMode, Experience, ExperienceOptions } from "@/content/types";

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

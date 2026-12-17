// Usage: npx tsx scripts/seed-experiences.ts
// then:  npx wrangler d1 execute DB --local --file scripts/seed-experiences.sql
// Each seed entry becomes one experience and its single own product with the same slug.
import { writeFileSync } from "node:fs";
import { experiences } from "../src/content/experiences";

const q = (v: unknown) => (v === null ? "NULL" : `'${String(v).replaceAll("'", "''")}'`);
const j = (v: unknown) => q(JSON.stringify(v));
const now = new Date().toISOString();

const rows = experiences.flatMap((e, i) => [
  `INSERT OR REPLACE INTO experiences (slug, title, trip_type, "index", short_name, time, meta, description, chapter, image, enabled, sort_order, deleted_at, updated_at) VALUES (${[
    q(e.slug), q(e.title), q(e.tripType), q(e.index), q(e.shortName), q(e.time), q(e.meta), q(e.description),
    j(e.chapter), j(e.image), 1, i, "NULL", q(now),
  ].join(", ")});`,
  `INSERT OR REPLACE INTO products (slug, experience_slug, title, trip_type, description, location, duration, highlight, overview, booking_mode, price, image, gallery, highlights, schedule, inclusions, exclusions, meeting_point, policies, options, blocked_dates, price_rules, placeholder, enabled, sort_order, booking_opens_on, booking_closes_on, company, own, featured, deleted_at, updated_at) VALUES (${[
    q(e.slug), q(e.slug), q(e.title), q(e.tripType), q(e.description),
    q(e.location), q(e.duration), q(e.highlight), q(e.overview), q(e.bookingMode),
    j(e.price), j(e.image), j(e.gallery), j(e.highlights), j(e.schedule), j(e.inclusions),
    j(e.exclusions), j(e.meetingPoint), j(e.policies), j(e.options), j([]), j([]),
    e.placeholder ? 1 : 0, 1, 0, "NULL", "NULL", q("The Waterline"), 1, 0, "NULL", q(now),
  ].join(", ")});`,
]);

writeFileSync("scripts/seed-experiences.sql", rows.join("\n") + "\n");
console.log(`wrote ${experiences.length} rows`);

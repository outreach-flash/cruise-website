import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { drizzle } from "drizzle-orm/sqlite-proxy";
import { experiences as content } from "@/content/experiences";
import * as schema from "@/db/schema";
import { experiences, products } from "@/db/schema";

type Method = "run" | "all" | "values" | "get";
type Stmt = { setReturnArrays(on: boolean): void; run(...a: unknown[]): unknown; all(...a: unknown[]): unknown[]; get(...a: unknown[]): unknown };
type Sqlite = { exec(q: string): void; prepare(q: string): Stmt };
// @types/node 20 has no node:sqlite types; the module itself exists at runtime (Node 22.5+).
const { DatabaseSync } = process.getBuiltinModule("node:sqlite") as unknown as { DatabaseSync: new (path: string) => Sqlite };

export type TestDb = ReturnType<typeof createTestDb>["db"];

/**
 * A real SQLite database (Node's built-in `node:sqlite`, the engine D1 runs on) with the project's own
 * migrations applied, wrapped in the same Drizzle schema the app uses. Integration tests point `getDb` at it,
 * so queries, constraints and soft-delete filters run for real instead of against stubs.
 */
export function createTestDb() {
  const sqlite = new DatabaseSync(":memory:");
  const dir = join(process.cwd(), "drizzle");
  for (const file of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
    for (const statement of readFileSync(join(dir, file), "utf8").split("--> statement-breakpoint")) {
      if (statement.trim()) sqlite.exec(statement);
    }
  }

  const run = (sql: string, params: unknown[], method: Method) => {
    const stmt = sqlite.prepare(sql);
    stmt.setReturnArrays(true);
    if (method === "run") {
      stmt.run(...params);
      return { rows: [] as unknown[] };
    }
    if (method === "get") return { rows: (stmt.get(...params) ?? []) as unknown[] };
    return { rows: stmt.all(...params) as unknown[] };
  };
  const db = drizzle(async (sql, params, method) => run(sql, params, method), async (queries) => queries.map((q) => run(q.sql, q.params, q.method)), { schema });
  return { db, sqlite };
}

const NOW = "2026-01-01T00:00:00.000Z";
const group = (e: (typeof content)[number], sortOrder: number) => ({
  slug: e.slug, title: e.title, tripType: e.tripType, index: e.index, shortName: e.shortName, time: e.time, meta: e.meta,
  description: e.description, chapter: e.chapter, image: e.image, enabled: true, sortOrder, deletedAt: null, updatedAt: NOW,
});
const product = (e: (typeof content)[number]) => ({
  slug: e.slug, experienceSlug: e.slug, title: e.title, tripType: e.tripType, description: e.description, location: e.location,
  duration: e.duration, highlight: e.highlight, overview: e.overview, bookingMode: e.bookingMode, price: e.price, image: e.image,
  gallery: e.gallery, highlights: e.highlights, schedule: e.schedule, inclusions: e.inclusions, exclusions: e.exclusions,
  meetingPoint: e.meetingPoint, policies: e.policies, options: e.options, blockedDates: [], priceRules: [], placeholder: e.placeholder,
  enabled: true, sortOrder: 0, bookingOpensOn: null, bookingClosesOn: null, company: "The Waterline", own: true, featured: false,
  deletedAt: null, updatedAt: NOW,
});

/** Same shape as `scripts/seed-experiences.sql`: each content entry is one experience plus its own product of the same slug. */
export async function seedContent(db: TestDb) {
  for (const [i, e] of content.entries()) {
    await db.insert(experiences).values(group(e, i));
    await db.insert(products).values(product(e));
  }
  return content.map((e) => e.slug);
}

/** A partner product (another operator's offering, `own: false`) cloned from the first content entry's product. */
export async function addPartnerProduct(db: TestDb, experienceSlug: string, overrides: Partial<typeof products.$inferInsert> = {}) {
  const row = { ...product(content[0]), slug: `${experienceSlug}-partner`, experienceSlug, title: "Partner Supper", company: "Harbour Co", own: false, sortOrder: 1, ...overrides };
  await db.insert(products).values(row);
  return row;
}

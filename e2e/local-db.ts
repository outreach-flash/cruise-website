import { readdirSync } from "node:fs";
import { join } from "node:path";

type Stmt = { all(...a: unknown[]): Record<string, unknown>[] };
type Sqlite = { prepare(q: string): Stmt; close(): void };
// @types/node 20 has no node:sqlite types; the module exists at runtime (Node 22.5+).
const { DatabaseSync } = process.getBuiltinModule("node:sqlite") as unknown as { DatabaseSync: new (p: string, o: { readOnly: boolean }) => Sqlite };

const D1_DIR = join(process.cwd(), ".wrangler/state/v3/d1/miniflare-D1DatabaseObject");

export type LiveProduct = { slug: string; experienceSlug: string; title: string; company: string; own: boolean; featured: boolean };

/** What the guest site should show, read straight from the local D1 that `next dev` serves. Read-only. */
export function readLiveCatalog(): { experiences: { slug: string; title: string; products: LiveProduct[] }[] } {
  const file = readdirSync(D1_DIR).filter((f) => f.endsWith(".sqlite") && f !== "metadata.sqlite").map((f) => join(D1_DIR, f)).find(hasCatalog);
  if (!file) throw new Error(`No local D1 with an experiences table in ${D1_DIR}. Run npm run db:migrate:local and the seed first (docs/local-testing.md).`);
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    const exps = db.prepare("SELECT slug, title FROM experiences WHERE enabled = 1 AND deleted_at IS NULL ORDER BY sort_order").all();
    const prods = db.prepare("SELECT slug, experience_slug, title, company, own, featured FROM products WHERE enabled = 1 AND deleted_at IS NULL ORDER BY featured DESC, own DESC, sort_order").all();
    return {
      experiences: exps.map((e) => ({
        slug: String(e.slug),
        title: String(e.title),
        products: prods
          .filter((p) => p.experience_slug === e.slug)
          .map((p) => ({ slug: String(p.slug), experienceSlug: String(p.experience_slug), title: String(p.title), company: String(p.company), own: p.own === 1, featured: p.featured === 1 })),
      })),
    };
  } finally {
    db.close();
  }
}

function hasCatalog(file: string): boolean {
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    // An older D1 file from before the products migration can sit next to the current one; only the migrated schema is served.
    return db.prepare("SELECT name FROM pragma_table_info('products') WHERE name = 'deleted_at'").all().length > 0;
  } finally {
    db.close();
  }
}

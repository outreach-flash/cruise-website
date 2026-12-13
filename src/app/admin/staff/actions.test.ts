import { beforeEach, describe, expect, it, vi } from "vitest";

type Stmt = { run(...a: unknown[]): { changes: number | bigint }; all(...a: unknown[]): unknown[]; get(...a: unknown[]): unknown };
type Sqlite = { exec(q: string): void; prepare(q: string): Stmt };
// @types/node 20 has no node:sqlite types; the module itself exists at runtime (Node 22.5+).
const { DatabaseSync } = process.getBuiltinModule("node:sqlite") as unknown as { DatabaseSync: new (path: string) => Sqlite };

// Real SQLite behind a tiny D1-shaped wrapper, so the owner guard in the SQL itself is what gets tested.
let sql: Sqlite;
const stmt = (q: string, args: unknown[] = []) => ({
  bind: (...a: unknown[]) => stmt(q, a),
  run: async () => ({ meta: { changes: Number(sql.prepare(q).run(...args).changes) } }),
  exec: () => ({ results: sql.prepare(q).all(...args), meta: {} }),
});
const DB = {
  prepare: (q: string) => stmt(q),
  batch: async (list: ReturnType<typeof stmt>[]) => {
    sql.exec("BEGIN");
    const out = list.map((s) => s.exec());
    sql.exec("COMMIT");
    return out;
  },
};
// What the action read a moment earlier: both still owners (the race the SQL must catch).
let snapshot: { id: string; role: string }[] = [];

vi.mock("@/lib/auth/dal", () => ({ requireAbility: async () => ({ user: { id: "b", role: "owner" } }) }));
vi.mock("@opennextjs/cloudflare", () => ({ getCloudflareContext: async () => ({ env: { DB } }) }));
vi.mock("@/db", () => ({ getDb: async () => ({ select: () => ({ from: async () => snapshot }) }) }));
vi.mock("@/lib/auth/server", () => ({ getAuth: async () => ({}) }));
vi.mock("better-auth/crypto", () => ({ hashPassword: async (p: string) => p }));
vi.mock("next/cache", () => ({ refresh: () => {} }));
vi.mock("next/headers", () => ({ headers: async () => new Headers() }));

import { removeStaff, setStaffRole } from "./actions";

const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};
const roleOf = (id: string) => (sql.prepare(`SELECT role FROM "user" WHERE id = ?`).get(id) as { role: string } | undefined)?.role;

beforeEach(() => {
  sql = new DatabaseSync(":memory:");
  sql.exec(`CREATE TABLE "user" (id TEXT PRIMARY KEY, role TEXT, updated_at INTEGER);
    CREATE TABLE session (id TEXT, user_id TEXT);
    CREATE TABLE account (user_id TEXT, provider_id TEXT, password TEXT, updated_at INTEGER);
    INSERT INTO "user" VALUES ('a', 'owner', 0), ('b', 'editor', 0);
    INSERT INTO session VALUES ('s1', 'a');`);
  // Owner a already demoted b in another request; b's request still sees two owners.
  snapshot = [{ id: "a", role: "owner" }, { id: "b", role: "owner" }];
});

describe("staff actions keep at least one owner even when the app check is stale", () => {
  it("refuses to demote the last real owner", async () => {
    expect(await setStaffRole(undefined, form({ userId: "a", role: "editor" }))).toEqual({ ok: false, message: "There must always be at least one owner." });
    expect(roleOf("a")).toBe("owner");
  });

  it("refuses to remove the last real owner and keeps their sessions", async () => {
    expect(await removeStaff(undefined, form({ userId: "a" }))).toEqual({ ok: false, message: "There must always be at least one owner." });
    expect(roleOf("a")).toBe("owner");
    expect({ ...(sql.prepare("SELECT COUNT(*) AS n FROM session").get() as object) }).toEqual({ n: 1 });
  });

  it("still allows the change while another owner exists", async () => {
    sql.exec(`UPDATE "user" SET role = 'owner' WHERE id = 'b'`);
    expect(await setStaffRole(undefined, form({ userId: "a", role: "editor" }))).toEqual({ ok: true, message: "Role updated." });
    expect(roleOf("a")).toBe("editor");
  });
});

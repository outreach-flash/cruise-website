"use server";

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { hashPassword } from "better-auth/crypto";
import { refresh } from "next/cache";
import { headers } from "next/headers";
import { z } from "zod";
import { getDb } from "@/db";
import { user } from "@/db/schema";
import { ROLES, wouldLeaveNoOwner } from "@/lib/admin/staff-rules";
import { requireAbility } from "@/lib/auth/dal";
import { MIN_PASSWORD_LENGTH } from "@/lib/auth/password";
import { getAuth } from "@/lib/auth/server";
import type { ActionState } from "../ActionForm";

const LAST_OWNER = "There must always be at least one owner.";
const INVALID = { ok: false, message: "Invalid request." } as const;
const NOT_FOUND = { ok: false, message: "Staff member not found." } as const;

const userId = z.string().min(1).max(64);
const password = z
  .string()
  .min(MIN_PASSWORD_LENGTH, `Password must be ${MIN_PASSWORD_LENGTH} to 128 characters.`)
  .max(128, `Password must be ${MIN_PASSWORD_LENGTH} to 128 characters.`);

const createSchema = z.object({
  name: z.string().trim().min(1, "Enter a name.").max(100, "Enter a name."),
  email: z.string().trim().toLowerCase().pipe(z.email("Enter a valid email address.").max(254)),
  password,
  role: z.enum(ROLES),
});

const firstError = (e: z.ZodError) => ({ ok: false, message: e.issues[0]?.message ?? "Invalid request." });

/**
 * Owner-only gate plus fresh staff state for every action. All writes are raw D1 statements whose WHERE
 * clauses re-check the owner rule, so two owners demoting each other at once cannot both succeed.
 * (The Better Auth admin endpoints are blocked over HTTP in auth/options.ts.)
 */
async function ownerContext() {
  const { user: me } = await requireAbility("manage", "User");
  const { env } = await getCloudflareContext({ async: true });
  const users = await (await getDb()).select({ id: user.id, role: user.role }).from(user);
  return { me, DB: env.DB, users };
}

export async function createStaff(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { DB } = await ownerContext();
  const parsed = createSchema.safeParse(Object.fromEntries(form));
  if (!parsed.success) return firstError(parsed.error);
  const { name, email, role } = parsed.data;

  const id = crypto.randomUUID();
  const now = Date.now();
  const hash = await hashPassword(parsed.data.password);
  const [inserted] = await DB.batch([
    DB.prepare(
      `INSERT INTO "user" (id, name, email, email_verified, role, created_at, updated_at)
       SELECT ?1, ?2, ?3, 0, ?4, ?5, ?5 WHERE NOT EXISTS (SELECT 1 FROM "user" WHERE email = ?3)`,
    ).bind(id, name, email, role, now),
    DB.prepare(
      `INSERT INTO account (id, account_id, provider_id, user_id, password, created_at, updated_at)
       SELECT ?1, ?2, 'credential', ?2, ?3, ?4, ?4 WHERE EXISTS (SELECT 1 FROM "user" WHERE id = ?2)`,
    ).bind(crypto.randomUUID(), id, hash, now),
  ]);
  if (inserted.meta.changes !== 1) return { ok: false, message: "A staff member with that email already exists." };
  refresh();
  return { ok: true, message: `Added ${email} as ${role}.` };
}

export async function setStaffRole(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { DB, users } = await ownerContext();
  const parsed = z.object({ userId, role: z.enum(ROLES) }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return INVALID;
  const { userId: id, role } = parsed.data;
  if (!users.some((u) => u.id === id)) return NOT_FOUND;
  if (wouldLeaveNoOwner(users, { userId: id, role })) return { ok: false, message: LAST_OWNER };

  // getStaffUser reads the role from D1 on every request, so the change applies to open sessions at once.
  const result = await DB.prepare(
    `UPDATE "user" SET role = ?1, updated_at = ?2
     WHERE id = ?3 AND (?1 = 'owner' OR EXISTS (SELECT 1 FROM "user" WHERE role = 'owner' AND id <> ?3))`,
  )
    .bind(role, Date.now(), id)
    .run();
  if (result.meta.changes !== 1) return { ok: false, message: LAST_OWNER };
  refresh();
  return { ok: true, message: "Role updated." };
}

export async function resetStaffPassword(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { DB, users } = await ownerContext();
  const parsed = z.object({ userId, password }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return firstError(parsed.error);
  const { userId: id } = parsed.data;
  if (!users.some((u) => u.id === id)) return NOT_FOUND;

  // Keep only the session making this request (relevant when owners reset their own password).
  const current = await (await getAuth()).api.getSession({ headers: await headers() });
  const now = Date.now();
  const [updated] = await DB.batch([
    DB.prepare(`UPDATE account SET password = ?1, updated_at = ?2 WHERE user_id = ?3 AND provider_id = 'credential'`).bind(
      await hashPassword(parsed.data.password),
      now,
      id,
    ),
    DB.prepare(`DELETE FROM session WHERE user_id = ?1 AND id <> ?2`).bind(id, current?.session.id ?? ""),
  ]);
  if (updated.meta.changes !== 1) return { ok: false, message: "This staff member has no password login." };
  return { ok: true, message: "Password reset. Their other sessions were signed out." };
}

export async function removeStaff(_prev: ActionState, form: FormData): Promise<ActionState> {
  const { me, DB, users } = await ownerContext();
  const parsed = z.object({ userId }).safeParse(Object.fromEntries(form));
  if (!parsed.success) return INVALID;
  const { userId: id } = parsed.data;
  if (id === me.id) return { ok: false, message: "You cannot remove yourself." };
  if (!users.some((u) => u.id === id)) return NOT_FOUND;
  if (wouldLeaveNoOwner(users, { userId: id, remove: true })) return { ok: false, message: LAST_OWNER };

  // User first (guarded), then their sessions and accounts only once the user is gone: access ends at once.
  // (The FKs cascade too; the explicit deletes keep this true even if FK enforcement were off.)
  // RETURNING, not meta.changes: D1 counts the cascaded rows in meta.changes.
  const [removed] = await DB.batch([
    DB.prepare(
      `DELETE FROM "user" WHERE id = ?1 AND EXISTS (SELECT 1 FROM "user" WHERE role = 'owner' AND id <> ?1) RETURNING id`,
    ).bind(id),
    DB.prepare(`DELETE FROM session WHERE user_id = ?1 AND NOT EXISTS (SELECT 1 FROM "user" WHERE id = ?1)`).bind(id),
    DB.prepare(`DELETE FROM account WHERE user_id = ?1 AND NOT EXISTS (SELECT 1 FROM "user" WHERE id = ?1)`).bind(id),
  ]);
  if (removed.results.length !== 1) return { ok: false, message: LAST_OWNER };
  refresh();
  return { ok: true, message: "Staff member removed." };
}

"use server";

import { getCloudflareContext } from "@opennextjs/cloudflare";
import { hashPassword } from "better-auth/crypto";
import { redirect } from "next/navigation";
import { parseSetupForm, setupTokenMatches } from "@/lib/auth/setup";

export type SetupState = { error: string } | undefined;

const CLOSED = "Setup is closed or the setup token is wrong.";

/**
 * Creates the first owner. Re-checks everything; the page render is never trusted.
 * The user + credential account are written in one D1 batch (a transaction) whose user insert only
 * happens while the user table is empty, so two concurrent setups cannot both succeed.
 */
export async function setupOwner(_prev: SetupState, form: FormData): Promise<SetupState> {
  const { env } = await getCloudflareContext({ async: true });
  const token = form.get("token");
  if (!(await setupTokenMatches(typeof token === "string" ? token : "", env.SETUP_TOKEN))) return { error: CLOSED };
  const parsed = parseSetupForm(form);
  if (!parsed.ok) return { error: parsed.error };
  const { name, email, password } = parsed.data;

  const userId = crypto.randomUUID();
  const now = Date.now();
  // Same hasher Better Auth uses for sign-in verification (ctx.context.password.hash defaults to it).
  const hash = await hashPassword(password);
  const [userInsert] = await env.DB.batch([
    env.DB.prepare(
      `INSERT INTO "user" (id, name, email, email_verified, role, created_at, updated_at)
       SELECT ?1, ?2, ?3, 0, 'owner', ?4, ?4 WHERE NOT EXISTS (SELECT 1 FROM "user")`,
    ).bind(userId, name, email, now),
    env.DB.prepare(
      `INSERT INTO account (id, account_id, provider_id, user_id, password, created_at, updated_at)
       SELECT ?1, ?2, 'credential', ?2, ?3, ?4, ?4 WHERE EXISTS (SELECT 1 FROM "user" WHERE id = ?2)`,
    ).bind(crypto.randomUUID(), userId, hash, now),
  ]);
  if (userInsert.meta.changes !== 1) return { error: CLOSED };
  redirect("/admin/login");
}

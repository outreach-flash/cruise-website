import { betterAuth } from "better-auth";
import { APIError, createAuthMiddleware } from "better-auth/api";
import { drizzleAdapter } from "better-auth/adapters/drizzle";
import { nextCookies } from "better-auth/next-js";
import { admin } from "better-auth/plugins/admin";
import { adminAc, userAc } from "better-auth/plugins/admin/access";
import type { DrizzleD1Database } from "drizzle-orm/d1";
import * as schema from "@/db/schema";
import { MIN_PASSWORD_LENGTH } from "./password";

type Env = { BETTER_AUTH_URL: string; BETTER_AUTH_SECRET: string };

/** No Next/Cloudflare imports here so the Better Auth CLI can load it for schema generation. */
export function createAuth(db: DrizzleD1Database<typeof schema>, env: Env) {
  return betterAuth({
    baseURL: env.BETTER_AUTH_URL,
    secret: env.BETTER_AUTH_SECRET,
    trustedOrigins: [new URL(env.BETTER_AUTH_URL).origin],
    database: drizzleAdapter(db, { provider: "sqlite", schema }),
    emailAndPassword: { enabled: true, disableSignUp: true, minPasswordLength: MIN_PASSWORD_LENGTH },
    hooks: {
      // The admin plugin's HTTP endpoints would bypass the last-owner rule (and allow impersonation).
      // Staff changes go only through the /admin/staff server actions. `ctx.request` is set only for
      // HTTP calls, so server-side `auth.api.*` calls still work.
      before: createAuthMiddleware(async (ctx) => {
        if (ctx.request && ctx.path.startsWith("/admin/")) throw new APIError("NOT_FOUND");
      }),
    },
    plugins: [
      admin({ roles: { owner: adminAc, editor: userAc }, defaultRole: "editor", adminRoles: ["owner"] }),
      nextCookies(),
    ],
  });
}

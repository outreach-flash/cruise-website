# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

@AGENTS.md

## Git workflow (enforced)

`main` is protected by a GitHub ruleset: it only accepts changes through pull requests. Never commit, merge or push on `main` locally.

1. Branch off `main`: `git switch -c <branch>` (uncommitted changes come along).
2. Commit on the branch. No `Co-Authored-By` or other AI attribution lines.
3. Merge the branch into `dev` to test and verify.
4. When it looks good, open a PR from the branch into `main`.

A global PreToolUse hook (`~/.claude/hooks/block-main-commit.py`) blocks `git commit/merge/cherry-pick/revert/am/rebase` while on `main` and any `git push` to `main`. Commit, push and deploy only when the user asks.

## Commands

```
npm run dev                 # Next dev server, http://localhost:3000 (bindings via getPlatformProxy, local D1)
npm run preview             # OpenNext build + real Workers runtime locally
npm run lint
npx tsc --noEmit            # on a clean checkout run `npx next typegen` first (PageProps/LayoutProps)
npm test                    # vitest run; tests are src/**/*.test.ts
npx vitest run src/lib/booking/pricing.test.ts   # single file
npx vitest run -t "name"                         # single test by name
npm run db:generate         # drizzle-kit: new migration in drizzle/ from src/db/schema.ts
npm run db:migrate:local
npx wrangler d1 execute DB --local --file scripts/seed-experiences.sql
npm run cf-typegen          # after changing bindings in wrangler.jsonc
```

Local setup (`.dev.vars`, first owner) is in `docs/local-testing.md`; the full test plan is `docs/testing-guide.md`; deploys are in `docs/deploy-cloudflare.md`.

## Architecture

- **Runtime:** Next.js 16.4 (App Router, Cache Components) deployed to Cloudflare Workers through OpenNext (`open-next.config.ts`, `wrangler.jsonc`, worker `waterline`). Bindings: D1 `DB` (also the OpenNext tag cache), KV `NEXT_INC_CACHE_KV` (page cache), `BOOKING_LIMITER` rate limiter. Server code gets them with `getCloudflareContext()`; the Drizzle client is `src/db/index.ts`.
- **Data:** Drizzle schema in `src/db/schema.ts` (+ `auth-schema.ts` for Better Auth tables), SQL migrations in `drizzle/`. OpenNext creates its own `revalidations` table in the same D1; it is not in `drizzle/` and must not be dropped. `src/content/experiences.ts` is the source for `scripts/seed-experiences.sql` (regenerate with `npx tsx scripts/seed-experiences.ts`).
- **Build reads LOCAL D1:** experience pages are prerendered from `.wrangler/state`, so local data must be migrated and seeded before `opennextjs-cloudflare build`.
- **Public site:** `src/app/` routes (home, `experiences/[slug]` with the booking server action, about, contact). Each section is one viewport (`<Section>` → `.screen-section`); motion is GSAP + Lenis in `src/components/motion/`. Booking pricing, schemas and formatting live in `src/lib/booking/`.
- **Admin (`src/app/admin/`):** Better Auth (email/password, scrypt) + CASL. `src/lib/auth/dal.ts` is the gate: `requireStaff()` redirects to `/admin/login`, `requireAbility(action, subject)` 404s when not allowed. Roles are `owner` (manage all) and `editor` (limited experience fields, see `ability.ts`). Admin pages are partially prerendered, so the auth check must run after reading request headers. Pure admin logic (queries, stats, diffs, form parsing, staff rules) lives in `src/lib/admin/` with colocated tests; server actions sit next to their pages as `actions.ts`.
- **First owner:** `/admin/setup` works only while the `user` table is empty and `SETUP_TOKEN` matches; remove the token afterwards.
- **UI:** BoardUI source-owned components in `src/components/{base,application,foundations}` (see BoardUI rules above). Free components only, no Pro/paid items.

## Rules

- Never run remote Cloudflare commands (`--remote`, `deploy`, `secret put/delete`) without the user's explicit OK. Secret values live in git-ignored `.dev.vars` / `.env.cloudflare.json`; never print them or pass them as command arguments.
- To test the admin locally, create a temporary owner in **local** D1 only (password hashed with `hashPassword` from `better-auth/crypto`), sign in via `/api/auth/sign-in/email`, and delete its user/account/session rows afterwards.
- Leave these untracked items alone: `bun.lock`, `failed-tests.md`, `test-results/`, `docs/agents/`.
- Issues are local markdown under `.scratch/<feature-slug>/` (see `docs/agents/issue-tracker.md`).

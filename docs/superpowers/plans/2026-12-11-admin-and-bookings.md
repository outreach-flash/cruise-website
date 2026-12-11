# Admin, Login and Saved Bookings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Move experiences into Cloudflare D1, store every booking request, and add a role-based `/admin` (Owner/Editor) to edit experiences, booking dates and on/off state, and to handle bookings and staff.

**Architecture:** Next.js 16.4 runs on Cloudflare Workers through OpenNext. Drizzle talks to the D1 binding `DB`, fetched per request with `getCloudflareContext`. Public reads go through one data module using `'use cache'` + `cacheTag("experiences")`, and admin saves call `updateTag("experiences")`. Better Auth (email/password, admin plugin, Drizzle SQLite adapter) handles login. CASL `defineAbilityFor(user)` is checked inside every server action and admin page through a small data-access layer.

**Tech Stack:** next 16.4.6, @opennextjs/cloudflare ^1.21, wrangler ^4.160, drizzle-orm ^0.45 + drizzle-kit ^0.31, better-auth ^1.7, @casl/ability ^7.1, zod (installed), vitest (new, dev).

**Spec:** `docs/superpowers/specs/2026-12-11-admin-and-bookings-design.md`

## Global Constraints

- Work on branch `admin-and-bookings`, never on `main`.
- Read `node_modules/next/dist/docs/01-app/02-guides/authentication-with-cache-components.md` and `data-security.md` before Task 4 (AGENTS.md rule). Session reads sit behind `<Suspense>`; admin routes may use `export const instant = false`.
- Verify every third-party call against the installed package version (types in `node_modules`, the package's README), not memory. Where this plan names an API and the installed version differs, ledger a ruling.
- No Postgres. Database = D1 binding named `DB`. Drizzle dialect `sqlite`.
- Roles are exactly `"owner" | "editor"`. No public sign-up (`disableSignUp: true`).
- Every server action and admin page authorizes on the server with CASL. Client-side hiding is cosmetic only.
- Prices are recomputed on the server from D1 with the existing `priceBooking`. The client total is never stored.
- Secrets (`BETTER_AUTH_SECRET`, `SETUP_TOKEN`) live in `.dev.vars` (git-ignored) locally and in Wrangler secrets remotely. Never commit them.
- No deploy to Cloudflare and no remote D1 writes without asking the owner (outward-facing).
- Commits carry no Co-Authored-By or AI attribution line.

## Review Focus

1. Editor submits a crafted form with `price` / `enabled` / `blockedDates` fields: the server must drop or reject them (field-level CASL), not save them.
2. Booking for a disabled experience, a blocked date, a date outside the window, a past date, guests above max, or an unknown package/extra id: rejected by the server with a field error, nothing stored.
3. Reference collision (unique constraint): retried with a new reference, never shown to the visitor without being stored.
4. `/admin/setup` after an owner exists, or with a wrong token: refuses. Two simultaneous setups must not create two owners.
5. Owner demotes or removes themselves while they are the last owner: blocked, so the admin is never left without an owner.

---

### Task 1: Cloudflare runtime, D1 and Drizzle foundation

**Files:**
- Create: `wrangler.jsonc`, `open-next.config.ts`, `drizzle.config.ts`, `src/db/index.ts`, `src/db/schema.ts`, `.dev.vars.example`, `vitest.config.ts`
- Modify: `next.config.ts`, `package.json` (scripts), `.gitignore` (`.dev.vars`, `.wrangler/`, `.open-next/`)

**Interfaces:**
- Produces: `getDb(): Promise<DrizzleD1Database<typeof schema>>` in `src/db/index.ts` (uses `getCloudflareContext({ async: true }).env.DB`). Scripts `db:generate` (drizzle-kit generate), `db:migrate:local` (`wrangler d1 migrations apply DB --local`), `preview` (`opennextjs-cloudflare build && opennextjs-cloudflare preview`), `test` (`vitest run`).

- [ ] **Step 1:** `git checkout -b admin-and-bookings`. Install `@opennextjs/cloudflare wrangler drizzle-orm` and dev `drizzle-kit vitest`.
- [ ] **Step 2:** Follow the installed OpenNext Cloudflare README for Next 16 setup. `wrangler.jsonc` contains: `main: ".open-next/worker.js"`, assets binding, `compatibility_flags: ["nodejs_compat"]`, `compatibility_date` = today, a `d1_databases` entry with `binding: "DB"`, `migrations_dir: "drizzle"`, and the R2 bucket + D1 tag-cache bindings OpenNext needs. `open-next.config.ts` = `defineCloudflareConfig({ incrementalCache: r2IncrementalCache, tagCache: d1NextTagCache })` (names per installed version). `next.config.ts`: keep existing options and call `initOpenNextCloudflareForDev()`.
- [ ] **Step 3:** `src/db/schema.ts` starts empty except an export barrel. `drizzle.config.ts`: `dialect: "sqlite"`, `schema: "./src/db/schema.ts"`, `out: "./drizzle"`.
- [ ] **Step 4: Spike — cache components on Workers.** Run `npm run build`, then `npm run preview`, and open `/` and `/experiences/the-aurelia`.
  Expected: both render exactly as under `next dev`, with no console errors. If OpenNext rejects `cacheComponents`/`partialPrefetching`, STOP and ask the owner (plan-breaking).
- [ ] **Step 5:** `npx vitest run --passWithNoTests` → exit 0. `npx tsc --noEmit` and `npm run lint` → clean.
- [ ] **Step 6: Commit** `chore(cf): run on Cloudflare Workers via OpenNext with D1 + Drizzle`.

### Task 2: Experiences in D1, public site reads from it

**Files:**
- Modify: `src/db/schema.ts` (table `experiences`), `src/content/types.ts` (add `ExperienceRecord`)
- Create: `src/lib/data/experiences.ts`, `src/lib/booking/availability.ts`, `src/lib/booking/availability.test.ts`, `scripts/seed-experiences.ts`, `drizzle/0001_*.sql` (generated)
- Modify all importers of `@/content/experiences`: `src/app/page.tsx` children (`ExperienceCollection`, `Hero`, `Voyage`), `src/app/experiences/[slug]/page.tsx`, `src/app/sitemap.ts`, `src/app/layout.tsx`, `src/app/about/page.tsx`, `src/app/contact/page.tsx`, `SiteHeader`, `SiteFooter`, `BookingFlow` (type-only)

**Interfaces:**
- Produces:
  - `type ExperienceRecord = Experience & { enabled: boolean; sortOrder: number; bookingOpensOn: string | null; bookingClosesOn: string | null; blockedDates: string[]; updatedAt: string }`
  - `getExperiences(opts?: { includeDisabled?: boolean }): Promise<ExperienceRecord[]>` (ordered by `sortOrder`; `'use cache'`, `cacheTag("experiences")`)
  - `getExperience(slug: string, opts?: { includeDisabled?: boolean }): Promise<ExperienceRecord | null>`
  - `dateAvailability(exp: Pick<ExperienceRecord,"bookingOpensOn"|"bookingClosesOn"|"blockedDates">, date: string, today: string): "ok" | "past" | "before_window" | "after_window" | "blocked"`
  - `bookableRange(exp, today): { min: string; max: string | null }`
- Table columns: `slug` text PK; scalar text columns for `title, tripType, index, shortName, time, meta, description, location, duration, highlight, overview, bookingMode`; JSON text (`text({ mode: "json" }).$type<…>()`) for `chapter, price, image, gallery, highlights, schedule, inclusions, exclusions, meetingPoint, policies, options, blockedDates`; `placeholder`/`enabled` integer boolean; `sortOrder` int; `bookingOpensOn`/`bookingClosesOn` text nullable; `updatedAt` text.

- [ ] **Step 1: Failing test** `availability.test.ts`, with today = `2027-01-10`:
  - `"2027-01-09"` → `"past"`
  - opens `2027-02-01`, date `2027-01-20` → `"before_window"`
  - closes `2027-03-01`, date `2027-03-02` → `"after_window"`
  - blocked `["2027-01-15"]` → `"blocked"`
  - no window, date `2027-01-12` → `"ok"`
  - `bookableRange` with opens in the past → `min` = today; with opens in the future → `min` = opens; `max` = closes or `null`.
- [ ] **Step 2:** `npx vitest run src/lib/booking/availability.test.ts` → FAIL (module not found).
- [ ] **Step 3:** Implement `availability.ts` (pure string compares on ISO dates). Run the test → PASS.
- [ ] **Step 4:** Add the table, then `npm run db:generate`. `scripts/seed-experiences.ts` imports `src/content/experiences.ts` and writes `drizzle/seed-experiences.sql` (INSERTs with `enabled=1`, `sortOrder` = array position). Apply with `npm run db:migrate:local && wrangler d1 execute DB --local --file drizzle/seed-experiences.sql`.
- [ ] **Step 5:** Implement `src/lib/data/experiences.ts` (`import "server-only"`; `'use cache'` + `cacheTag("experiences")` inside each getter). Swap every importer to the async getters. `generateStaticParams` uses `getExperiences()`. The page calls `notFound()` for disabled or missing slugs. The sitemap and home list enabled only. Keep `src/content/experiences.ts` solely as the seed source (header comment says so).
- [ ] **Step 6:** `BookingFlow` date input gets `min`/`max` from `bookableRange`. `validateDetails` adds the error "That date isn't available. Please choose another." for any non-`ok` availability.
- [ ] **Step 7:** `npx tsc --noEmit`, `npm run lint`, `npm test`, `npm run build` → all pass. In `npm run preview`, home shows 4 cards. Set `enabled=0` for `casino-night` locally via `wrangler d1 execute` → the card is gone (after the cache expires or a restart), `/experiences/casino-night` shows not-found. Re-enable it.
- [ ] **Step 8: Commit** `feat(data): experiences served from D1 with booking window and blocked dates`.

### Task 3: Store booking requests

**Files:**
- Modify: `src/db/schema.ts` (table `bookings`), `src/lib/booking/schema.ts` (add `bookingRequestSchema`; delete unused `planSchema`), `src/lib/booking/reference.ts` (comment), `src/components/booking/BookingFlow.tsx`, `src/components/layout/ScrollLink.tsx` (drop stale `/#plan` comment)
- Create: `src/lib/booking/validate-request.ts`, `src/lib/booking/validate-request.test.ts`, `src/app/experiences/[slug]/actions.ts`

**Interfaces:**
- Produces:
  - `bookings` table: `id` int PK autoincrement, `reference` text UNIQUE not null, `experienceSlug` text, `date, time` text, `durationId, packageId` text nullable, `extras` JSON string[], `guests` int, `contactName, contactMethod, contactValue` text, `notes` text nullable, `priceSummary` JSON (`PriceSummary`), `status` text default `"new"` (`"new"|"contacted"|"confirmed"|"cancelled"`), `createdAt, updatedAt` text.
  - `validateBookingRequest(exp: ExperienceRecord | null, input: unknown, today: string): { ok: true; data: BookingRequest; summary: PriceSummary } | { ok: false; errors: Record<string, string> }`
  - Server action `submitBooking(slug: string, input: BookingRequest): Promise<{ ok: true; reference: string } | { ok: false; errors: Record<string,string> }>`
- Consumes: `getExperience`, `dateAvailability` (Task 2), `priceBooking`, `guestContactSchema`, `createReference`.

- [ ] **Step 1: Failing tests** `validate-request.test.ts`, built from the seed fixture `golden-hour-cruise`:
  - `null` experience → `errors.form`
  - disabled → `errors.form`
  - blocked date → `errors.date`
  - guests > max → `errors.guests`
  - unknown `packageId` / extra id → `errors.packageId` / `errors.extras`
  - honeypot `website` non-empty → `ok:false`
  - valid → `ok:true` and `summary.total` equal to `priceBooking(...)` for the same selection
  - a client-supplied `total` field is ignored (not part of `data`)
- [ ] **Step 2:** Run → FAIL. **Step 3:** Implement (zod schema + experience checks). Run → PASS.
- [ ] **Step 4:** `submitBooking`:
  - load the experience with `getExperience(slug)` (cached is fine), then validate;
  - insert with `createReference()`, retrying up to 5 times on UNIQUE failure (`SQLITE_CONSTRAINT`);
  - return the reference.
  - Wrap DB errors as `{ ok:false, errors:{ form: "We couldn't send your request. Please try again." } }` and `console.error` the cause.
- [ ] **Step 5:** `BookingFlow` review submit calls the action with `useTransition`, disables the button while pending, shows the server `errors` (form error above the footer, field errors through the existing mechanism), and dispatches `submitted` only with the server reference. Add a visually hidden honeypot input `website` (`tabIndex={-1}`, `autoComplete="off"`, `aria-hidden`). Remove client-side `createReference` use.
- [ ] **Step 6:** `npm test`, `tsc`, `lint`, `build` → pass. In preview, send a Golden Hour booking, then run `wrangler d1 execute DB --local --command "select reference,status,guests from bookings"` → the row matches the reference shown on screen.
- [ ] **Step 7: Commit** `feat(booking): store booking requests in D1 with server-side validation and pricing`.

### Task 4: Login with Better Auth and first-owner setup

**Files:**
- Create: `src/lib/auth/server.ts`, `src/lib/auth/client.ts`, `src/db/auth-schema.ts` (generated by the Better Auth CLI, then re-exported from `schema.ts`), `src/app/api/auth/[...all]/route.ts`, `src/app/admin/layout.tsx`, `src/app/admin/login/page.tsx`, `src/app/admin/setup/page.tsx` + `actions.ts`, `src/lib/auth/dal.ts`, `.dev.vars.example` (add keys)

**Interfaces:**
- Produces:
  - `getAuth(): Promise<Auth>`, built per request from `getDb()`. Config: `betterAuth({ database: drizzleAdapter(db, { provider: "sqlite", schema }), emailAndPassword: { enabled: true, disableSignUp: true }, plugins: [admin({ defaultRole: "editor", adminRoles: ["owner"] }), nextCookies()] })`, with `secret`/`baseURL` from env.
  - `type StaffUser = { id: string; name: string; email: string; role: "owner" | "editor" }`
  - `getStaffUser(): Promise<StaffUser | null>` (reads `auth.api.getSession({ headers: await headers() })`)
  - `requireStaff(): Promise<StaffUser>`, which redirects to `/admin/login`
  - `authClient` (`createAuthClient` + `adminClient()`)
- Session reads follow the cache-components guide (behind `<Suspense>`; `'use cache: private'` only if it works with Better Auth's cookie read, else plain).

- [ ] **Step 1:** Install `better-auth`. Write `server.ts`, then run the Better Auth CLI `generate` against it to emit `auth-schema.ts`. `npm run db:generate && npm run db:migrate:local`.
- [ ] **Step 2:** Route handler: `export const { GET, POST } = toNextJsHandler(...)`. It must build the auth instance per request because D1 is per-request, so wrap the handler accordingly.
- [ ] **Step 3: Setup page.** It renders only if the user count is 0. The form takes name, email, password (min 12) and setup token. The action re-checks, inside one D1 `batch`/conditional insert, that no user exists, compares the token in constant time against `env.SETUP_TOKEN`, creates the user with role `owner` through the Better Auth server API, then redirects to `/admin/login`. Otherwise it returns 404 / an error.
- [ ] **Step 4:** The login page uses `authClient.signIn.email` and goes to `/admin` on success. `admin/layout.tsx`: a minimal shell (no site header animations) with a nav (Experiences, Bookings*, Staff*; *owner only) and sign-out, with the user part behind `<Suspense>`.
- [ ] **Step 5: Verify in preview:**
  - `/admin` → redirected to login.
  - `/admin/setup` with a wrong token → error and no user created; with the right token → owner created.
  - `/admin/setup` again → not-found.
  - Login works, sign-out works.
  - Spike: confirm Better Auth sign-in, sign-out and admin `createUser` work on D1 (D1 has no interactive transactions). If not, STOP and ask.
- [ ] **Step 6:** `tsc`, `lint`, `test`, `build` → pass. **Commit** `feat(auth): staff login with Better Auth on D1 and one-time owner setup`.

### Task 5: Permissions with CASL

**Files:**
- Create: `src/lib/auth/ability.ts`, `src/lib/auth/ability.test.ts`

**Interfaces:**
- Produces:
  - `type AppAbility = MongoAbility<[Action, Subject]>`, with `Action = "read" | "update" | "manage"` and `Subject = "Experience" | "Booking" | "User" | "all"`
  - `defineAbilityFor(user: StaffUser): AppAbility`
  - `EDITOR_EXPERIENCE_FIELDS: readonly string[]` = `title, tripType, shortName, meta, description, chapter, location, duration, highlight, overview, highlights, schedule, inclusions, exclusions, meetingPoint, policies, image, gallery` plus choice label/description text, edited through `options` (see Task 6)
  - `pickPermitted(ability, action, subject, input: Record<string, unknown>): Record<string, unknown>` (uses `permittedFieldsOf` from `@casl/ability/extra`)
- Rules:
  - owner: `can("manage", "all")`
  - editor: `can("read", "Experience")`, `can("update", "Experience", EDITOR_EXPERIENCE_FIELDS)`, and nothing on `Booking` or `User`

- [ ] **Step 1: Failing tests:**
  - owner can update `Experience.price` and `enabled`, and can read `Booking` and manage `User`
  - editor can update `title`, cannot update `price`, `enabled`, `blockedDates`, `bookingOpensOn` or `options`, cannot read `Booking`, cannot manage `User`
  - `pickPermitted(editorAbility, "update", "Experience", { title: "x", price: {...}, enabled: false })` → `{ title: "x" }`
- [ ] **Step 2:** Run → FAIL. **Step 3:** Install `@casl/ability` and implement. **Step 4:** Run → PASS. Add `requireAbility(action, subject): Promise<{ user; ability }>` to `dal.ts` (`forbidden()` / not-found when denied).
- [ ] **Step 5: Commit** `feat(authz): CASL roles for owner and editor with field-level experience rules`.

### Task 6: Admin — experiences

**Files:**
- Create: `src/app/admin/page.tsx` (redirects to `/admin/experiences`), `src/app/admin/experiences/page.tsx`, `src/app/admin/experiences/[slug]/page.tsx`, `src/app/admin/experiences/[slug]/actions.ts`, `src/app/admin/experiences/[slug]/ExperienceForm.tsx`, `src/lib/admin/experience-form.ts` + `.test.ts`

**Interfaces:**
- Produces:
  - `parseExperienceForm(form: FormData): Partial<ExperienceRecord>`: lists are one item per line; schedule lines are `HH:MM — label`; choices are repeated rows `id,label,description,price,unit`; blocked dates are one ISO date per line.
  - `updateExperience(slug, prev, form: FormData): Promise<{ ok: boolean; errors?: Record<string,string>; message?: string }>`
- Consumes: `requireAbility`, `pickPermitted`, `getExperience(slug, { includeDisabled: true })`, `images` library keys for the photo pickers.

- [ ] **Step 1: Failing tests** for `parseExperienceForm`:
  - multiline lists are trimmed and blank lines dropped
  - schedule `"18:30 — Boarding"` → `{ time: "18:30", label: "Boarding" }`
  - a bad date in blocked dates → error
  - empty price → `null` only when the unit is `quote`
- [ ] **Step 2:** FAIL → implement → PASS.
- [ ] **Step 3: List page.** Shows title, trip type, on/off, price and last updated, in sort order, all experiences including disabled. Readable by owner and editor.
- [ ] **Step 4: Edit page and form.** Fields the user may not update render read-only, using `permittedFieldsOf`. Owner-only section: enabled toggle, booking window, blocked dates, price/unit/mode, guests, times, durations/package/extras prices.
- [ ] **Step 5: Action.**
  - `requireAbility("update","Experience")` → parse → zod-validate the merged record → `pickPermitted` → update `updatedAt` → `db.update` → `updateTag("experiences")` → return a success message.
  - If an editor's submission contained disallowed fields, they are dropped. Log at `warn` with the user id.
- [ ] **Step 6: Verify in preview.**
  - Owner sets Golden Hour's price to 99 → the experience page shows 99 after reload, and the booking total uses 99.
  - Owner disables Casino → it disappears from home.
  - Editor changes the title → saved. Editor sends a forged `price` (devtools-edited form) → price unchanged.
- [ ] **Step 7:** `tsc`, `lint`, `test`, `build`. **Commit** `feat(admin): edit experiences, prices, booking dates and availability`.

### Task 7: Admin — bookings and staff (owner only)

**Files:**
- Create: `src/app/admin/bookings/page.tsx`, `src/app/admin/bookings/[reference]/page.tsx`, `src/app/admin/bookings/actions.ts`, `src/app/admin/staff/page.tsx`, `src/app/admin/staff/actions.ts`, `src/lib/admin/staff-rules.ts` + `.test.ts`

**Interfaces:**
- Produces:
  - `setBookingStatus(reference, status)`
  - `createStaff({ name, email, password, role })`
  - `setStaffRole(userId, role)`
  - `resetStaffPassword(userId, password)`
  - `removeStaff(userId)`
  - `wouldLeaveNoOwner(users: { id; role }[], change: { userId; role?: Role; remove?: boolean }): boolean`
  - All use `requireAbility("read"|"manage", "Booking"|"User")`; the staff actions call the Better Auth admin plugin server API.

- [ ] **Step 1: Failing tests** for `wouldLeaveNoOwner`:
  - demoting or removing the only owner → `true`
  - with two owners → `false`
  - an editor change → `false`
- [ ] **Step 2:** FAIL → implement → PASS.
- [ ] **Step 3: Bookings list.** Newest first, filter by status, columns: reference, experience, date, guests, contact, status. The detail page shows everything, including the stored price summary, and has a status select.
- [ ] **Step 4: Staff page.** List, create (password min 12), change role, reset password, remove. Each action guards with `wouldLeaveNoOwner`, and the owner cannot remove themselves.
- [ ] **Step 5: Verify in preview.** Editor gets forbidden/not-found on `/admin/bookings` and `/admin/staff` and on direct action calls. Owner creates an editor, changes a booking status, and is blocked from demoting the last owner.
- [ ] **Step 6:** `tsc`, `lint`, `test`, `build`. **Commit** `feat(admin): bookings inbox and staff management for owners`.

### Task 8: Deploy readiness (no deploy)

**Files:** Create `docs/deploy-cloudflare.md`.

- [ ] **Step 1:** Write the runbook:
  - `wrangler d1 create`, plus where to paste the id
  - R2 bucket for the cache
  - `wrangler d1 migrations apply DB --remote` + seed
  - `wrangler secret put BETTER_AUTH_SECRET` / `SETUP_TOKEN` / set `BETTER_AUTH_URL`
  - build and deploy commands
  - first-owner setup, then remove `SETUP_TOKEN`
- [ ] **Step 2:** `npx opennextjs-cloudflare build && npx wrangler deploy --dry-run` → succeeds.
- [ ] **Step 3: Commit** `docs: Cloudflare deploy runbook`. Ask the owner before any real deploy.

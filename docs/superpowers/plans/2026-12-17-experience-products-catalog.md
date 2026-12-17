# Experience Products and Specimen Catalog Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Each experience holds several products (the client's own plus partner products); guests reach products through a "Tactile Specimens" cabinet pop-over, and the admin gets full CRUD, featuring, hiding and soft delete for experiences and products.

**Architecture:** Today's `experiences` rows move into a new `products` table; a slimmed `experiences` table keeps only the home-card and Voyage fields. Pure ordering/visibility logic lives in `src/lib/catalog.ts`; cached reads stay in `src/lib/data/experiences.ts`. The cabinet is one component rendered both as a full page (`/experiences/[slug]`) and as an intercepted modal (`@modal/(.)experiences/[slug]`).

**Tech Stack:** Next.js 16.4 App Router (Cache Components), OpenNext on Cloudflare Workers, D1 + Drizzle (drizzle-kit 0.31), Better Auth + CASL, BoardUI (admin), GSAP/Lenis (public), Vitest.

**Spec:** `docs/superpowers/specs/2026-12-17-experience-products-catalog-design.md`

## Global Constraints

- Branch: `git switch -c feat/experience-products` off `main`. Never commit on `main` (a hook blocks it). No `Co-Authored-By` or AI attribution lines in commits.
- `main` currently has uncommitted, unrelated work (`next.config.ts`, `src/components/home/Voyage.tsx`, `public/videos/*`). Task 6 edits `Voyage.tsx`: the developer decides before Task 1 whether those changes get their own commit first. Never stage files a task does not list.
- Read `node_modules/next/dist/docs/01-app/03-api-reference/03-file-conventions/{intercepting-routes,parallel-routes}.md` before Task 6.
- Reads go through `src/lib/data/` with `"use cache"` + `cacheTag("experiences")`; every admin write calls `updateTag("experiences")`.
- Home page and sitemap stay dynamic via `await connection()`.
- No commission fields anywhere. `company` and `own` never reach guest-facing HTML.
- Featured products sort first, then own, then `sortOrder`. Featured cards carry a brass "Featured" plate.
- Booking statuses: `["new", "contacted", "forwarded", "confirmed", "cancelled"]`. Own product → `new, contacted, confirmed, cancelled`; partner → `new, forwarded, cancelled`.
- Soft delete = `deleted_at` ISO string; no row is ever hard-deleted by app code.
- Public UI uses the public tokens/utilities in `src/app/globals.css` (paper, ink-*, mist, copper, brass; `eyebrow`, `micro`, `display-heading`); admin UI uses BoardUI semantic tokens only (see `AGENTS.md`).
- No remote D1 command and no deploy in this plan.

## Review Focus

1. A guest submits a booking for a product whose experience was hidden or deleted after the page loaded → must be rejected like an unknown product (Task 4 test).
2. `/experiences/a/<product of b>` → 404, not product b's page (Task 3 test on `findVisibleProduct`).
3. Staff change the status of a soft-deleted booking via a stale tab → "Booking not found." (Task 5 test).
4. A partner booking set to `contacted` / an own booking set to `forwarded` by a forged form → rejected (Task 5 test).
5. An editor forges `featured`, `own`, `company`, `enabled` or `price` on a product save → dropped by `pickPermitted` (Task 8 test).

---

### Task 1: Rename the bookable type to Product (pure refactor)

**Files:**
- Modify: `src/content/types.ts` (rename `Experience` → `Product`, `ExperienceRecord` → `ProductRecord`)
- Modify: every importer (`grep -rlw "Experience\|ExperienceRecord" src scripts`), ~30 files incl. tests

**Interfaces:**
- Produces: `Product` (old `Experience` shape, unchanged), `ProductRecord = Product & { enabled; sortOrder; bookingOpensOn; bookingClosesOn; blockedDates; priceRules; updatedAt }`.

- [ ] **Step 1:** Rename both types and update every import/usage. Variable and function names (`getExperience`, `experience` props) stay for now; only the two type names change.
- [ ] **Step 2:** Run `npx next typegen && npx tsc --noEmit && npm test` → no errors, all tests pass.
- [ ] **Step 3:** Commit `refactor: rename bookable content type to Product`.

### Task 2: Schema, migrations and seed

**Files:**
- Modify: `src/db/schema.ts`
- Create: `drizzle/0006_*.sql` (generated, then hand-appended), `drizzle/0007_*.sql` (generated)
- Modify: `src/content/types.ts`, `src/content/experiences.ts`, `scripts/seed-experiences.ts`, `scripts/seed-experiences.sql` (regenerated)

**Interfaces:**
- Produces (schema exports): `experiences`, `products`, `bookings` with columns exactly as in the spec's Data model. New booking columns: `productSlug: text("product_slug").notNull().default("")`, `deletedAt: text("deleted_at")`. `products` adds `experienceSlug` (not null), `company` (not null, default `""`), `own` (bool, not null, default false), `featured` (bool, not null, default false), `deletedAt`. `experiences` adds `deletedAt`. Index `products_experience_idx` on `(experienceSlug, sortOrder)`.
- Produces (types): `Experience` = group content `{ slug; title; tripType; index; shortName; time; meta; description; chapter; image }`; `ExperienceRecord = Experience & { enabled; sortOrder; deletedAt: string | null; updatedAt }`; `ProductRecord` gains `experienceSlug; company; own; featured; deletedAt: string | null`. `Product` loses `index, shortName, time, meta, chapter`.
- `BOOKING_STATUSES = ["new", "contacted", "forwarded", "confirmed", "cancelled"] as const`.

- [ ] **Step 1: Migration A (additions only).** Add the `products` table and the new `deletedAt`/`productSlug` columns, keep all old `experiences` columns. Run `npm run db:generate` → one new file `drizzle/0006_*.sql` with no interactive prompt.
- [ ] **Step 2: Append the data copy** to `0006` (after the `CREATE TABLE products`):
  - `INSERT INTO products (<all shared columns>, experience_slug, company, own, featured) SELECT <same>, slug, 'The Waterline', 1, 0 FROM experiences;`
  - `UPDATE bookings SET product_slug = experience_slug WHERE product_slug = '';`
- [ ] **Step 3: Migration B (drops only).** Remove from `experiences` every product-only column (location, duration, highlight, overview, booking_mode, price, gallery, highlights, schedule, inclusions, exclusions, meeting_point, policies, options, blocked_dates, price_rules, placeholder, booking_opens_on, booking_closes_on). Run `npm run db:generate` → `drizzle/0007_*.sql`, drops only, no prompt.
- [ ] **Step 4: Verify on local D1.** `npm run db:migrate:local`, then:
  - `npx wrangler d1 execute DB --local --command "SELECT (SELECT count(*) FROM products) AS p, (SELECT count(*) FROM experiences) AS e, (SELECT count(*) FROM bookings WHERE product_slug = '') AS orphan"` → `p = e`, `orphan = 0`.
- [ ] **Step 5: Seed.** Entries in `src/content/experiences.ts` are typed `Experience & Product`; `scripts/seed-experiences.ts` writes `INSERT OR REPLACE` into both tables (product: `experience_slug = slug`, `company = 'The Waterline'`, `own = 1`, `featured = 0`). Run `npx tsx scripts/seed-experiences.ts && npx wrangler d1 execute DB --local --file scripts/seed-experiences.sql` → "wrote 4 rows", no SQL error.
- [ ] **Step 6:** `npx tsc --noEmit` will fail in the data layer and pages; that is expected. Tasks 2–4 are one unit for typechecking: the build is green again at the end of Task 4 (pages that still use removed getters are stubbed or fixed there), and fully green after Task 6. Commit `feat(db): split experiences into experiences and products` (schema, migrations, meta snapshots, types, seed).

### Task 3: Catalog logic and data layer

**Files:**
- Create: `src/lib/catalog.ts`, `src/lib/catalog.test.ts`
- Modify: `src/lib/data/experiences.ts`

**Interfaces:**
- Produces (`src/lib/catalog.ts`, pure):
  - `orderProducts(products: ProductRecord[]): ProductRecord[]` — featured desc, own desc, sortOrder asc.
  - `type CatalogEntry = { experience: ExperienceRecord; products: ProductRecord[]; href: string; fromPrice: ProductRecord["price"] | null }`
  - `buildCatalog(experiences: ExperienceRecord[], products: ProductRecord[]): CatalogEntry[]` — drops hidden/deleted experiences and products, drops experiences with no visible products, orders experiences by sortOrder, products by `orderProducts`; `href` = `/experiences/<e>/<p>` when one product else `/experiences/<e>`; `fromPrice` = price of the visible product with the lowest non-null `price.from` (null if all are on request).
  - `findVisibleProduct(entry: CatalogEntry | null, productSlug: string): ProductRecord | null`
  - `specimenCode(position: number): string` — 0 → `"WL-01"`.
- Produces (`src/lib/data/experiences.ts`, all `"use cache"` + `cacheTag("experiences")`):
  - `getCatalog(): Promise<CatalogEntry[]>`
  - `getCatalogEntry(experienceSlug: string): Promise<CatalogEntry | null>`
  - `getAdminExperiences(): Promise<(ExperienceRecord & { productCount: number })[]>` — not deleted, incl. hidden, by sortOrder.
  - `getAdminExperience(slug: string): Promise<ExperienceRecord | null>` — not deleted.
  - `getAdminProducts(experienceSlug: string): Promise<ProductRecord[]>` — not deleted, by sortOrder.
  - `getAdminProduct(slug: string): Promise<ProductRecord | null>` — not deleted.
  - `getProductAnyState(slug: string): Promise<ProductRecord | null>` and `getExperienceAnyState(slug: string)` — include deleted; for booking pages only.
  - Remove `getExperiences` / `getExperience`.

- [ ] **Step 1: Write failing tests** in `src/lib/catalog.test.ts`:
  - `orders featured, then own, then sortOrder`: products `{a: partner, sort 0}`, `{b: own, sort 2}`, `{c: partner featured, sort 3}` → `["c", "b", "a"]`.
  - `drops experiences whose products are all hidden or deleted`.
  - `links straight to the product when there is one visible product`: href `"/experiences/sunset/sunset"`; with a second visible product → `"/experiences/sunset"`.
  - `hides products of a deleted experience`.
  - `fromPrice is the lowest non-null from`: 120 and 95 → 95; all null → null.
  - `findVisibleProduct returns null for a product of another experience` (Review Focus 2).
  - `specimenCode pads to two digits`: `specimenCode(0) === "WL-01"`, `specimenCode(9) === "WL-10"`.
- [ ] **Step 2:** `npx vitest run src/lib/catalog.test.ts` → FAIL (module missing).
- [ ] **Step 3:** Implement `src/lib/catalog.ts`, then the getters (getters filter with `isNull(deletedAt)` in SQL and delegate shaping to `buildCatalog`).
- [ ] **Step 4:** `npx vitest run src/lib/catalog.test.ts` → PASS.
- [ ] **Step 5:** Commit `feat: catalog ordering and visibility`.

### Task 4: Product booking route

**Files:**
- Move: `src/app/experiences/[slug]/{page.tsx,actions.ts,actions.test.ts}` → `src/app/experiences/[slug]/[product]/`
- Modify: `src/components/booking/BookingFlow.tsx`

**Interfaces:**
- Consumes: `getCatalogEntry`, `findVisibleProduct`, `specimenCode`, `orderProducts` (Task 3).
- Produces: `submitBooking(experienceSlug: string, productSlug: string, input: BookingRequest): Promise<SubmitResult>` — inserts `experienceSlug` and `productSlug`. `BookingFlow` props become `{ experienceSlug: string; product: ProductRecord; customFields? }`.

- [ ] **Step 1: Update tests** in the moved `actions.test.ts`: mock `@/lib/data/experiences` → `getCatalogEntry`. Add:
  - `rejects a product whose experience is no longer visible` (entry `null` → `{ ok: false }`, `values` not called) — Review Focus 1.
  - `rejects a product slug from another experience`.
  - `stores experience and product slugs`: `values` called with `expect.objectContaining({ experienceSlug: "x", productSlug: "x-dinner" })`.
- [ ] **Step 2:** `npx vitest run "src/app/experiences/[slug]/[product]/actions.test.ts"` → new tests FAIL.
- [ ] **Step 3:** Implement: action resolves the product with `findVisibleProduct(await getCatalogEntry(experienceSlug), productSlug)`; custom fields still scoped by `experienceSlug`. Page: `generateStaticParams` from `getCatalog()` (pairs), 404 via `findVisibleProduct`; breadcrumb `Experiences / <experience title> / <product title>` where the middle link is the catalog entry's `href` when it has >1 product, else `/#experiences`; specimen code (position in `entry.products`) shown in the eyebrow above the title.
- [ ] **Step 4:** Tests PASS; `npx tsc --noEmit` shows no errors in these files.
- [ ] **Step 5:** Commit `feat: product booking page under its experience`.

### Task 5: Bookings — forwarded status, product label, soft delete

**Files:**
- Create: `src/lib/admin/booking-status.ts`, `src/lib/admin/booking-status.test.ts`
- Modify: `src/app/admin/bookings/actions.ts` (+ its test), `src/app/admin/bookings/page.tsx`, `src/app/admin/bookings/[reference]/page.tsx`, `src/app/admin/page.tsx`, `src/app/admin/DashboardCharts.tsx`, `src/app/admin/experiences/[slug]/page.tsx` (stats queries)

**Interfaces:**
- Produces: `statusesFor(own: boolean): readonly BookingStatus[]`; `type BookingStatus = (typeof BOOKING_STATUSES)[number]`; `deleteBooking(reference: string): Promise<ActionState>` (requires `manage` on `Booking`, sets `deletedAt`, logs a `bookingEvents` row `{ field: "Deleted", from: null, to: at }`).

- [ ] **Step 1: Failing tests.**
  - `booking-status.test.ts`: `statusesFor(true)` equals `["new","contacted","confirmed","cancelled"]`; `statusesFor(false)` equals `["new","forwarded","cancelled"]`.
  - `actions.test.ts`: `rejects contacted on a partner booking` and `rejects forwarded on an own booking` (Review Focus 4); `treats a deleted booking as not found` (Review Focus 3); `deleteBooking sets deletedAt and requires an owner`.
- [ ] **Step 2:** Run `npx vitest run src/lib/admin/booking-status.test.ts src/app/admin/bookings` → FAIL.
- [ ] **Step 3: Implement.** `setBookingStatus` loads the booking with `isNull(deletedAt)`, loads its product with `getProductAnyState(productSlug)` and rejects a status outside `statusesFor(product.own)` with "Choose a valid status." Every booking read listed under Files adds `isNull(bookings.deletedAt)`. Inbox and detail show `"<experience title> · <product title>"` (titles via the `AnyState` getters so deleted items still resolve). The detail page's status select gets `statusesFor(own)`, plus the current status if it is outside that list. Owners see a "Delete booking" button with a confirm step; after deleting, redirect to `/admin/bookings`. Dashboard status rows include `forwarded`.
- [ ] **Step 4:** Tests PASS.
- [ ] **Step 5:** Commit `feat(admin): forwarded status and soft-deleted bookings`.

### Task 6: Specimen cabinet, modal and home links

**Files:**
- Create: `src/components/catalog/SpecimenCabinet.tsx`, `src/components/catalog/SpecimenCard.tsx`, `src/components/catalog/CatalogModal.tsx` (client), `src/components/catalog/catalog.css` (or additions to `globals.css`)
- Create: `src/app/experiences/[slug]/page.tsx` (full-page cabinet), `src/app/@modal/(.)experiences/[slug]/page.tsx`, `src/app/@modal/default.tsx`, `src/app/@modal/[...catchAll]/page.tsx`
- Modify: `src/app/layout.tsx` (accept and render `modal`), `src/components/home/ExperienceCollection.tsx`, `src/components/home/Voyage.tsx`, `src/app/page.tsx`, `src/app/sitemap.ts`

**Interfaces:**
- Consumes: `getCatalog`, `getCatalogEntry`, `specimenCode` (Task 3).
- Produces: `SpecimenCabinet({ entry, headingId }: { entry: CatalogEntry; headingId: string })`; `SpecimenCard({ product, href, position })`; `CatalogModal({ labelledBy, children })`.
- Home components receive `CatalogEntry[]` and link to `entry.href`, price from `entry.fromPrice`.

- [ ] **Step 1: Routes.** Both cabinet pages call `getCatalogEntry`; `notFound()` when null; `redirect(entry.href)` when `entry.products.length === 1`. `@modal/default.tsx` and `@modal/[...catchAll]/page.tsx` return `null` so the modal closes on any other navigation (parallel-routes doc, "Modals").
- [ ] **Step 2: Modal.** `CatalogModal`: `role="dialog"`, `aria-modal="true"`, `aria-labelledby`; Esc, backdrop click and "← Back" call `router.back()`; focus the panel on mount, trap Tab inside, restore focus on unmount; stop Lenis while open and mark the panel `data-lenis-prevent`; lock body scroll.
- [ ] **Step 3: Cabinet and card** per the spec's "Cabinet look": grid `grid-cols-1 sm:grid-cols-2`, desktop columns `min(products.length, 4)`; card is a single `<Link href={/experiences/<e>/<p>}>`; code `` `${specimenCode(i)} · SPECIMEN ${String(i + 1).padStart(2, "0")}` ``; Featured brass plate when `product.featured`; image `onError` swaps to the fallback graphic; description `line-clamp-2`; footer "from <formatFromPrice>" + "Inspect →"; hover lift 5px / copper border, disabled under `prefers-reduced-motion`. Never render `company` or `own`.
- [ ] **Step 4: Home and sitemap.** `src/app/page.tsx` loads `getCatalog()` once and passes entries to `ExperienceCollection` and `Voyage`; both link to `entry.href`. Sitemap lists each entry's cabinet URL (when >1 product) and every product URL.
- [ ] **Step 5: Verify in the browser** (`npm run dev`, local D1 with one partner product added through SQL or Task 8's admin):
  - Home card for a one-product experience opens the product page directly.
  - Home card for a two-product experience opens the pop-over; URL is `/experiences/<e>`; Esc and back close it; refresh shows the full-page cabinet.
  - The featured product is first and shows the brass plate; keyboard Tab reaches every card with a visible copper ring.
  - Reduced motion (DevTools emulation): no lift/zoom.
- [ ] **Step 6:** `npx tsc --noEmit && npm run lint` → clean for these files. Commit `feat: specimen cabinet pop-over and home links`.

### Task 7: Admin — experiences CRUD

**Files:**
- Create: `src/lib/admin/slug.ts` (+ test), `src/lib/admin/reorder.ts` (+ test), `src/lib/admin/group-form.ts` (+ test; exports `parseGroupForm`, `validateGroup`)
- Modify: `src/lib/auth/ability.ts`, `src/app/admin/experiences/page.tsx`, `src/app/admin/experiences/ExperienceTable.tsx`, `src/app/admin/experiences/[slug]/{page.tsx,actions.ts,LiveSwitch.tsx}`
- Create: `src/app/admin/experiences/new/page.tsx` (or a dialog on the list page), `src/app/admin/experiences/[slug]/GroupForm.tsx`

**Interfaces:**
- Produces:
  - `slugify(title: string): string` (move the private one from `src/app/admin/experiences/[slug]/controls.tsx:29` here and import it back there) and `uniqueSlug(title: string, taken: ReadonlySet<string>): string` (`"sunset-dinner"`, then `"sunset-dinner-2"`, …).
  - `moveInOrder(rows: { slug: string; sortOrder: number }[], slug: string, dir: "up" | "down"): { slug: string; sortOrder: number }[]` — returns only rows whose order changed; empty at either end.
  - `Subject` adds `"Product"`. `EDITOR_EXPERIENCE_FIELDS = ["title","tripType","shortName","meta","description","chapter","image","time","index"]`.
  - Actions in `src/app/admin/experiences/[slug]/actions.ts`: `updateExperience`, `setExperienceEnabled`, `restoreExperience` (same shape as today, group fields), `deleteExperience(slug)`, `moveExperience(slug, dir)`; `createExperience(_prev, form)` in the list page's actions. Create/delete/move require `manage` on `Experience`. Delete sets `deletedAt` on the experience and on all its products in one `db.batch`.
- `uniqueSlug` checks against all slugs including deleted rows (PK).

- [ ] **Step 1: Failing tests:** `slug.test.ts` (`uniqueSlug("Sunset Dinner", new Set(["sunset-dinner"])) === "sunset-dinner-2"`, punctuation stripped, 40-char cap); `reorder.test.ts` (move middle up swaps two rows; first up → `[]`); `group-form.test.ts` (group validation requires title, description, image src; chapter headline is two strings).
- [ ] **Step 2:** Run them → FAIL.
- [ ] **Step 3: Implement** helpers, ability changes, actions, list page (product count column, New, up/down, delete with confirm), experience page (group form, Live switch, delete). New experiences are inserted with `enabled = false`, blank copy and the next `sortOrder`.
- [ ] **Step 4:** Tests PASS. Manually: create "Test Night" → hidden, edit, switch live is refused until required fields are filled; delete → gone from list and home.
- [ ] **Step 5:** Commit `feat(admin): create, reorder and delete experiences`.

### Task 8: Admin — products CRUD and featuring

**Files:**
- Rename: `src/lib/admin/experience-form.ts` → `src/lib/admin/product-form.ts` (+ test), exports `parseProductForm`, `validateProduct`, `PRODUCT_FORM_FIELDS`
- Move: `src/app/admin/experiences/[slug]/{ExperienceForm.tsx,controls.tsx}` → `src/app/admin/experiences/[slug]/products/[product]/{ProductForm.tsx,controls.tsx}`
- Create: `src/app/admin/experiences/[slug]/products/[product]/{page.tsx,actions.ts}`, `src/app/admin/experiences/[slug]/ProductsTable.tsx`
- Modify: `src/lib/auth/ability.ts` (+ `src/lib/auth/ability.test.ts`), `src/lib/admin/dashboard.ts` (`experienceWarnings` → `productWarnings`, same logic)

**Interfaces:**
- Consumes: `uniqueSlug`, `moveInOrder` (Task 7), `getAdminProducts`, `getAdminProduct` (Task 3).
- Produces: `EDITOR_PRODUCT_FIELDS` = today's editor list minus `chapter`, `shortName`, `meta`; actions `updateProduct(slug, _prev, form)`, `restoreProduct(slug, previous)`, `setProductEnabled(slug, enabled)`, `setProductFeatured(slug, featured)`, `deleteProduct(slug)`, `moveProduct(slug, dir)`, `createProduct(experienceSlug, _prev, form)` (form: title, company, own). All but update/restore require `manage` on `Product`; every action verifies the product's `experienceSlug` matches the route.
- `LiveSwitch` takes the action as a prop: `LiveSwitch({ enabled, canEdit, onChange: (next: boolean) => Promise<UpdateState> })`, reused for experiences and products; a `FeaturedSwitch` uses the same pattern with `setProductFeatured`.

- [ ] **Step 1: Rename** the form module and components; fix imports; `npx tsc --noEmit` passes for them.
- [ ] **Step 2: Failing tests:** `ability.test.ts` — `editor cannot update featured, own, company, enabled or price on Product` (`pickPermitted` drops them) — Review Focus 5; `product-form.test.ts` — `parses company, own and featured`; `rejects an empty company`.
- [ ] **Step 3:** Run them → FAIL.
- [ ] **Step 4: Implement** the product page (form + company/own/featured + Live + delete + undo), the Products table on the experience page (title, company, Own/Partner, Featured switch, Live switch, from-price, warnings, up/down, delete, New product). New products: `enabled = false`, blank content with valid empty JSON (`[]`, `{ from: null, unit, currency: "INR" }`, default `options`), next `sortOrder`.
- [ ] **Step 5:** Tests PASS. Manually: add a partner product to Sunset Dinner, fill it, feature it, switch it live → home card now opens the cabinet with the featured card first.
- [ ] **Step 6:** Commit `feat(admin): products CRUD with featuring`.

### Task 9: Docs and full verification

**Files:**
- Modify: `CLAUDE.md` (Architecture: experiences vs products, cabinet routes, soft delete), `docs/local-testing.md` (migrate + re-seed steps), `docs/testing-guide.md` (cabinet and product checks)

- [ ] **Step 1:** Update the three docs.
- [ ] **Step 2:** `npx next typegen && npx tsc --noEmit && npm run lint && npm test` → all clean.
- [ ] **Step 3:** `npm run preview` (Workers runtime, local D1): repeat Task 6 Step 5 checks, plus: a product created in the admin after the build opens at its URL without a rebuild; a booking on it appears in the inbox as "Experience · Product" and accepts `forwarded`.
- [ ] **Step 4:** Commit `docs: experiences and products`. Merging into `dev`, the remote D1 migration (`wrangler d1 migrations apply DB --remote`) and the deploy happen only after the developer says so.

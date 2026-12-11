# One-Click Booking Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** One click on a home card lands on that experience's page, which carries all booking facts in plain view and a sticky, stepped booking form — the only place to book on the site.

**Architecture:** Categories fold into the four remaining experiences (`src/content/`). The experience page moves to `/experiences/[slug]` and renders details left, the existing `BookingFlow` (reshaped to take an `experience` prop) in a sticky right column. `/book`, category pages, the home Plan form and the gallery carousel are deleted.

**Tech Stack:** Next.js 16.4.6 (App Router, `PageProps<>` helper, Suspense-wrapped params), React 19.3, Tailwind 4, zod 4, TypeScript 5.

**Spec:** `docs/superpowers/specs/2026-12-11-one-click-booking-design.md`

## Global Constraints

- Read the relevant guide in `node_modules/next/dist/docs/` before writing Next.js route code (AGENTS.md: this Next.js has breaking changes).
- No new dependencies. The repo has no test runner; each task's proof is `npx tsc --noEmit`, `npm run lint`, `npm run build`, grep checks, and a browser check — do not add a test framework.
- Exactly four experiences, in this order: `the-aurelia`, `golden-hour-cruise`, `skyline-dinner-cruise`, `casino-night`.
- No cancellation wording anywhere in `src/` (`grep -rni cancel src` returns nothing).
- Card/chapter heading = experience `title`; subtitle = `tripType` ("Private Yachts", "Sunset Cruises", "Dinner Cruises", "Casino Nights").
- No core booking fact behind a click, hover, carousel, lightbox or line clamp.
- Sticky panel's action button must be reachable at 1366×768 and 1440×900.
- "Your details" step fields and `guestContactSchema` validation are unchanged.
- Commit messages: no `Co-Authored-By` or any AI attribution line (user's global rule).

## Review Focus

1. **Laptop 1366×768, Details step of The Aurelia** (durations + extras, the tallest step): Continue button visible without page scroll; panel scrolls internally if needed — checked in Task 3 Step 6.
2. **Unknown slug** `/experiences/nope` → 404 page, not a crash — checked in Task 3 Step 6.
3. **Old URLs** `/book`, `/experiences/yachts`, `/experiences/yachts/the-aurelia` → 404 (no redirects, by spec) — checked in Task 4 Step 5.
4. **Mobile (390×844):** bottom "Book now" bar scrolls to the inline panel and hides when the footer shows — checked in Task 3 Step 6.
5. **Submit, then "Edit"** returns to Details with selections kept — checked in Task 3 Step 6.

---

### Task 0: Baseline commit

The repo has no commits; everything is untracked.

- [ ] **Step 1:** Add `.superpowers/` to `.gitignore`.
- [ ] **Step 2:** Run `npm run build`. Expected: succeeds (baseline is green).
- [ ] **Step 3: Commit**

```bash
git add -A
git commit -m "chore: baseline before one-click booking"
```

---

### Task 1: Content model — four experiences, category fields folded in, no cancellation

**Files:**
- Modify: `src/content/types.ts`, `src/content/experiences.ts`

**Interfaces:**
- Produces on `Experience` (new fields, copied verbatim from the matching category in `src/content/categories.ts`):
  - `tripType: string` — from category `name`
  - `index: string`, `shortName: string`, `time: string`, `meta: string`, `description: string`
  - `chapter: { headline: [string, string]; copy: string; cta: string }`
- Keeps `category: CategorySlug` and `categories.ts` for now (removed in Task 4).

- [ ] **Step 1:** In `experiences.ts`, delete the entries `marea-catamaran`, `sunset-sail-catamaran`, `chefs-table-at-sea`, `high-roller-evening`. Order remaining as listed in Global Constraints.
- [ ] **Step 2:** Delete `"Free cancellation up to 48 hours before departure."` from `standardPolicies`; change The Aurelia's `standardPolicies.slice(1)` to `standardPolicies` (the slice existed only to drop that line).
- [ ] **Step 3:** Add the new fields to `Experience` in `types.ts` and fill them per experience from its category.
- [ ] **Step 4: Verify**

Run: `npx tsc --noEmit && grep -rni cancel src; grep -c 'slug: "' src/content/experiences.ts`
Expected: tsc clean, nothing printed for cancel, count `4`.

- [ ] **Step 5: Commit** — `git commit -am "feat(content): fold categories into four experiences, drop cancellation note"`

---

### Task 2: Home page — experience cards, no Plan form, Voyage links

**Files:**
- Modify: `src/app/page.tsx`, `src/components/home/ExperienceCollection.tsx`, `src/components/home/Voyage.tsx`, `src/components/experience/ExperienceCard.tsx`
- Delete: `src/components/home/PlanForm.tsx`, `src/components/home/PlanProvider.tsx`

**Interfaces:**
- Consumes: Task 1 `Experience` fields; `formatFromPrice(experience)` from `src/lib/booking/format.ts` (returns `{ label, value, suffix? }`).
- Produces: home links of the form `/experiences/${experience.slug}`.

- [ ] **Step 1:** `ExperienceCollection` maps `experiences` (not `categories`): `title={e.title}`, new prop `subtitle={e.tripType}`, `price={formatFromPrice(e)}`, `href={`/experiences/${e.slug}`}`, `cta` = `"Request a quote"` when `bookingMode === "quote"` else `"Book now"`. CardRail label → `"Experiences"`.
- [ ] **Step 2:** Add optional `subtitle?: string` to `ExperienceCardProps`, rendered directly under the title in the card's existing meta text style.
- [ ] **Step 3:** `app/page.tsx`: remove `PlanProvider`, `PlanSection`, `PLAN_LABELS`, `planOptions`. Delete `PlanForm.tsx` and `PlanProvider.tsx`.
- [ ] **Step 4:** `Voyage`: iterate `experiences`; `ChapterCopy` takes `experience: Experience`, shows `{time} · {tripType}` above the headline; its CTA becomes a `next/link` to `/experiences/${slug}` with label `chapter.cta` (no `usePlan`). Chapter nav shows `shortName`.
- [ ] **Step 5: Verify**

Run: `npx tsc --noEmit && npm run lint && grep -rn "usePlan\|PlanSection\|PlanProvider" src`
Expected: clean; grep prints nothing. `npm run dev`, open `/`: four cards titled The Aurelia / Golden Hour Cruise / Skyline Dinner Cruise / Casino Night with trip-type subtitles; each card and Voyage CTA navigates to `/experiences/<slug>` (404 until Task 3 is expected).

- [ ] **Step 6: Commit** — `git add -A && git commit -m "feat(home): one card per experience linking straight to it; remove plan form"`

---

### Task 3: Experience page at `/experiences/[slug]` with sticky booking panel

**Files:**
- Create: `src/app/experiences/[slug]/page.tsx`
- Delete: `src/app/experiences/[category]/` (whole folder — a sibling dynamic segment would conflict), `src/components/experience/Gallery.tsx`, `src/components/experience/BookingPanel.tsx`
- Modify: `src/components/booking/BookingFlow.tsx`, `src/components/experience/MobileBookBar.tsx`

**Interfaces:**
- Consumes: `getExperience(slug)`, `experiences`, Task 1 fields.
- Produces: `export function BookingFlow({ experience }: { experience: Experience })`; panel root element has `id="book"`. `MobileBookBar` props become `{ label: string; priceLabel: string; priceValue: string; priceSuffix?: string }` (no `href`); its button scrolls to `#book`.

- [ ] **Step 1: BookingFlow reshape.**
  - Signature above; drop `useSearchParams`, both URL `useEffect`s, `lastParam`, `StepExperience`, the `select`/`browse` actions, and `browse`/`slug` from `State`.
  - `STEPS = ["Details", "Your details", "Review"] as const`; renumber step checks (Details = 0, Contact = 1, Review = 2; `edit` returns to 0).
  - `init(experience)` returns state with `reconcile(base, experience)` selection.
  - Replace the full-page `<Section>` + dark `<aside>` layout with one panel: price line (`formatFromPrice`) and step indicator, the step body, action row. Root: `<div id="book" className="… lg:sticky lg:top-[calc(var(--header-h)+16px)] lg:max-h-[calc(100dvh-var(--header-h)-32px)] lg:overflow-y-auto">`. Live total (`SummaryList compact`) shows on the Details step under the fields.
  - Keep `BookingFallback` until Task 4.
- [ ] **Step 2: Page.** Read `node_modules/next/dist/docs/` on dynamic routes and `generateStaticParams` first. Keep the existing pattern: default export wraps an async content component in `<Suspense fallback={<ScreenPlaceholder />}>`; `generateStaticParams` returns `experiences.map(e => ({ slug: e.slug }))`; `generateMetadata` unchanged except the type `PageProps<"/experiences/[slug]">`; unknown slug → `notFound()`.
- [ ] **Step 3: Layout** — `lg:grid-cols-[minmax(0,1fr)_400px]` with gap. Left column, in order:
  1. Breadcrumb `Experiences` (→ `/#experiences`) `/ {title}`.
  2. Photo grid: first 3 of `gallery` (fallback `image`), one large + two stacked, `next/image`, no interaction.
  3. Eyebrow `tripType`, `<h1>{title}</h1>`, quick-facts `<dl>`: Duration `duration`; Party size `options.guests.label`; Meeting point `meetingPoint.name`; Price `formatFromPrice` value + suffix.
  4. `overview`, then `highlights` list.
  5. Included / Not included side by side (`md:grid-cols-2`).
  6. "Schedule", "Meeting point" (name, address, instructions), "Policies" — plain `<h2>` headings in the site body scale; no decorative display headings, no full-viewport `Panel` sections.
  Right column: `<BookingFlow experience={experience} />`. Below `lg` the panel renders after the details (not sticky).
- [ ] **Step 4:** `MobileBookBar`: replace the `Link` with a `<button type="button">` calling `document.getElementById("book")?.scrollIntoView({ behavior: "smooth" })`; keep footer-hide behaviour. Delete `Gallery.tsx`, `BookingPanel.tsx`.
- [ ] **Step 5: Static checks**

Run: `npx tsc --noEmit && npm run lint && npm run build`
Expected: clean; build output lists `/experiences/[slug]` with 4 static paths and no `/experiences/[category]`.

- [ ] **Step 6: Browser checks** (`npm run dev`, browser tools):
  - 1366×768, `/experiences/the-aurelia`: panel stays in view while scrolling to the page bottom; on Details the Continue button is visible without page scroll (internal panel scroll allowed).
  - 1440×900: same.
  - Complete a booking on `/experiences/golden-hour-cruise` with extras: total updates; Review shows choices; submit shows a reference; "Edit" returns to Details with choices kept.
  - The Aurelia shows quote wording ("Request a quote") and no price total.
  - 390×844: details then panel; bottom bar button scrolls to panel; bar hides at footer.
  - `/experiences/nope` → 404.
- [ ] **Step 7: Commit** — `git add -A && git commit -m "feat(experience): single-page experience with sticky booking panel"`

---

### Task 4: Remove `/book` and the category layer; fix links

**Files:**
- Delete: `src/app/book/`, `src/content/categories.ts`
- Modify: `src/content/types.ts` (drop `Category`, `CategorySlug`, `Experience.category`), `src/content/experiences.ts` (drop `category` values and `getExperiencesByCategory`), `src/components/layout/SiteHeader.tsx`, `src/components/layout/SiteFooter.tsx`, `src/app/sitemap.ts`, `src/app/robots.ts`, `src/components/booking/BookingFlow.tsx` (drop `BookingFallback` if unused)

**Interfaces:**
- Consumes: Task 3 URLs `/experiences/${slug}`.

- [ ] **Step 1:** Delete the files/folders above; remove `category` from types and data.
- [ ] **Step 2:** Header: "Book" CTA `href` → `/#experiences`; remove `"/book"` from `SOLID_ROUTES` (add experience pages instead if the header sits over light content there — check visually). Footer: remove the `/book` "Booking" nav item; its CTA → `/#experiences`.
- [ ] **Step 3:** `sitemap.ts`: `/`, the existing static pages, and `experiences.map(e => `/experiences/${e.slug}`)`; no `/book`, no category URLs. `robots.ts`: drop the `/book` disallow.
- [ ] **Step 4: Static checks**

Run: `npx tsc --noEmit && npm run lint && npm run build && grep -rn '"/book\|categories\|CategorySlug\|getCategory' src`
Expected: clean build; grep prints nothing.

- [ ] **Step 5: Browser checks:** `/book`, `/experiences/yachts`, `/experiences/yachts/the-aurelia` → 404. Header and footer CTAs land on the home experience cards. `/sitemap.xml` lists exactly 4 experience URLs.
- [ ] **Step 6: Commit** — `git add -A && git commit -m "refactor: remove /book and category layer; one place to book"`

# Failed & Partial Test Cases — RESOLVED

Results from the end-to-end test run against `http://localhost:3000` following `docs/testing-guide.md`.

> **Note (2026-12-13):** this report was written against a stale dev server. Several
> findings (X5, Obs 1, Obs 2) describe code that had already been reworked in
> `85ea9b3` before the report was filed. Each entry below records its resolution.
> All other test cases passed. No source code was changed during the original testing.

## Summary

| ID | Case | Original result | Resolution |
|---|---|---|---|
| E1 | Three photos on every experience page | FAIL | **FIXED** — third photo added to `casino-night`; verified rendering 3 photos |
| X7 | Invalid save shows field errors and moves focus to first error | FAIL | **FIXED** — `noValidate` + focus-first-error; negative price gets styled errors |
| X5 | Saving with no changes leaves the database unchanged | PARTIAL | **ALREADY FIXED** in `85ea9b3` (`changedKeys` guard in `actions.ts`) |
| A1 | First-owner setup flow | PARTIAL / BLOCKED | **SKIPPED by decision** — fresh-setup path covered by `src/lib/auth/setup.test.ts`; E2E needs a DB wipe |
| N2 | Lighthouse (mobile) audit | PARTIAL | **UNCHANGED** — run from Chrome DevTools on a production build |
| Obs 1 | Next.js image `sizes` warning | observation | **NOT REPRODUCIBLE** on current code (stale) |
| Obs 2 | Contact form accepts arbitrary reply contact | observation | **OBSOLETE** — enquiry form removed in `85ea9b3` |
| Obs 3 | Duplicate `id="main"` on admin pages | observation | **FIXED** — inner `<main>` demoted to `<div>` |
| Obs 4 | Admin forms drop clicks before hydration | observation | **FIXED** — buttons disabled until hydrated (`useHydrated`) |
| Obs 5 | `tsc --noEmit` fails on clean `.next` | observation | **FIXED** — `npx next typegen` documented in testing guide |

---

## E1 — Experience gallery shows fewer than three photos on Casino Night — FIXED

- **Fix (2026-12-13):** Added a third gallery entry to `casino-night` in
  `src/content/experiences.ts` (`images.sunset` with alt "Evening skyline from the casino
  terrace", matching the Aurelia's reuse pattern), regenerated `scripts/seed-experiences.sql`,
  and re-seeded the local D1 database
  (`npx wrangler d1 execute DB --local --file scripts/seed-experiences.sql`).
- **Verified:** `/experiences/casino-night` renders three photos (casino, dinner, sunset);
  `json_array_length(gallery) = 3` in the local DB.

## X7 — Invalid experience save does not move focus to the first error field — FIXED

- **Fix (2026-12-13):**
  - `ExperienceForm.tsx`: added `noValidate` to the form so native browser validation no
    longer pre-empts the styled errors (negative prices now surface through the Zod schema,
    which already enforced `nonnegative()`); the save-rejected effect now focuses the first
    control matching the first error key and scrolls it into view (section-scroll retained
    as fallback for form-level errors).
  - Regression test added in `src/lib/admin/experience-form.test.ts`: a negative
    `price.from` is rejected with a `price.from` field error.
- **Verified:** schema seam via unit test. Focus movement itself not exercised E2E (requires
  an admin session; no owner password available to the fixing agent).

## X5 — No-change save still writes to the database — ALREADY FIXED

- The report cited `actions.ts:31-38` always executing the UPDATE. Commit `85ea9b3`
  introduced `changedKeys` (`src/lib/admin/diff.ts`) and the early return
  `if (!changed.length) return { ok: true, message: "No changes to save." }` — no UPDATE, no
  `updated_at` bump. The client also disables Save while nothing is dirty. The finding was an
  artifact of the tester's dev server running pre-`85ea9b3` code.
- `docs/testing-guide.md` X5 expectation updated to match the real behavior.

## A1 — First-owner setup flow could not be exercised from scratch — SKIPPED (by decision)

Not a code defect. The fresh-setup path is covered by unit tests
(`src/lib/auth/setup.test.ts`, verified passing). E2E verification requires wiping
`.wrangler/state` (destroying local bookings/seed data); the owner chose not to.

## N2 — Lighthouse mobile audit not run with Lighthouse CLI — UNCHANGED

Still requires a human-run Lighthouse from Chrome DevTools against a production build (dev
mode includes unminified assets and React dev overhead). The eager-loading checks the agent
could perform passed; see the original report.

---

## Additional defects & observations — resolutions

1. **Image `sizes` warning — NOT REPRODUCIBLE.** All current `fill` + `sizes="100vw"`
   usages (Hero, Voyage stage and reduced-motion panels, PageHero, SiteFooter, contact hero)
   genuinely render at full viewport width. No warning on `/`, `/experiences/the-aurelia`,
   or `/experiences/casino-night` after a full scroll-through on the current build. The
   logged instance predates the `85ea9b3` rework.
2. **Contact form reply validation — OBSOLETE.** The enquiry form and `enquirySchema` were
   removed in `85ea9b3`; `/contact` is a static channels page with no form to validate.
3. **Duplicate `id="main"` — FIXED.** `src/app/admin/layout.tsx` rendered `<main id="main">`
   inside `SiteChrome`'s existing `<main id="main">`. The inner wrapper is now a `<div>`;
   the skip link's `#main` target is unique again.
4. **Pre-hydration dropped clicks — FIXED.** New `useHydrated` hook (`src/lib/useHydrated.ts`);
   Save (ExperienceForm), submit (ActionForm, covers "Add staff"), Sign out, and Sign in
   buttons stay disabled until hydration finishes, instead of swallowing the click.
5. **`tsc --noEmit` on clean `.next` — FIXED (docs).** `docs/testing-guide.md` now documents
   `npx next typegen` (or one `next dev` start) before `tsc` on a fresh clone; expected test
   count updated to 125.

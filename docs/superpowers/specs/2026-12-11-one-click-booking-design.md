# One-click booking: experience pages that book

Date: 2026-12-11 · Status: awaiting owner approval

## Intent

Cut the path from the home page to booking. Today a visitor clicks a home card → category page (2 experiences) → experience page → `/book` (4-step wizard): three clicks before booking starts. After this change: **one click on a home card lands on that experience's page, and the booking form is already there.**

Experience pages must serve the customer and the business, not show off the design: price, what's included, timings, meeting point and policies are readable at a glance, without carousels, lightboxes, "read more" or line clamps.

## Decisions (made by the owner)

1. **No categories.** Each of the four categories has exactly one experience; the category layer is removed and its content folded into that experience.
2. **The booking form lives on the experience page.** Not a separate page.
3. **Layout A:** details in the left column, booking form in a **sticky** right column that stays in view while scrolling (desktop/laptop).
4. **One place to book.** Remove the `/book` page and the home-page "Plan" mini form.
5. **Build approach 1:** reuse the existing `BookingFlow` (pricing, quote vs instant, durations, packages, extras, contact method, review) reshaped into the sticky panel.

## Goals

- Home card → experience page with the booking form in one click.
- Everything a buyer needs (price & unit, duration, party size, meeting point, inclusions/exclusions, schedule, policies) visible without interaction.
- Booking form never cut off by the viewport on a laptop.
- Exactly one booking entry point per experience.

## Non-goals

- Payment integration (Razorpay is Phase 1 work), backend submission, CMS.
- New or rewritten listing copy beyond what moves from categories into experiences.
- Redirects from old URLs — the site is unreleased, nothing links to them.

## Anti-goals (would be a failure even if it works)

- Any core booking fact hidden behind a click, hover, carousel or clamp.
- The sticky form's Continue/Submit button falling below the fold.
- A second booking path anywhere on the site.

## Approaches considered

1. **Reuse `BookingFlow` as the panel (chosen).** Already handles everything; already skips its "Experience" step when one is preselected. Cost: it is ~790 lines and must be reshaped for a narrow, stepped column.
2. **Move the home `PlanSection` form onto the page.** Smaller, already stepped — but collects only date/guests/name/email/notes; no time, duration, packages, extras or price total. A regression for instant bookings. Rejected.
3. **Keep `/book` and embed it in the page.** Keeps two booking surfaces. Rejected (contradicts decision 4).

## Design

### Content model (`src/content/`)

- Keep the four featured experiences: `the-aurelia` (yachts), `golden-hour-cruise` (sunset), `skyline-dinner-cruise` (dinner), `casino-night` (casinos). Delete `marea-catamaran`, `sunset-sail-catamaran`, `chefs-table-at-sea`, `high-roller-evening`.
- Move the category fields still needed onto `Experience`: `index`, `name` (renamed `tripType`, e.g. "Private Yachts"), `shortName`, `time`, `meta`, `description` (card copy), `chapter` (Voyage copy + CTA label). Card price comes from the experience's own `price` via `formatFromPrice` (drop `priceLabel/priceValue/priceSuffix`).
- **Remove the cancellation note everywhere** (owner decision): delete "Free cancellation up to 48 hours before departure." from `standardPolicies`; no cancellation wording anywhere on the site. The Aurelia then uses the full `standardPolicies` list.
- Drop: `Category` type, `CategorySlug`, `Experience.category`, `hero` (category page only), `featured`, `categories.ts` and its helpers. `experiences` array order = home card order (yachts, sunset, dinner, casinos).

### Routes

- Experience page moves to `/experiences/[slug]`. Delete `src/app/experiences/[category]/` (category page and nested experience route).
- Delete `src/app/book/`.
- Update `sitemap.ts` (drop `/book` and category URLs, new experience URLs) and `robots.ts` (drop the `/book` disallow).

### Home page

- `ExperienceCollection`: four cards, one per experience, each linking to `/experiences/[slug]`. **Heading = experience title** ("The Aurelia"), **subtitle = trip type** ("Private Yachts") (owner decision). Voyage chapters label the same way.
- Remove `PlanSection`, `PlanForm.tsx`, `PlanProvider.tsx` and `PLAN_LABELS` in `app/page.tsx`.
- `Voyage`: iterate experiences instead of categories; each chapter CTA becomes a link to that experience page (it currently calls `planFor()` to scroll to the Plan form).

### Header & footer

- Footer "Booking" link and `/book` CTA → removed / pointed at `/#experiences`.
- Header "Book" CTA → `/#experiences`; drop `/book` from `SOLID_ROUTES`.

### Experience page (layout A)

Left column, top to bottom:
1. Breadcrumb `Experiences / <title>` (no category level), with the trip type shown as an eyebrow above the title.
2. **Photos:** up to three gallery images shown together as a static grid (one large, two small). No carousel, no lightbox. `Gallery.tsx` is removed.
3. Title, then a **quick-facts row**: duration, party size (from `options.guests`), meeting point name, price + unit. No cancellation fact.
4. Overview paragraph, then highlights.
5. **Included / Not included** side by side.
6. **Schedule**, **Meeting point** (name, address, instructions), **Policies** — plain readable blocks with plain headings (no decorative display headings like "How the time unfolds.").

Right column (≥ lg): the **booking panel**, `position: sticky` below the header, replacing today's `BookingPanel` price box.

### Booking panel

- `BookingFlow` reshaped to take the `experience` as a prop (no `useSearchParams`, no "Experience" step, no category browse tabs, no experience switching).
- Steps inside the panel: **Details** (date, time, duration/package, guests, extras, live total or "quote by email") → **Your details** (unchanged from today: name, contact method with its single matching field, optional notes) → **Review** → confirmation. Back link on steps 2–3.
- Each step is designed to fit a laptop viewport (≈ 768px tall minus header). Fallback: the panel has a `max-height` of the available viewport and scrolls internally, so the action button is never unreachable.
- Behaviour for `instant` vs `quote` bookings, pricing, validation and reference generation stays as it is.

### Mobile / tablet (< lg)

- Details first, then the booking panel inline at the end of the page (not sticky).
- `MobileBookBar` stays fixed at the bottom; its button scrolls to the inline panel instead of linking to `/book`.

## Calls made by Claude (check these)

- Booking "Your details" step keeps today's fields and validation (contact method + one matching field, optional notes); notes matter for yacht quotes.
- `tripType` is the name of the folded-in category `name` field.
- Mobile: inline panel at page end + existing bottom bar scrolling to it.

## Left to the builder

- Exact sticky offsets and step heights, verified at 1366×768 and 1440×900.
- Whether quick facts render as chips or a definition list, within the site's existing type scale.
- File/component names for the reshaped flow (e.g. keep `BookingFlow`, delete `BookingPanel`).
- Removing now-dead code (`Gallery`, `CardRail` if unused, `isCategorySlug`, etc.).

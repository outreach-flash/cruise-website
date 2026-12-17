# Experience products and specimen catalog — design

Status: written 2026-12-17 from a brainstorming session with the developer. Decisions marked **(call)** were made by Claude and not objected to; everything else was stated by the developer.

## Intent

The client (The Waterline) wants each of the four experiences (e.g. Sunset Dinner) to hold several **products**. The first is the client's own offering; the others are run by competing companies. The client resells those and takes a commission, which they settle themselves, offline. Guests pick an experience on the home page, compare its products, then book one product on today's booking page.

## Goals

- An experience holds one or more products. Every bookable detail (price, times, options, gallery, schedule, policies, availability) belongs to the product.
- Home page → experience → **specimen cabinet** (catalog) → product booking page.
- An experience with exactly one visible product skips the cabinet and links straight to that product.
- Admin: full create / read / update / delete for experiences and for the products inside each one.
- Products can be **featured** (admin switch). Featured products sort to the top and carry a brass "Featured" plate on their card.
- Bookings on partner products use the statuses `new`, `forwarded`, `cancelled`. Bookings on own products keep `new`, `contacted`, `confirmed`, `cancelled`.
- **Hidden** (existing live switch, seasonal) and **Deleted** (soft delete, "never list again") both exist for experiences and products. Deleted also exists for bookings.
- Backwards compatible: no booking is ever lost or orphaned; old `/experiences/<slug>` links keep working; the live site looks unchanged right after the migration (each experience has one product).

## Non-goals

- No commission rate, commission amount, or commission reporting anywhere. The client handles it.
- Guests never see which company runs a product (no "Operated by" label) and never see whether it is the client's own.
- No emails or hand-off to partner companies; staff forward bookings themselves.
- No restore UI for deleted items (the developer restores by hand in D1 if ever needed).
- Not in this round, from the pasted "Tactile Specimens" brief: the **plate mode switcher** and the **technical specification table / coordinates** (no data exists for them), and the full-screen in-cabinet detail view with its own booking form (cards open the real booking page instead). Mock data for 8 items is not needed; data comes from the admin.
- No separate companies table. Company is a free-text, admin-only field.

## Anti-goals

- A guest can tell the products apart by owner, or sees an ad-like badge other than the Featured plate.
- A booking points at a product or experience that no longer resolves.
- The cabinet looks like a generic e-commerce grid instead of The Waterline's paper/ink/copper editorial style.

## Data model

Approaches considered:
1. **Existing `experiences` rows become products; a new slim `experiences` table groups them.** Chosen. Every booking detail already lives on today's rows, so they move as-is.
2. Products as a JSON list inside each experience row. Rejected: bookings could not reference a product, every edit rewrites the list.
3. A separate companies table. Rejected: nothing about a company is stored except its name.

### `experiences` (the group) — home card + Voyage chapter

`slug` (PK), `title`, `trip_type`, `index`, `short_name`, `time`, `meta`, `description`, `chapter` (json), `image` (json), `enabled`, `sort_order`, `deleted_at` (nullable ISO), `updated_at`.

### `products` (new) — everything bookable

`slug` (PK, globally unique), `experience_slug`, `title`, `trip_type` (card subtitle), `description` (card copy), `location`, `duration`, `highlight`, `overview`, `booking_mode`, `price`, `image`, `gallery`, `highlights`, `schedule`, `inclusions`, `exclusions`, `meeting_point`, `policies`, `options`, `blocked_dates`, `price_rules`, `placeholder`, `enabled`, `sort_order`, `booking_opens_on`, `booking_closes_on`, `company` (text, admin-only), `own` (bool), `featured` (bool, default false), `deleted_at`, `updated_at`.

### `bookings`

- Keep `experience_slug` (the experience at booking time; booking-field scoping, inbox filter and dashboard stay experience-level unchanged).
- Add `product_slug` (backfilled for old rows) and `deleted_at`.
- `BOOKING_STATUSES` gains `forwarded`. Allowed statuses depend on the product: own → new/contacted/confirmed/cancelled; partner → new/forwarded/cancelled. A booking already in a status outside its list keeps it and shows it.

### Migration (no data loss)

1. Create `products`; copy every `experiences` row into it with `experience_slug = slug`, `own = 1`, `company = 'The Waterline'`, `featured = 0`.
2. Backfill `bookings.product_slug = experience_slug`.
3. Drop the product-only columns from `experiences`.

Each experience therefore keeps its slug and gets one product with the same slug. Two drizzle-generated migrations (additions + data copy, then drops) avoid drizzle-kit's interactive rename prompt **(call)**.

## Ordering

Products in a cabinet: featured first, then the client's own, then admin `sort_order` **(call: own-before-others was agreed earlier; featured-on-top was stated later and wins)**. Experiences on the home page: `sort_order`. Admin reorders both with up/down buttons, not drag **(call)**.

## Visibility rules

- A product is visible when `enabled`, not deleted, and its experience is visible.
- An experience is visible when `enabled`, not deleted, and it has at least one visible product. Invisible experiences drop off the home page and Voyage.
- Deleting an experience soft-deletes its products at the same time. Deleted rows disappear from all admin lists and guest pages but stay in D1; bookings on them still show the product and experience names.
- Deleting a booking removes it from the inbox, the booking page (404) and all stats.
- Slugs are created from the title on creation and never change, because bookings reference them **(call)**.

## Guest experience

### URLs

- `/experiences/<experience>` — the cabinet. If the experience has one visible product, it redirects to that product. Old links therefore still work.
- `/experiences/<experience>/<product>` — today's booking page, unchanged in content. 404 if the product is not visible or belongs to another experience.
- Home cards and Voyage chapter links point straight at the product URL when there is one product, at the cabinet otherwise. The home card's "from" price is the lowest of the experience's visible products.

### Cabinet as a pop-over

Opened from the site, the cabinet is a large pop-over over the current page (Next.js intercepting + parallel routes, `@modal` slot in the root layout). The URL changes to `/experiences/<experience>`, so it can be shared; a refresh or direct visit renders the same cabinet as a full page. Esc, the "← Back" control, a backdrop click and the browser back button close it. `role="dialog"`, `aria-modal="true"`, focus moves into it and returns on close, page scroll is locked (Lenis stopped; the panel scrolls with `data-lenis-prevent`).

### Cabinet look ("Tactile Specimens", adapted)

Uses the public-site tokens already in `globals.css` (paper, paper-blue, ink-950/900/700, mist, copper, copper-deep, brass; Unna display, Quattrocento Sans body, tabular numerals), the `eyebrow` / `micro` / `display-heading` utilities, and the signature easing `cubic-bezier(0.22, 1, 0.36, 1)`. Reduced motion disables lift/zoom/fade.

- Header: eyebrow, experience title in Unna, the experience description.
- Grid: 1 column on phones, 2 on tablets, on desktop as many columns as products up to 4 (2 products → 2 columns), so it never looks half-empty.
- Specimen tray card: paper surface, mist hairline frame, brass rivets at the top corners; code `WL-0N · SPECIMEN 0N` (N = position in display order) in tabular numerals, copper; photo in a bordered plate with hover zoom and a fallback graphic when the image fails; title in Unna; subtitle (`trip_type`); description clamped to two lines; footer under a mist hairline with "from <price>" in tabular figures and "Inspect →".
- **Featured**: a brass plate stamped "Featured" on the card (engraved-plate look, not a pill badge). Required.
- Hover/focus: lift 5px, copper border, slightly deeper shadow (220–420ms); colour shifts 150–200ms; 2px copper focus ring.
- The whole card is one link to the product page.

### Product page

Content unchanged. The breadcrumb reads Experiences / <experience> / <product> and links to the cabinet (or home when the experience has one product). The header picks up the cabinet's language: specimen code above the title **(call)**.

## Admin

Same look and patterns as today (BoardUI tokens, server actions next to pages, CASL).

- **Experiences list**: adds a product-count column, "New experience" (title → creates a hidden experience, opens it), up/down order, delete (confirm).
- **Experience page** (`/admin/experiences/<slug>`): the group fields (title, subtitle, card meta and description, Voyage chapter copy, image, time, index, short name), Live switch, delete, and a **Products** table: title, company, Own/Partner, **Featured switch**, Live switch, from-price, warnings, up/down, delete, and "New product" (title, company, own → creates a hidden product, opens it).
- **Product page** (`/admin/experiences/<slug>/products/<product>`): today's experience form, plus company, own and featured. Live switch, delete, undo after save as today.
- **Bookings**: inbox and detail show "Experience · Product"; the status choices follow the product (own vs partner); owners get "Delete booking". Inbox tabs gain "Forwarded".
- **Permissions**: editors may edit the content fields of experiences and products (as today). Creating, deleting, reordering, company/own/featured, live switches and prices stay owner-only.
- A new item is created hidden with blank content; the existing full-record validation stops it from going live until its required fields are filled.

## Constraints

- Next.js 16.4 App Router with Cache Components on OpenNext/Cloudflare Workers. Read `node_modules/next/dist/docs/` (intercepting-routes, parallel-routes) before writing routes. The home page and sitemap stay dynamic (`connection()`): a static re-prerender after `updateTag` hangs on Workers.
- Data reads stay in `src/lib/data/` behind `"use cache"` + `cacheTag("experiences")`; every admin write calls `updateTag("experiences")`.
- The build prerenders from **local** D1: migrate and re-seed locally before `opennextjs-cloudflare build`.
- Remote migration and deploy only with the developer's explicit OK.
- Work on a branch off `main`; merge to `dev` to test; PR to `main`.

## Left to the builder

Exact component split, how a blank new product shows in the admin, copy of confirmation dialogs, exact shadow values, and the fallback graphic.

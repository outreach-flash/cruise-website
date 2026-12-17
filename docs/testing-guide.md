# Waterline: test plan for an AI testing agent

Give this whole file to the agent. It covers setup, rules, and the test cases to run, with the expected result for each.

## 0. Ground rules for the tester

- Test against the **local** app only (`http://localhost:3000`). Never run `wrangler ... --remote`, `deploy`, or `secret put`. Do not touch the Cloudflare database.
- Do not edit source code. This is a test run. Record failures; do not fix them.
- Confirm each result by looking at the rendered page, the browser console, and (for data) the local database. Do not guess.
- For each case record: ID, PASS / FAIL / BLOCKED, what you saw, and a screenshot for every FAIL.
- Known harmless noise: a `Math.random()` prerender warning from Better Auth on admin pages. Not a failure.
- Local data lives in `.wrangler/state`. Bookings made here never appear in the Cloudflare dashboard.

## 1. Setup

```
npm install
cp .dev.vars.example .dev.vars        # skip if .dev.vars exists
# .dev.vars needs: BETTER_AUTH_SECRET=<openssl rand -base64 32>, BETTER_AUTH_URL=http://localhost:3000, SETUP_TOKEN=local-setup-token
npm run db:migrate:local
npx wrangler d1 execute DB --local --file scripts/seed-experiences.sql
npm run dev
```

Automated checks first (all must pass before manual testing):

```
npx next typegen        # once, on a clean checkout: generates .next/types for PageProps/LayoutProps
npx tsc --noEmit
npm run lint
npx vitest run          # expect 125 passing tests
npm run build
```

> `tsc` alone fails on a fresh clone with `Cannot find name 'PageProps'`: the global route types are generated into `.next/types` by `next dev`, `next build` or `next typegen`, and neither has run yet. Typegen (or one dev-server start) fixes it.

First owner: open `/admin/setup`, enter token `local-setup-token`, name, email, password (12+ characters). Then sign in at `/admin/login`. Create an Editor in `/admin/staff` for the role tests. Use a private window for the editor session.

Optional demo data for the dashboard charts: insert bookings whose references start with `WL-DEMO`, and remove them afterwards with
`npx wrangler d1 execute DB --local --command "delete from bookings where reference like 'WL-DEMO%'"`.

Test the layouts at 1440x900, 1366x768 and 390x844 (phone).

## 2. The four experiences (expected content)

| Slug | Trip type | Booking mode | Price |
|---|---|---|---|
| `the-aurelia` | Private Yachts | quote request | "On request" |
| `golden-hour-cruise` | Sunset Cruises | instant | from $65 per guest; extras: cava $38/booking, front-row $12/guest, photo $25/booking |
| `skyline-dinner-cruise` | Dinner Cruises | instant | from $95 per guest; packages classic $0, window +$20/guest, pairing +$45/guest; extra cake $30/booking |
| `casino-night` | Casino Nights | instant | from $40 per guest; passes classic $0, gold +$30/guest, VIP +$80/guest |

## 3. Public site cases

### Home (`/`)
- **H1** Exactly 4 experience cards. Each shows the experience name as the title and the trip type underneath. No category cards, no "Plan" form.
- **H2** Clicking each card goes straight to `/experiences/<slug>` in one click.
- **H3** The full-screen story chapters each have a button that links to the matching experience page.
- **H4** The hero image loads without a console warning about LCP or `loading="eager"` (hard reload with DevTools open).
- **H5** Header and footer have no link to `/book` or to category pages.

### Removed routes
- **R1** `/book`, `/experiences/yachts`, `/experiences/sunset`, `/experiences/dinner`, `/experiences/casinos` all show the "not found" page.
- **R2** `/experiences/does-not-exist` shows "not found".
- **R3** `/sitemap.xml` lists the home, about, contact and the 4 experience URLs, and no removed URLs.

### Experience page (each of the 4)
- **E1** Three photos shown together (no slider, no lightbox). Quick-facts row: duration, party size, meeting point, price.
- **E2** Description, Included / Not included side by side, schedule, meeting point and policies are all visible without clicking anything.
- **E3** Search the whole site for the word "cancel". No cancellation wording anywhere.
- **E4** At 1366x768 the booking panel is pinned on the right and its Continue button stays visible while scrolling the page.
- **E5** On a phone the details come first, the panel is at the bottom, and a fixed "Book now" / "Request a quote" bar scrolls to it. The bar hides while the panel is on screen.

### Cabinet and products
- **C1** A group with several products: its home card opens the cabinet pop-over over the home page at `/experiences/<slug>`. A group with a single product links straight to `/experiences/<slug>/<product>`, and opening `/experiences/<slug>` redirects there.
- **C2** Featured products are listed first with the brass "Featured" plate; then own, then the rest by sort order.
- **C3** Esc, the close button and browser Back close the pop-over and return to the home page. Opening `/experiences/<slug>` directly (reload) shows the full-page cabinet.
- **C4** Each cabinet card opens `/experiences/<slug>/<product>`, the booking page.
- **C5** View source on the cabinet and on product pages: the `company` name of a partner product never appears (`curl -s <url> | grep -c "<company>"` is 0).
- **C6** Hidden vs deleted: a product switched off is gone from lists and its URL is not found. Deleted in admin (soft delete, `deleted_at` set, row kept) is the same publicly, and cannot be booked.
- **C7** A product created in admin is reachable at its URL right away, without a rebuild.

### Booking panel, instant experiences
Run on `golden-hour-cruise`, then spot-check the other two.
- **B1** Details step: pick a date, time and guests; the price total updates live. 2 guests with cava and photo = 2x65 + 38 + 25 = 193.
- **B2** Dinner: window package with 3 guests = 3x(95+20) = 345; adding the cake = 375.
- **B3** Casino: gold pass with 4 guests = 4x(40+30) = 280.
- **B4** Required fields: Continue without a date shows an inline error and moves focus to the problem field.
- **B5** Your details step: an invalid email, an invalid phone number and a 1-character name each show an error. WhatsApp and phone ask for a number with country code.
- **B6** Review step is one full-width column. "Edit request" returns to the Date field with the entries kept.
- **B7** Sending shows a confirmation with a reference like `WL-XXXXXX`. The local database has the booking with the same details and status `new`.
- **B8** Notes (up to 1000 characters) are saved.
- **B9** Honeypot: fill the hidden `website` field with dev tools and send. The booking must not be saved.

### Booking panel, quote experience
- **Q1** `the-aurelia` shows "Request a quote" and no price total, and the panel still collects date, time, duration, guests, contact and notes.
- **Q2** Sending produces a reference, and the saved booking has no price.

### Server-side checks (curl, or the browser network tab on the booking request)
- **S1** A date in the past, a blocked date, or a date outside the booking window is refused.
- **S2** An unknown experience slug, duration id, package id or extra id is refused.
- **S3** A client-supplied `total` is ignored; the stored price is calculated on the server.
- **S4** More than 30 extras is refused.
- **S5** A switched-off experience cannot be booked (see X9).

### Contact and About
- **C1** `/contact` shows Email, Phone and WhatsApp links (mailto:, tel:, wa.me) instead of a form. The hero image gives no LCP warning.
- **C2** `/about` loads with no console errors.

## 4. Admin cases

### Access and login
- **A1** While no user exists, `/admin/setup` works. A wrong token is refused. After the first owner exists, `/admin/setup` shows "not found".
- **A2** `/admin/*` pages redirect to `/admin/login` when signed out. A wrong password shows an error that does not reveal whether the email exists.
- **A3** A password under 12 characters is refused at setup and when staff are created.
- **A4** Sign out returns to the login page, and the back button does not give access to admin pages.

### Dashboard (`/admin`, owner)
- **D1** Four stat tiles: awaiting reply, last 7 days, upcoming trips, experiences live. Numbers match the database (`select status, count(*) from bookings group by status`).
- **D2** Range buttons Today / 7 days / 30 days / 12 months / Custom change the bar chart, the by-experience chart and the status donut together.
- **D3** Custom range uses the From and To date pickers. A To date before From is handled without a crash.
- **D4** Charts animate from zero with easing each time the range changes. With "reduce motion" on, there is no animation.
- **D5** Numbers in tiles, tables and chips line up (tabular figures): `1111` and `8888` render at the same width.
- **D6** Latest requests and upcoming trips lists link to the booking pages.
- **D7** An editor sees a reduced dashboard with no booking data.

### Experiences (owner)
- **X1** List shows all 4 with on/off status.
- **X2** The editor has sections: Basics, Story, Included, Schedule, Meeting point, Photos, Home page story, Availability, Pricing, Booking options. The section links at the top jump to each.
- **X3** Controls behave as intended: on/off switch; pricing model selector (per guest / per booking / quote); `$` price box; item lists with add (Enter), reorder, delete; schedule timeline; departure-time chips; party-size steppers; duration, package and extras cards; main-photo and gallery pickers; date inputs plus a month calendar where clicking a day blocks or unblocks it.
- **X4** Switching to the quote pricing model makes the price read-only and the public page shows "Request a quote".
- **X5** Save with no changes: the Save button is disabled while nothing is dirty, and a forced save reports "No changes to save." The database row (including `updated_at`) is untouched.
- **X6** Change the price, save, then check the public page and the booking total use the new price.
- **X7** Save with invalid data (empty name, negative price) shows field errors, saves nothing, and moves focus to the first error.
- **X8** The Save bar stays visible at the bottom of the screen on a long form.
- **X9** Switch an experience off and save. Its public page, home card and sitemap entry disappear (not found). Switch it on and they return.
- **X10** Set a booking window and blocked dates. On the public page the date picker disallows days outside the window and blocked days.

### Products (owner)
- **R1** `/admin/experiences/<slug>` shows the group form and a products table; create, reorder, Featured toggle, hide and delete work, and each write shows on the public site.
- **R2** Product editor at `/admin/experiences/<slug>/products/<product>`: `company` and `own` appear only here, never on public pages. The editor role sees only the fields in `EDITOR_PRODUCT_FIELDS`.

### Bookings (owner)
- **K1** List shows the newest bookings with reference, experience, date, guests, status.
- **K2** Open the booking from B7. Details match what was submitted. Change status new -> contacted -> confirmed -> cancelled; each change persists after reload.
- **K3** An unknown reference shows "not found".
- **K4** A booking on a partner product shows as "Experience · Product" in the list and detail, and its status accepts `forwarded` (partner: new, forwarded, cancelled; own: new, contacted, confirmed, cancelled).
- **K5** Saving a booking without changing its status adds no event and changes nothing.

### Staff (owner)
- **T1** Create an editor with email, name and password.
- **T2** Change roles; reset a password; the new password works at login and the old one does not.
- **T3** Last-owner rule: as the only owner, demoting yourself is refused with "There must always be at least one owner." With a second owner it works.
- **T4** There is no Remove button on your own row, and removing yourself on the server is refused ("You cannot remove yourself.").

### Editor role (private window)
- **P1** Menu shows Dashboard and Experiences only.
- **P2** `/admin/bookings`, `/admin/bookings/<ref>` and `/admin/staff` are refused ("not found").
- **P3** In the experience editor, price, on/off, booking window, blocked dates and option names are read-only or absent. Wording and photos are editable and save.
- **P4** Tamper test: as the editor, add a price field to the form submission with dev tools. The price must not change in the database.
- **P5** Better Auth's own admin web addresses (for example `/api/auth/admin/*`) are blocked for everyone.

### Look and layout
- **L1** Sidebar at 1440x900 and 1366x768. At 390 px width it becomes a top bar and tables scroll or restack without breaking the page.
- **L2** No text overflows its card, nothing overlaps, and keyboard focus is visible on every control.
- **L3** Every form control has a visible label, and the Tab order is logical.

## 5. Performance and console
- **N1** Console has no errors on any public or admin page (ignore the known `Math.random()` warning).
- **N2** In DevTools -> Lighthouse (mobile) on `/` and one experience page, the LCP image is not lazy-loaded and has no warning.
- **N3** `npm run build` finishes without errors.

## 6. Report format

End with a table: ID, result, short note, screenshot path for failures. List any behavior you saw that is not covered by these cases under "Other observations". Do not mark a case PASS unless you checked it yourself.

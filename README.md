# The Waterline — Next.js site

Cruises, casinos & yachts in Barcelona. Next.js 16 (App Router, Cache Components, Partial Prefetching) + Tailwind CSS 4 + GSAP/Lenis.

```bash
npm install
npm run dev      # http://localhost:3000
npm run build && npm start
npm run lint
```

Optional: `NEXT_PUBLIC_SITE_URL` (used for metadata, sitemap, robots).

## Layout rule: one section = one viewport

Every section is exactly `100dvh` (`<Section>` → `.screen-section` in `src/app/globals.css`).
Dense content adapts instead of overflowing: viewport-relative type (`clamp(…, dvh, …)`), mobile
carousels, step-by-step forms. The voyage stage is pinned with ScrollTrigger (the visible stage stays
one viewport). Safety valve: below 520px viewport height (landscape phones) sections grow to
`min-height: 100dvh` rather than clip.

## Structure

```
src/app/                         routes: /, /experiences/[category], /experiences/[category]/[slug],
                                 /book, /about, /contact, sitemap, robots, not-found
src/components/home/             Hero, ExperienceCollection, Voyage (pinned), PlanForm
src/components/experience/       ExperienceCard, CardRail, Gallery, BookingPanel, MobileBookBar
src/components/booking/          BookingFlow (PRD §4: experience → details → contact → review)
src/components/motion/           SmoothScroll (Lenis + GSAP ticker), Reveal, gsap registration
src/content/                     typed static content — shape mirrors the Phase 1 CMS collections
src/lib/booking/                 pricing, formatting, references, zod schemas
```

All listings in `src/content/experiences.ts` are **sample content** (`placeholder: true`) until the
operator supplies approved listings, schedules, prices and photos (PRD §7).

## Phase 1 (planned)

Payload CMS on Cloudflare Workers (OpenNext) + D1 + R2, Razorpay payments (instant for sunset/dinner/
casino; quote → payment link for yachts), receipts via Cloudflare Email Service. The client-side
pricing in `src/lib/booking/pricing.ts` is indicative only — Phase 1 recomputes it on the server.

# Deploying to Cloudflare Workers

Nothing here has been run for real. Ask the owner before any real deploy. Names come from `wrangler.jsonc` (worker `waterline`, database `cruise-website`, KV namespace `waterline-opennext-cache`).

## 1. One-time setup

1. `npx wrangler login` (your own Cloudflare account).
2. Done 2026-12-12: D1 database `cruise-website` (id `8be422e8-0ccb-4eb0-a3e2-2fefd4088a8b`) is in `wrangler.jsonc` for both `DB` and `NEXT_TAG_CACHE_D1`.
3. Done 2026-12-12: the page cache uses a KV namespace (`NEXT_INC_CACHE_KV`, id `f3c5e180365b4a1e80ed5c8e43098e58`) instead of R2, because R2 needs a payment method. KV free tier: 1,000 writes/day. To move to R2 later, create a bucket, add an `r2_buckets` binding `NEXT_INC_CACHE_R2_BUCKET` and switch `open-next.config.ts` to `r2IncrementalCache`.
4. Done 2026-12-12: remote migrations 0000-0002 applied and the 4 experiences seeded.
5. Run `npm run cf-typegen` again whenever bindings change.

The tag cache shares this database. OpenNext creates its own `revalidations` table on its own, outside the drizzle migrations. Do not drop it and do not expect it in `drizzle/`.

## 2. Secrets and URL

```
npx wrangler secret put BETTER_AUTH_SECRET   # paste: openssl rand -base64 32
npx wrangler secret put SETUP_TOKEN          # any long random string, temporary
```

Set `BETTER_AUTH_URL` to the real public URL (for example `https://waterline.example.com`) as a Worker variable (`vars` in `wrangler.jsonc`, or the dashboard) or with `wrangler secret put BETTER_AUTH_URL`. It must match the address people open exactly.

## 3. Database: migrate and seed

The build reads the LOCAL D1 database (`.wrangler/state`, through `getPlatformProxy`; there is no `remote: true` binding), and the experience pages are prerendered from it. So before building, make sure local data is clean and current:

```
npm run db:migrate:local
npx wrangler d1 execute DB --local --file scripts/seed-experiences.sql
```

If you have tested locally and edited experiences, wipe `.wrangler/state` first (or the edits get baked into the built pages). The remote database is what the live site uses at runtime, so migrate and seed it too:

```
npx wrangler d1 migrations apply DB --remote
npx wrangler d1 execute DB --remote --file scripts/seed-experiences.sql
```

WARNING: the seed is for first setup only. It uses `INSERT OR REPLACE`, so it resets every experience's enabled flag, booking window and blocked dates (and any edited wording or prices). Never run it against live data after launch. Make later changes in /admin.

## 3b. Products migration (0006/0007)

Instructions only; run each step by hand, in this order. The build reads only LOCAL D1 (`.wrangler/state`), which is why the build comes before the remote migration: the remote migration must be followed straight away by the deploy.

1. Back up remote D1: `npx wrangler d1 export DB --remote --output <file>`. Note the booking and experience counts.
2. Migrate local D1 and seed it (section 3), so the build sees the new tables and data.
3. Build: `npx opennextjs-cloudflare build`.
4. Apply the remote migrations, immediately followed by the deploy: `npx wrangler d1 migrations apply DB --remote`, then `npx opennextjs-cloudflare deploy`. 0006 adds the new tables and copies the data; 0007 drops columns the old worker still reads, so the old worker breaks between these two commands. Keep the gap short.
5. Run once: `npx wrangler d1 execute DB --remote --command "UPDATE bookings SET product_slug = experience_slug WHERE product_slug = ''"`. This covers bookings made in the window. Running it twice does no harm.
6. Verify the counts match the pre-migration ones.
7. In /admin, save any experience once, or toggle one Live off and on, so the cached pages built from local data refresh.

## 4. Build and deploy

```
npx opennextjs-cloudflare build
npx opennextjs-cloudflare deploy   # real deploy: ask the owner first
```

`opennextjs-cloudflare deploy` populates the cache and then deploys; do not use plain `wrangler deploy`.

An untracked `bun.lock` makes OpenNext use bun. Delete it or keep it in sync with `package.json`.

## 5. First owner

1. Open `https://<your-url>/admin/setup`, enter the `SETUP_TOKEN`, and create the owner.
2. Sign in at `/admin/login`.
3. Remove the token: `npx wrangler secret delete SETUP_TOKEN`. Do this once an owner exists.

## 6. Before launch

- Brute-force protection: Better Auth's sign-in rate limit is per Workers isolate, so it is not a reliable global limit. Add a Cloudflare WAF rate-limiting rule on `/api/auth/sign-in/*` (for example 5 requests per 10 seconds per IP, action Block).
- Password hashing uses a lot of CPU per sign-in and may exceed the Workers Free plan's CPU limit. The paid plan is recommended.
- Future pages: any fully static page that reads tagged data needs `connection()` inside a `<Suspense>` boundary, otherwise `updateTag` on Workers will not refresh it.

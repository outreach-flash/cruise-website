# Deploying to Cloudflare Workers

Nothing here has been run for real. Ask the owner before any real deploy. Names come from `wrangler.jsonc` (worker `waterline`, database `waterline-db`, R2 bucket `waterline-opennext-cache`).

## 1. One-time setup

1. `npx wrangler login` (your own Cloudflare account).
2. Create the database: `npx wrangler d1 create waterline-db`. Copy the `database_id` it prints.
3. Replace the placeholder `database_id` (`00000000-0000-0000-0000-000000000000`) in `wrangler.jsonc`. It appears twice: the `DB` binding and the `NEXT_TAG_CACHE_D1` binding. Both must use the same real id.
4. Create the cache bucket: `npx wrangler r2 bucket create waterline-opennext-cache`.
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

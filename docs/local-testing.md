# Testing locally

Everything runs on your machine with a local database. Nothing touches Cloudflare.

## 1. Prerequisites and install

You need Node.js (a current LTS) and npm. Then, in the project folder:

```
npm install
```

## 2. Create `.dev.vars`

```
cp .dev.vars.example .dev.vars
openssl rand -base64 32
```

Open `.dev.vars` (it is git-ignored) and fill in:

```
BETTER_AUTH_SECRET=<paste the openssl output>
BETTER_AUTH_URL=http://localhost:3000
SETUP_TOKEN=local-setup-token
```

If the dev server is already running, restart it after changing `.dev.vars`.

## 3. Database and sample data

```
npm run db:migrate:local
npx wrangler d1 execute DB --local --file scripts/seed-experiences.sql
```

This creates the tables and loads the 4 experiences and their products (the seed writes both the `experiences` and `products` tables) from the committed `scripts/seed-experiences.sql`. (Optional: after you change `src/content/experiences.ts`, regenerate it with `npx tsx scripts/seed-experiences.ts`; a diff in the SQL is then expected.) Warning: seeding again resets every experience's enabled flag, booking window and blocked dates (and edited text and prices) back to defaults.

## 4. Run the site

```
npm run dev
```

Open http://localhost:3000. `BETTER_AUTH_URL` must match the address you open (same host and port), or sign-in will fail. If you use another port, change it in `.dev.vars` and restart.

To try it in the real Workers runtime instead, run `npm run preview` (it builds first, so it is slower). It prints its own URL; set `BETTER_AUTH_URL` to that URL.

## 5. First owner

1. Go to http://localhost:3000/admin/setup.
2. Enter the token `local-setup-token`, your name, email and a password.
3. Sign in at http://localhost:3000/admin/login.

Setup only works while there are no users.

## 6. Walkthrough

1. Edit an experience: /admin/experiences, open one, change the price, save. Check the public page shows the new price, and that the booking total uses it.
2. Switch an experience off, save, and check its public page now shows the not-found page and it is gone from lists. Switch it on again.
3. Booking window and blocked dates: set an opening and closing date and a few blocked dates, save, then open the experience's date picker. Dates outside the window and blocked dates should not be selectable.
4. Make a booking on a public experience page. Then open /admin/bookings, find it by its reference (like `WL-XXXXXX`), open it and change its status.
5. Editor: in /admin/staff create an editor with a password. Open a private window, go to /admin/login and sign in as the editor. They should be able to edit wording and photos only. No price, enabled, booking window or blocked dates, and no Bookings or Staff in the menu (opening those URLs should be refused).
6. Last-owner protection: as the only owner, demote yourself in /admin/staff (set your role to editor). It refuses with "There must always be at least one owner." Add a second owner; now demoting yourself works. You can never remove your own account: there is no Remove button on your own row, and the server refuses with "You cannot remove yourself." To test removal, remove the other owner from your account instead.

## 7. Useful commands

Look inside the local database (read-only queries are safest):

```
npx wrangler d1 execute DB --local --command "SELECT slug, enabled, price FROM products"
npx wrangler d1 execute DB --local --command "SELECT slug, experience_slug, featured, own, deleted_at FROM products"
npx wrangler d1 execute DB --local --command "SELECT reference, status FROM bookings"
npx wrangler d1 execute DB --local --command "SELECT email, role FROM user"
```

Reset local data (optional, be careful): the local database is files under `.wrangler/state`. Stopping the dev server and deleting that folder wipes all local users, bookings and edits; then repeat steps 3 and 5. Make sure you are in this project folder and that nothing there is needed first.

## 8. Known quirks

- Sign-in is rate limited (about 3 tries per 10 seconds) only under `npm run preview` (Better Auth enables the limit when `NODE_ENV=production`), not under `next dev`. Too many quick tries returns 429; wait and retry.
- Unknown or disabled pages return HTTP 200 showing the not-found page, not a 404 status.
- After an admin save, the home page sections refresh on the next request, not instantly in an open tab. Reload.
- After changing bindings in `wrangler.jsonc`, run `npm run cf-typegen`.
- An untracked `bun.lock` in the folder makes OpenNext (used by `npm run preview` and deploys) use bun. Delete it or keep it in sync with `package.json` (your file, your call).

# HANDOFF: Waterline admin (BoardUI), after the client mock demo

Date: 2026-12-13

## Focus of the next session

The admin side is ready for a client **mock demo**. The next sessions will handle the **change requests the client raises after the demo**. Nothing new is planned yet.

1. Wait for the client's change list.
2. Sort the changes by size.
3. Agree on each change with the user before you build it.

## Where things stand

- **Branch `admin-boardui`** (made from `main` at 5006950): the BoardUI admin redesign is committed here, not merged to `main`.
  - Run `git diff main --stat` to see the scope.
  - Merge only when the user asks.
- **`main`:** holds all earlier admin work (dashboard, bookings inbox, experience editor, booking fields, India defaults).
- **Not deployed.** The remote D1 migrations 0000–0005 are applied. The Worker secrets are not set.
- **Full state, decisions and Cloudflare resource IDs:** see the Claude Code auto-memory file `admin-build-status.md` (local to the developer machine). Read the last two "Update" paragraphs.
- **Runbooks:**
  - `docs/local-testing.md`: local dev and local D1.
  - `docs/deploy-cloudflare.md`: deploying.
  - `docs/testing-guide.md`: the brief for a test agent.
  - Earlier design specs are in `docs/superpowers/`.

### Redesign summary (not recorded anywhere else yet)

- **Components:** the admin now uses **free BoardUI components only**. The user's rule: STRICTLY free, no Pro or paid items. The component source is vendored under:
  - `src/components/{base,application,foundations}`
  - `src/styles`
  - `src/utils/cx.ts`
- **Style scoping:** BoardUI base styles apply only inside `.admin`, so the public site is unaffected.
- **Admin-wide overrides:** these live in `src/app/admin/admin.css` under `html:has(.admin)`:
  - 15px root font size;
  - radii of 3–8px;
  - no card shadows;
  - true white for `--color-white`. The site's own "white" is a green-tinted paper colour.
- **MUI:** still used for the charts (`ChartsMui`) and the date pickers. Swapping the charts away from MUI was offered, but the user never approved it.
- **Look:** the user's last feedback was "smaller, flatter, sharper borders, clearer separation". It has been applied and checked in a browser on the dashboard, bookings inbox, booking fields and experience editor.
- **Server/client gotcha:** a server page cannot import non-component values from a `"use client"` file. That is why `FIELD_TYPE_LABELS` now lives in `src/lib/booking/custom-fields.ts`.

### Last verified

- `npx tsc --noEmit`: clean.
- `npm run lint`: 0 errors (1 old warning in `settings-modal.tsx`).
- `npx vitest run`: 126/126 pass.
- **Not re-run since the restyle:**
  - `npm run build`;
  - the OpenNext Cloudflare build and size check. The last size was 2616 KiB gzip against the roughly 3 MB free-plan limit, so there is little headroom.

## Open items (from before the demo; none has been requested yet)

- **Not checked in a browser:** the staff page, the single booking page, mobile layouts, and dark mode.
- **Inbox pager:** its page count ignores active filters.
- **Unused demo assets:** `public/ai-chat`, `public/brand` and `public/templates` (about 228 KB) came in with the BoardUI install.
- **Leftover classes:** `copper-deep` ring and outline classes remain in `src/app/admin/experiences/[slug]/controls.tsx` (photo pickers, near L211 and L235).
- **Go-live blockers** (details in memory):
  - the secrets `BETTER_AUTH_SECRET`, `SETUP_TOKEN` and `BETTER_AUTH_URL` are not set, and the live URL is unknown;
  - staff sign-in hashing (scrypt) uses about 100 ms of CPU, but the Workers Free plan allows 10 ms, so sign-in will probably fail on the free plan. The user has to choose between the $5 Paid plan and a lighter hash.
- **Public site content:** the experience copy still describes Barcelona, and prices are bare numbers shown in ₹ that the client has not set yet. `BookingFlow` still shows the "Concept demonstration / not stored" lines.

## Standing rules (from the user)

- **Commits:** never add a `Co-Authored-By` trailer or any other AI attribution line. This is the user's global CLAUDE.md rule, and it overrides the harness.
- **Git and deploys:** commit only when asked. No push, deploy, or remote/Cloudflare-changing commands without the user's explicit OK.
- **Hands off these untracked items:** `bun.lock`, `failed-tests.md`, `test-results/` and `docs/agents/`.
- **Testing the admin locally:**
  - The real owner's password is unknown.
  - To test, create a temporary owner in **local** D1 only. Hash its password with `hashPassword` from `better-auth/crypto` and sign in through `/api/auth/sign-in/email`.
  - Delete that owner's user, account and session rows afterwards.
- **BoardUI design rules** (also in `AGENTS.md`):
  - semantic tokens only;
  - composite type utilities;
  - `cx()` for class merging;
  - remixicon icons passed as component references;
  - no `dark:` overrides.
- **Next.js:** this is Next.js 16.4. Read `node_modules/next/dist/docs/` before writing Next code.
- **Ponytail mode (full) is on:** make the smallest complete change, and end each reply with what was skipped or not checked.

## Suggested skills

- `superpowers:brainstorming`: use it first on each client change request, to pin down what they want before building.
- `boardui`: use it for any admin UI change. Install real free components and never hand-build lookalikes.
- `superpowers:writing-plans` and then `superpowers:executing-plans`: use them for multi-step change sets.
- `ponytail:ponytail`: active by default. Use `ponytail:ponytail-review` before committing.
- `superpowers:systematic-debugging`: use it for any bug the client reports.
- `superpowers:finishing-a-development-branch`: use it when the user wants `admin-boardui` committed and merged.
- `cloudflare:wrangler` and `cloudflare:workers-best-practices`: use them only when the user approves deploy work.
- `chrome-devtools-mcp:chrome-devtools`: use it for visual checks of admin pages, with a temporary local owner as described above.

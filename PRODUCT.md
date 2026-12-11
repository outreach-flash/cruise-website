# Product

## Platform
web

## Users
Staff of a private cruise/charter business (The Waterline). Owner: laptop, reviews and answers booking requests, edits prices and availability, manages staff. Editor: occasional, edits wording and photos only, never sees guest contact data.

## Product Purpose
Back-office for four experiences (yacht charter, sunset cruise, dinner cruise, casino night): see booking requests arriving, work them through new/contacted/confirmed/cancelled, edit experiences, manage staff. Bookings are quote requests; no payments or revenue yet.

## Positioning
Calm, trustworthy SaaS-style admin that still reads as The Waterline: same paper/ink/copper palette and fonts as the public site, in a dense functional layout.

## Operating Context
Operate mode. Desktop-first (laptop), usable on a phone for quick glances. Next.js 16 on Cloudflare Workers, D1, Better Auth, CASL (owner vs editor). Charts and date pickers via MUI X.

## Design Principles
- Scanability and task speed over expression.
- What needs action (new requests) is first on the dashboard.
- Role-aware: editors never see booking details.

## Accessibility & Inclusion
Keyboard operable, visible focus, WCAG AA contrast, charts with text equivalents.

# Preordrz

A multi-tenant future-dated **preorder booking** PWA for restaurants, cafés, bakeries and
other FMCG-style businesses. Preordrz is **not** a payment gateway, POS, or real-time food
ordering system — customers book a future pickup/delivery slot, and the merchant collects
payment (cash or card) in person.

## Stack

- **Next.js 14** (App Router, TypeScript) — customer PWA, merchant portal, admin portal all in one app
- **Prisma + PostgreSQL** — relational schema, see `prisma/schema.prisma`
- **NextAuth.js** — Google / Facebook / Apple OAuth + email/phone OTP + guest checkout
- **Tailwind CSS** — mobile-first UI
- **web-push** + **nodemailer** — push and email notifications
- Hand-rolled service worker + manifest — installable PWA, no framework lock-in

## Getting started

```bash
cp .env.example .env
# fill in DATABASE_URL at minimum; OAuth/SMTP/VAPID are optional for local dev
# (OTP codes and emails are logged to the console when SMTP isn't configured)

npm install
npm run prisma:migrate   # creates the schema + runs prisma/seed.ts
npm run dev
```

Open `http://localhost:3000`. The seed script creates:

- An admin (`admin@preordrz.com`)
- A demo merchant **Sweet Crumb Bakery** at `/store/sweet-crumb-bakery`, with a merchant
  owner (`owner@sweetcrumb.example`), pickup + delivery enabled, a 24h store-wide rolling
  lead time, a product with a 72h override, a product locked to one fixed future date
  ("Eid Special Batch Box"), and ~10 days of slots.
- A demo customer (`customer@example.com`) with one upcoming order.

Sign in as any of these via the OTP flow on `/login` — since no SMTP is configured by
default, the 6-digit code is printed to the server console instead of emailed.

To generate/regenerate the PWA icons: `node scripts/generate-icons.js`.

## Architecture notes

### Multi-tenancy & authorization

Every tenant-scoped table carries a `merchantId`. The enforcement layer lives in
`src/lib/tenant.ts` and `src/lib/currentMerchant.ts`:

- **Merchant-portal API routes never accept a `merchantId` from the client.** They derive
  it from the authenticated session (`getCurrentMerchantId`) and every Prisma query uses
  that verified id. A merchant user literally cannot pass another tenant's id in — there's
  nowhere to put it.
- **Admin routes** call `requireAdmin()` and operate across tenants deliberately.
- **Public/customer routes** (storefront, order placement) look up the merchant by public
  `slug` and never touch another tenant's private data.
- **Order access** (`src/lib/orderAccess.ts`) is granted to: the holder of the order's
  `guestToken`, the logged-in customer who placed it, or staff/admin of the owning
  merchant — checked with a constant-time token comparison.

### Lead time rules (`src/lib/leadtime.ts`)

- `PLATFORM_MIN_LEAD_HOURS` (default/floor: 24h) is enforced server-side in
  `clampLeadHours()` — a merchant's rolling window is silently clamped up to the floor on
  every write, so the UI can't be bypassed by calling the API directly either.
- A `LeadTimeRule` scoped to `productId = null` is a merchant's store-wide default; a rule
  scoped to a specific product overrides it. `getEffectiveLeadTimeRule()` resolves which
  one applies per line item.
- `isSlotOrderable()` is the single source of truth used both when listing availability
  (`src/lib/availability.ts`) and when validating an order at creation time — so a stale
  client can never book a slot that's since become invalid.

### Slot capacity (`src/lib/slots.ts`)

Capacity is re-checked inside the same DB transaction that creates the order
(`assertSlotCapacityTx`), so two near-simultaneous bookings can't both squeeze past a
slot's `maxOrders`. Cancelled orders free their slot back up automatically (they're
excluded from the "capacity consuming" status set).

### Cancellation

Customer self-service only, no merchant approval step:
`POST /api/orders/[id]/cancel` allows the request only if it carries the order's
`guestToken` or comes from the logged-in customer who placed it. It's blocked once the
order has moved past `CONFIRMED` (i.e. already `PICKED_UP`/`DELIVERED`). Merchants get a
notification but cannot cancel or approve/deny cancellation via the merchant API — their
order-update endpoint (`PATCH /api/merchant/orders/[id]`) explicitly excludes `CANCELLED`
as a settable value.

### Notifications (`src/lib/notifications.ts`)

Every notification is persisted to the `Notification` table and dispatched over email
(`src/lib/email.ts`, no-op console log if `SMTP_HOST` isn't set) and/or web push
(`src/lib/push.ts`, no-op console log if VAPID keys aren't set). `POST /api/cron/reminders`
is meant to be hit by an external scheduler (e.g. Vercel Cron) to send upcoming-order and
unpaid-order reminders — protect it with `CRON_SECRET`.

### Rate limiting

`src/lib/rateLimit.ts` is an in-memory fixed-window limiter applied to order placement,
cancellation, and OTP request/verify. It's per-instance — swap in Redis (e.g. Upstash)
before running more than one app instance.

### PWA

`public/manifest.webmanifest` + `public/sw.js` (registered from `src/app/providers.tsx`).
The service worker network-first's page navigations with an offline fallback
(`public/offline.html`), cache-first's static assets, and handles `push`/`notificationclick`
for web push. Icons are in `public/icons/` (regenerate with `scripts/generate-icons.js`).

## Test checklist mapping

| # | Scenario | Where |
|---|---|---|
| 1 | OAuth/OTP login | `/login`, `src/lib/auth.ts`, `/api/auth/otp/*` |
| 2 | Guest order placement | `/store/[slug]/checkout` → `POST /api/orders` (no session required) |
| 3 | Merchant onboarding | `/merchant/onboarding` → `POST /api/merchant/onboard` |
| 4 | Product CRUD + per-product lead-time override | `/merchant/products`, `/api/merchant/products/[id]/leadtime` |
| 5 | Store-wide lead time (rolling + fixed) | `/merchant/settings`, `src/lib/leadtime.ts` |
| 6 | 24h floor enforced server-side | `clampLeadHours()` in `src/lib/leadtime.ts`, applied in both leadtime API routes |
| 7 | Pickup-only/delivery-only/both storefronts | `MerchantSettings.pickupEnabled/deliveryEnabled`, enforced in `POST /api/orders` |
| 8 | Delivery address capture | `CheckoutClient.tsx`, required server-side when `fulfilmentType=DELIVERY` |
| 9 | Slot capacity → SOLD OUT | `src/lib/slots.ts`, `assertSlotCapacityTx` in the order-create transaction |
| 10 | Cart persistence | `src/lib/useCart.ts` (localStorage, per-merchant) |
| 11-12 | Full order placement, no payment step | `CheckoutClient.tsx` + `POST /api/orders` |
| 13 | Self-service cancellation | `POST /api/orders/[id]/cancel`, blocked once not `CONFIRMED` |
| 14 | Guest cancellation via token | Same route, `guestToken` query/body param, `/orders/track` |
| 15 | Merchant marks Paid/Picked-up/Delivered | `/merchant/orders`, `PATCH /api/merchant/orders/[id]` |
| 16 | Merchant notified on cancellation | `notifyOrderCancelled()` in `src/lib/notifications.ts` |
| 17 | Admin portal | `/admin/*` |
| 18 | Tenant isolation | `src/lib/tenant.ts`, `src/lib/currentMerchant.ts` (see architecture notes above) |
| 19-20 | PWA installable, mobile responsive | `public/manifest.webmanifest`, Tailwind mobile-first classes throughout |
| 21 | Email + push notifications | `src/lib/email.ts`, `src/lib/push.ts`, `/api/cron/reminders` |
| 22 | Edge cases (sold-out, unavailable dates, lead-time boundary, post-fulfilment cancel) | `src/lib/availability.ts`, `src/lib/leadtime.ts`, cancel route's status guard |

## What's intentionally out of scope (per the product spec)

No in-app payment/checkout, POS, kitchen display, inventory management, delivery
fleet/driver tracking, automatic refunds, loyalty/CRM/accounting, table reservations,
real-time ordering, AI chatbot, or billing/subscription UI. `Merchant.planId` and
`MerchantSettings.billingPlanId` are reserved (nullable, unused) so a future billing layer
doesn't require a schema rewrite.

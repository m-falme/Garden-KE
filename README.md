# Bustani

Bustani is a marketplace for booking private gardens, lawns, and backyards for gatherings in Nairobi. Guests browse spaces, put an event together, and send a request. The team follows up from an admin control room.

## Stack

- Next.js 16 (App Router, Cache Components) and React 19
- Supabase (Postgres, Auth, Row Level Security)
- Tailwind CSS 4

## Local setup

Node.js 20.9 or later. Continuous integration runs on Node.js 26.

1. Install dependencies:

   ```bash
   npm ci
   ```

2. Copy the environment template and fill in your Supabase project:

   ```bash
   cp .env.example .env.local
   ```

   `NEXT_PUBLIC_SITE_URL` is the public origin of the site, with no path (`https://bustani.example.com`). Canonical links, Open Graph images, `/robots.txt`, and `/sitemap.xml` use it. If it is missing, the build uses `https://example.invalid` so CI does not claim a real domain. Set the real origin before launch. `/robots.txt` allows crawling only when `VERCEL_ENV` is `production`. Any other value, including a local build, disallows the whole site.

   `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` come from the project's API settings. `SUPABASE_SECRET_KEY` stays on the server. It also signs the cookie that opens a booking status page and the keys stored by the rate limiter. `ADMIN_EMAILS` is a comma-separated list of accounts allowed into the control room. Leave it empty and `/admin` fails with a clear error instead of a login that can never succeed. Leave `ALLOW_SAMPLE_BOOKINGS` unset. Set it to `true` only when you want to book the sample catalogue on this machine.

   `PAYMENT_PROVIDER` stays `simulated` until you want a real M-Pesa prompt. `mpesa_daraja` uses the variables below. `DARAJA_ENV` defaults to `sandbox`, which is Safaricom's test API and does not move real money. The sandbox shortcode published by Safaricom is `174379` (test-only; do not use it in production). The sandbox passkey is the test passkey Safaricom publishes in the Daraja Lipa Na M-Pesa Online docs; paste that into `DARAJA_PASSKEY` and do not put it in source. `DARAJA_CALLBACK_BASE_URL` is the public https origin. The callback Safaricom calls is:

   `https://<that-origin>/api/payments/daraja/callback/<DARAJA_CALLBACK_SECRET>`

   The secret is a long random URL-safe token in the path because Safaricom does not sign callbacks. `CRON_SECRET` protects `GET /api/payments/daraja/reconcile`. Receipts and failure reasons stay on `payments.raw_response`. `20261210230000_daraja_query_throttle.sql` adds `payments.daraja_queried_at` and `claim_daraja_query`, so the booking page cannot ask Daraja more than once every 25 seconds about the same payment.

   The legal pages also read four business details: `LEGAL_ENTITY_NAME`, `LEGAL_CONTACT_EMAIL`, `LEGAL_PHYSICAL_ADDRESS`, and `LEGAL_DATA_PROTECTION_CONTACT`. Leave them blank locally and `/terms`, `/privacy`, and `/refunds` show a visible placeholder. Set them before a production launch. A production server refuses to boot, and refuses to render those pages, while any of them is empty.

3. Apply the SQL files in `supabase/migrations` to that database, in filename order. `20261210183000_booking_status_expired.sql` must finish before `20261210183100_booking_integrity_and_ledger.sql`, because Postgres cannot use a new enum value in the same transaction that adds it. After those, apply `20261210200000_listing_photos.sql`, then `20261210230000_daraja_query_throttle.sql`. The photo migration adds cover, gallery, and vendor image columns, then fills them only for seeded rows that are still simulated and still have no photo. The throttle migration adds `daraja_queried_at` and `claim_daraja_query`. `20261210233000_sample_catalogue.sql` adds more sample venues and vendors. It is safe to run again. With the Supabase CLI linked to the project, `supabase db push` does this. The files expect the standard Supabase roles (`anon`, `authenticated`, and `service_role`). Until the security migration is applied, creating a booking, looking one up, and signing in to admin ask the visitor to try again shortly, and date checks stay unknown. Until the ledger migration is applied, new requests, quotes, and deposits fail when they call the new database functions. Until the throttle migration is applied, a pending M-Pesa prompt is not re-checked from the booking page or the daily cron. Photo URLs can be paths under `/images` or public Supabase Storage URLs. Uploading into Storage is not built yet.

4. Load the sample venues and vendors:

   ```bash
   npm run db:seed
   ```

5. In the Supabase dashboard, create an email and password user whose address is listed in `ADMIN_EMAILS`.

6. Start the app:

   ```bash
   npm run dev
   ```

   The site is at [http://localhost:3000](http://localhost:3000). Sign in to the control room at [http://localhost:3000/admin/login](http://localhost:3000/admin/login). A guest opens a booking with the `GRD-###` reference and the phone they booked with. That lookup sets a cookie for seven days. The status link does not open without it.

## Scripts

- `npm run dev` starts the development server.
- `npm run build` creates a production build. With a real Supabase URL this prerenders active venue pages. With a placeholder `.invalid` host it skips the database and venue pages render on demand.
- `npm start` serves a production build.
- `npm run lint` runs ESLint.
- `npm run typecheck` runs TypeScript (`tsc --noEmit`).
- `npm test` runs the unit tests.
- `npm run db:seed` upserts the sample venues and vendors.
- `npm run db:types` regenerates `src/types/database.ts` from the Supabase project.
- `npm run check:db` runs the database smoke scripts in `scripts/`.
- `npm run daraja:check` asks the Daraja sandbox for an OAuth token and prints `OK` or `FAIL` with the HTTP status. It does not print keys, secrets, or tokens. It is not part of CI.
- `npm run daraja:smoke` sends one sandbox STK Push. It is not part of CI. It refuses to run unless `DARAJA_ENV=sandbox`.

## Continuous integration

GitHub Actions typechecks, lints, and tests the app, audits production dependencies, and runs `next build`. The build uses placeholder public Supabase settings and does not need a live database. A separate job applies `supabase/migrations` to a throwaway Postgres.

## Deploying to Vercel

Hobby plan. The cron in `vercel.json` is `0 3 * * *` (03:00 UTC, once a day) on `GET /api/payments/daraja/reconcile`. A schedule that runs more often is rejected on Hobby. Vercel calls that route with `Authorization: Bearer <CRON_SECRET>`.

Set every variable below on the Vercel project for Production. Do not put secret values in the repo. A production server exits on boot if a required one is missing or invalid. The log names the variable and does not print the value.

| Variable | Required | Where it comes from |
| --- | --- | --- |
| `NEXT_PUBLIC_SITE_URL` | Yes | The public https origin of this deployment, with no path. Use the production domain (`https://bustani.example.com`). A missing value, a path, or a `.invalid` host fails boot. Canonical URLs, Open Graph, `/robots.txt`, and `/sitemap.xml` use it. |
| `NEXT_PUBLIC_SUPABASE_URL` | Yes | Supabase Dashboard → Project Settings → API → Project URL. `https` only, no path. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Yes | Same API page. The publishable key (`sb_publishable_...`) or the legacy `anon` key. Never the secret or `service_role` key. |
| `SUPABASE_SECRET_KEY` | Yes | Same API page. The secret key (`sb_secret_...`) or the legacy `service_role` key. Server only. |
| `ADMIN_EMAILS` | Yes | Comma-separated emails of Supabase Auth users who may open `/admin`. Create those users in Supabase Authentication. |
| `NEXT_PUBLIC_SUPPORT_WHATSAPP` | No | Your support number, digits only, country code included, no plus. 10 to 15 digits. Adds a `wa.me` link on the profile page. It does not send messages. |
| `ALLOW_SAMPLE_BOOKINGS` | No | Leave unset. `true` fails boot. It only exists so local demos can book the sample catalogue. |
| `PAYMENT_PROVIDER` | Yes | `simulated` (no M-Pesa) or `mpesa_daraja`. You choose. Unset means `simulated`. |
| `DARAJA_ENV` | With M-Pesa | `sandbox` or `production`, from the Daraja app you are calling. Sandbox does not move real money. |
| `DARAJA_CONSUMER_KEY` | With M-Pesa | Daraja app → consumer key. Server only. |
| `DARAJA_CONSUMER_SECRET` | With M-Pesa | Daraja app → consumer secret. Server only. |
| `DARAJA_SHORTCODE` | With M-Pesa | Paybill or till on that Daraja app. Sandbox test shortcode `174379` is rejected when `DARAJA_ENV=production`. |
| `DARAJA_PASSKEY` | With M-Pesa | Lipa Na M-Pesa Online passkey from the same Daraja app. Server only. |
| `DARAJA_CALLBACK_BASE_URL` | Production, with M-Pesa | Public https origin Safaricom can reach, no path. Usually the same origin as `NEXT_PUBLIC_SITE_URL`. Local `next dev` may leave it unset or use `http://localhost:3000`. |
| `DARAJA_CALLBACK_SECRET` | Production, with M-Pesa | You generate it. 16 to 128 letters, digits, underscores, or hyphens. Not required for the local sandbox path above. |
| `CRON_SECRET` | Yes | You generate it, same shape as `DARAJA_CALLBACK_SECRET`. Vercel sends it on the daily cron. |
| `LEGAL_ENTITY_NAME` | Yes | Registered name shown on `/terms`, `/privacy`, and `/refunds`. |
| `LEGAL_CONTACT_EMAIL` | Yes | Contact email on those pages. Must be an email address. |
| `LEGAL_PHYSICAL_ADDRESS` | Yes | Physical address on those pages. Quote the value if it needs more than one line. |
| `LEGAL_DATA_PROTECTION_CONTACT` | Yes | Who a guest writes to about their personal data. |

Daraja callback URL, registered with Safaricom:

`https://<DARAJA_CALLBACK_BASE_URL host>/api/payments/daraja/callback/<DARAJA_CALLBACK_SECRET>`

Example shape: `https://bustani.example.com/api/payments/daraja/callback/your-url-safe-token`.

`NEXT_PUBLIC_SITE_URL` and all four `LEGAL_*` values are required before the first production boot. Leave `LEGAL_*` blank only on a development machine, where the legal pages show a visible placeholder instead of failing.

Opening a booking, and the poll on that page, re-check that booking's pending STK prompt. The daily cron is the sweep for prompts nobody is watching. Both expire lapsed quote holds and M-Pesa prompts that never started.

## Search

The home page is the directory. `/sitemap.xml` lists that page, `/terms`, `/privacy`, `/refunds`, and active venues and vendors that are not sample listings. Admin, bookings, request receipts, and the offline page are left out. If the database cannot be reached, or the build is using the placeholder Supabase host, the sitemap keeps those static pages and omits listings. A venue share image is generated at `/venues/<slug>/og` with the name, area, and price from. When a venue has no cover photo, that generated image is the one used for Open Graph. The default share image is `/opengraph-image`.

## Sample listings

The seeded venues and vendors are sample listings (`is_simulated`). They stay in the directory so it is not empty, and cards and space pages mark them "Sample listing". A sample space does not show the booking form. Creating a booking or inquiry for a sample venue or vendor is refused on the server unless `ALLOW_SAMPLE_BOOKINGS=true`. That flag is for local demos only. Leave it unset in production. `npm run check:db` turns it on for its own process, because those scripts book the sample seed.

## Payments

With `PAYMENT_PROVIDER=simulated` (the default), deposits do not call M-Pesa. Sending a quote holds the venue date for 24 hours. Recording a deposit in the control room writes a ledger row and a simulated reference prefixed with `SIM-`, then moves the booking to deposit paid. The control room and the guest's booking page label that as a test payment. The guest does not get a pay button.

With `PAYMENT_PROVIDER=mpesa_daraja`, a guest with the booking-access cookie can pay the 30% deposit from the booking page. The app sends a Lipa Na M-Pesa prompt, stores the CheckoutRequestID, and waits for Safaricom's callback. Prompts still pending after about two minutes are checked from that booking page (and from its poll, at most once every 25 seconds per payment) and from the daily cron. The deposit is marked paid only when the result succeeds, the amount matches, the hold is still live, and the date is still free. Otherwise the ledger records a refund owed and the booking is not confirmed. The other 70% is due on the day and is not collected in the app.

To try the sandbox after the app is deployed on public https: set `DARAJA_ENV=sandbox`, the sandbox consumer key and secret, shortcode `174379`, the published sandbox passkey, the callback base URL, the callback secret, and `CRON_SECRET`. Set `PAYMENT_PROVIDER=mpesa_daraja`. Safaricom must be able to reach the callback URL above. Use Safaricom's sandbox test number `254708374149` (test-only). `npm run daraja:smoke` sends one prompt from this machine and does not run in CI.

## Test real M-Pesa (sandbox) locally

This uses Safaricom's sandbox from `npm run dev` on this laptop. No public URL is required for the prompt itself. When the callback is skipped, the STK Push sends the placeholder `https://example.com/api/payments/daraja/callback/local`. `example.com` is a reserved IANA domain that receives nothing. Safaricom accepts that public https URL. A localhost host is rejected with `Bad Request - Invalid CallBackURL`. The booking page settles the payment with STK Query (reconcile-on-view). Set `DARAJA_CALLBACK_BASE_URL` to a public https tunnel (for example ngrok or cloudflared) and set `DARAJA_CALLBACK_SECRET` when you want Safaricom to call this machine.

Put these lines in `.env.local`. The consumer key and secret are the sandbox app's, from the Daraja portal. The passkey is the sandbox passkey Safaricom publishes in the Daraja Lipa Na M-Pesa Online docs. Do not commit either value.

```
PAYMENT_PROVIDER=mpesa_daraja
DARAJA_ENV=sandbox
DARAJA_CONSUMER_KEY=your-sandbox-consumer-key
DARAJA_CONSUMER_SECRET=your-sandbox-consumer-secret
DARAJA_SHORTCODE=174379
DARAJA_PASSKEY=the-sandbox-passkey-from-safaricom-daraja-docs
```

Leave `DARAJA_CALLBACK_BASE_URL` unset, or set `http://localhost:3000`, to send the `example.com` placeholder above. Leave `DARAJA_CALLBACK_SECRET` unset in that case. To receive real callbacks locally, set `DARAJA_CALLBACK_BASE_URL` to an https tunnel (for example ngrok or cloudflared) and set `DARAJA_CALLBACK_SECRET`. Set `ALLOW_SAMPLE_BOOKINGS=true` if you want to book a sample space on this machine.

`npm run daraja:check` prints `OK (HTTP 200)` when the sandbox accepts the key and secret. Then `npm run dev`.

Send a quote in the control room, open the booking as the guest, and pay the deposit with a Safaricom number. The phone shows a Safaricom test prompt. Enter the PIN on the phone. No real money moves. Leave the booking page open. After about two minutes it checks with Safaricom and shows the deposit as paid, or shows that the prompt failed or was cancelled. A production server still refuses to boot without an https callback URL.

M-Pesa B2C refunds are not sent. Marking a refund paid only updates the ledger. Going live means a Daraja production app, a real shortcode and passkey, `DARAJA_ENV=production`, the production callback URL registered with Safaricom, and `PAYMENT_PROVIDER=mpesa_daraja`. Leave the sandbox shortcode and passkey behind.

## Legal pages

`/terms`, `/privacy`, and `/refunds` state the booking rules the app already enforces: the 24-hour quote hold, the 30% deposit rounded up to the nearest KES 100, the balance paid on the event day, the 7-day Nairobi cancellation cutoff, and the ban on same-day and sample-listing bookings. The privacy page names Supabase hosting in `eu-west-1` (European Union, Ireland). That region is a constant in `src/lib/legal.ts`. Change it if the project is not in that region. The last-updated date is `LEGAL_LAST_UPDATED` in the same file.

These pages are templates for the owner to review. They are not legal advice. Have a Kenyan advocate read them before launch.

When `PAYMENT_PROVIDER=mpesa_daraja`, the deposit is paid in the app by Lipa Na M-Pesa Online (an STK push). The booking page shows a pay button, and the line next to it links to the terms and the refund policy. When the provider is `simulated`, that button is hidden, the team arranges the deposit, and the app does not charge the phone. The terms say both.

## What is still simulated

Messages to the guest, the venue, and vendors are not sent on WhatsApp or SMS. They are stored in `dispatch_logs` with the channel `simulated_whatsapp`. `NEXT_PUBLIC_SUPPORT_WHATSAPP` only adds a `wa.me` link on the profile page when it is set. It does not send a message. A cancellation 7 or more days before the event records a refund owed; marking it paid does not send money.

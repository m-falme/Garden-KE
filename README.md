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

   `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` come from the project's API settings. `SUPABASE_SECRET_KEY` stays on the server. It also signs the cookie that opens a booking status page and the keys stored by the rate limiter. `ADMIN_EMAILS` is a comma-separated list of accounts allowed into the control room. Leave it empty and `/admin` fails with a clear error instead of a login that can never succeed. Leave `ALLOW_SAMPLE_BOOKINGS` unset. Set it to `true` only when you want to book the sample catalogue on this machine.

3. Apply the SQL files in `supabase/migrations` to that database, in filename order. The latest files are `20261210183000_booking_status_expired.sql` and `20261210183100_booking_integrity_and_ledger.sql`. Run the expired-status file first and let it finish before the ledger file, because Postgres cannot use a new enum value in the same transaction that adds it. With the Supabase CLI linked to the project, `supabase db push` does this. The files expect the standard Supabase roles (`anon`, `authenticated`, and `service_role`). Until the security migration is applied, creating a booking, looking one up, and signing in to admin ask the visitor to try again shortly, and date checks stay unknown. Until the ledger migration is applied, new requests, quotes, and deposits fail when they call the new database functions.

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

## Continuous integration

GitHub Actions typechecks, lints, and tests the app, audits production dependencies, and runs `next build`. The build uses placeholder public Supabase settings and does not need a live database. A separate job applies `supabase/migrations` to a throwaway Postgres.

## Sample listings

The seeded venues and vendors are sample listings (`is_simulated`). They stay in the directory so it is not empty, and cards and space pages mark them "Sample listing". A sample space does not show the booking form. Creating a booking or inquiry for a sample venue or vendor is refused on the server unless `ALLOW_SAMPLE_BOOKINGS=true`. That flag is for local demos only. Leave it unset in production. `npm run check:db` turns it on for its own process, because those scripts book the sample seed.

## What is still simulated

Deposits do not call M-Pesa. Sending a quote holds the venue date for 24 hours. Recording a deposit writes a ledger row and a simulated reference prefixed with `SIM-`, then moves the booking to deposit paid. The control room and the guest's booking page label that as a test payment. The other 70% is due on the day and is not collected in the app. A cancellation 7 or more days before the event records a refund owed; marking it paid does not send money. Messages to the guest, the venue, and vendors are not sent on WhatsApp or SMS. They are stored in `dispatch_logs` with the channel `simulated_whatsapp`. `NEXT_PUBLIC_SUPPORT_WHATSAPP` only adds a `wa.me` link on the profile page when it is set. It does not send a message. M-Pesa STK Push is not built yet.

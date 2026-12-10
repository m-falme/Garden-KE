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

   `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` come from the project's API settings. `SUPABASE_SECRET_KEY` stays on the server. `ADMIN_EMAILS` is a comma-separated list of accounts allowed into the control room.

3. Apply the SQL files in `supabase/migrations` to that database, in filename order. With the Supabase CLI linked to the project, `supabase db push` does this. The files expect the standard Supabase roles (`anon`, `authenticated`, and `service_role`).

4. Load the sample venues and vendors:

   ```bash
   npm run db:seed
   ```

5. In the Supabase dashboard, create an email and password user whose address is listed in `ADMIN_EMAILS`.

6. Start the app:

   ```bash
   npm run dev
   ```

   The site is at [http://localhost:3000](http://localhost:3000). Sign in to the control room at [http://localhost:3000/admin/login](http://localhost:3000/admin/login).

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

## What is still simulated

Deposits do not call M-Pesa. The payment provider records a simulated reference prefixed with `SIM-`, and the booking flow treats that as paid. Messages to the guest, the venue, and vendors are not sent on WhatsApp or SMS. They are stored in `dispatch_logs` with the channel `simulated_whatsapp`. `NEXT_PUBLIC_SUPPORT_WHATSAPP` only adds a `wa.me` link on the profile page when it is set.

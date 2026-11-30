# AutoCare EG — milestone 1 foundation

## Setup
1. Create a Supabase project. In SQL editor run `supabase/migrations/0001_core.sql`, then `supabase/seed.sql` (brand names + part categories only; no fake businesses/prices).
2. `cp .env.example .env`, fill `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`.
3. `npm install && npm run dev`
4. Make yourself admin: sign up, then run `update profiles set role='admin' where id='<your auth uid>';`
   Roles are never self-assignable (RLS blocks role changes); admins promote dealers/suppliers/workshops.

## Push notifications (FCM) — needs YOUR credentials
Firebase project → Web app config into `VITE_FIREBASE_*`; service account JSON → `supabase secrets set FCM_SERVICE_ACCOUNT_JSON=...`.
Deploy `send-push`, add a Database Webhook on `notifications` INSERT → the function. Client side still to build: `firebase-messaging-sw.js` + saving tokens to `device_tokens`. Maintenance due-checks: pg_cron inserting into `notifications`.

## Deploy
Frontend: Vercel/Netlify/Cloudflare Pages (`npm run build`, output `dist`, set the env vars, SPA fallback to index.html). Backend: Supabase.

## Status
Working: auth, RTL/i18n (ar default), role guard, cars CRUD against the DB, full schema + RLS.
Schema-ready, UI not built yet: maintenance reminders, parts catalog/search/compare (`part_offers` view; compatibility shows only rows in `part_compatibility`), directories, bookings, notifications center, admin & business dashboards, landing page.
Not tested: nothing was run here (no network/npm in my sandbox) — run `npm install && npm run build` first and send me any errors.

## GitHub Pages
1. Push to a GitHub repo (branch `main`).
2. Repo Settings → Pages → Source: **GitHub Actions**.
3. Settings → Secrets and variables → Actions → add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` (anon key only; never service_role or Firebase service account).
4. In Supabase → Authentication → URL Configuration, add your Pages URL (`https://<user>.github.io/<repo>/`) to Site URL / Redirect URLs.
5. Each push to `main` builds and deploys. `404.html` is generated for SPA routing; `base` is set from the repo name automatically.
Custom domain: set the domain in Pages settings and change `VITE_BASE` in the workflow to `/`.

## Added in milestone 1.5
Landing, maintenance reminders (date/mileage/both + odometer update), parts search & comparison (verified compatibility only), dealer/workshop directory + booking + my bookings, notifications center + preferences, admin (verification, brands/models, users with role + pagination).
Note: admins promoting a user to dealer/workshop/supplier does not yet give them a portal; create their records in SQL until the business portals are built.

# Shrabon Motion

**Premium Pure Crystal Glassmorphism Car Rental Management Platform & Installable PWA**  
Built for **Bangladesh** (BDT ৳ • Bilingual **English & বাংলা**).

---

## Key Architecture & Features

1. **Pure Crystal Glassmorphism Design System (`styles/pure-glass.css`)**
   - Zero frosted/blurred glass (`backdrop-filter: none !important` across cards, navigation, dialogs, drawers, inputs, and modals).
   - High-clarity transparent crystal surfaces with specular light gradients, inner top-edge highlights, ambient depth, and **Dark / Light / System** theme modes.
   - Typography powered by `Inter` (English) and `Noto Sans Bengali` (Bangla Unicode).

2. **Guest-Only Customer Website (`app/(public)/`)**
   - Browse curated fleet (`/`, `/cars`, `/cars/[slug]`), filter by date range, category, price, and live availability.
   - Displays **"No Cars Available for Your Selected Dates"** when every vehicle is reserved or blocked.
   - Multi-step guest booking (`/booking/[carId]`) with zero customer registration/login, live server-side availability & pricing validation, animated confirmation (`/booking/success`), and private unguessable tracking portal (`/booking/track/[token]`) with PDF Invoice & Rental Agreement downloads.

3. **PostgreSQL Availability & Anti-Overlap Engine (`supabase/migrations/`)**
   - Normalized 26+ table PostgreSQL schema with RLS policies (`003_rls_policies.sql`).
   - `btree_gist` exclusion constraint (`EXCLUDE USING gist`) + vehicle-level `SELECT ... FOR UPDATE` row locking inside PL/pgSQL RPCs (`002_availability_engine_rpc.sql`, `004_admin_atomic_rpcs.sql`).
   - Strict `[pickup_datetime, return_datetime)` interval math with configurable turnaround buffer and auto-expiring temporary holds.
   - Independent vehicle blocks (`unavailable_until`, `indefinite`, `maintenance`) and global fleet blocks that never silently overwrite confirmed bookings.

4. **Admin Operations Console (`app/admin/`)**
   - Real authentication via Supabase Auth or scrypt-hashed PostgreSQL staff sessions with RBAC permissions.
   - Executive KPI dashboard, Recharts revenue/expense charts, fleet CRUD & image uploads, Availability Calendar (Day/Week/Month/Agenda), Bookings lifecycle management, Guest Customer CRM, Cash/bKash/Nagad/Bank Payment Ledger with segregated Security Deposits, Expenses, Maintenance, Excel (`.xlsx`) & PDF exports, Bilingual CMS, and Audit Trail.

5. **Installable PWA & Real Admin Phone Push Notifications (`public/sw.js`, `app/manifest.ts`)**
   - Android Chrome install prompt + dedicated iPhone Safari **Add to Home Screen** walkthrough (`viewport-fit=cover`, safe-area insets).
   - Server-triggered Web Push (VAPID via `web-push`) + optional Firebase FCM HTTP v1, OneSignal, Resend Email, and WhatsApp Cloud API with honest delivery logs.
   - Never caches sensitive `/admin`, `/api`, or `/booking/track` responses offline.

---

## Setup & Deployment Guide

### 1. Environment Variables
Copy `.env.example` to `.env.local` (or configure in Vercel):

```bash
cp .env.example .env.local
```

Required for production:
- `DATABASE_URL`: PostgreSQL / Supabase connection string.
- `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`, `SUPABASE_SERVICE_ROLE_KEY`: Supabase project keys.
- `AUTH_SESSION_SECRET`, `TRACKING_TOKEN_PEPPER`: 32+ byte random secrets.
- `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`: Generate via `npm run vapid:generate` for real Android & iOS PWA push notifications.
- `ADMIN_BOOTSTRAP_EMAIL`, `ADMIN_BOOTSTRAP_PASSWORD`: Used by `npm run db:seed` to create your initial Super Admin account.

### 2. Local Development Database (Optional PGlite)
For local development without an external database, set in `.env.local` (never allowed in production):
```env
DATABASE_URL=pglite://.shrabon-dev/pg
```

### 3. Database Migration & Initial Seed
```bash
npm install
npm run db:migrate
npm run db:seed
```

### 4. Development, Testing & Production Build
```bash
npm run dev          # Start Next.js dev server
npm run typecheck    # TypeScript check
npm test             # Run Vitest PostgreSQL concurrency & pricing integration suite
npm run build        # Production build
npm start            # Start production server
```

### Deploying the staff security update

Set a dedicated random `AUTH_SESSION_SECRET` of at least 32 bytes in the server secret store.
Changing this key expires existing signed staff sessions. Remote PostgreSQL connections require
a trusted TLS certificate. For a private CA, configure the Node trust store before starting the server.

Apply `supabase/migrations/006_staff_login_limits.sql` and
`supabase/migrations/007_server_only_operations.sql` using the migration owner before deploying
the new PostgreSQL backend. The application connects as the trusted backend database role. If a
separate least-privilege backend role is used, grant it the required operational function execution
and table permissions explicitly. Browser roles must use the staff API for privileged operations.
For Cloudflare D1 apply `d1/migrations/002_staff_login_limits.sql` through the D1 migration workflow.
On a database initialized with SQL imports, apply that incremental SQL file directly.

# Sanskrit Football Tournament Management System

Production-ready school team registration, knockout fixture generation, live match scorekeeping, and tournament results platform built with **Next.js 16 (App Router)**, **TypeScript**, **Tailwind CSS v4**, **shadcn/ui**, **Framer Motion**, **Zod**, and **Supabase PostgreSQL**.

## Features

- **Malayalam-first School Registration Portal**: Splash screen → Server-gated access password → Malayalam tournament rules (`ടൂർണമെന്റ് രജിസ്ട്രേഷൻ നിബന്ധനകൾ`) → UP/HS category selection → Searchable school dropdown (23 UP & 10 HS schools) → Starting 9 + 0–6 substitutes with live `X / 15` counter & duplicate validation → Review & atomic submission → Printable confirmation receipt.
- **Role-Protected Admin Console (`/admin`)**: Supabase Auth + `admin_users` roles (`super_admin`, `admin`, `scorekeeper`), live KPI dashboard & Recharts analytics, category-separated registration management, CSV export (formula-injection hardened), printable school dossiers, audit logs, and tournament/school settings.
- **Automatic Knockout Bracket Generator (`/admin/fixtures`)**: Power-of-2 sizing, balanced BYE seeding (no double-BYEs), automatic BYE advancement, interactive Round 1 team-swap preview before saving, Third-Place Playoff wiring (`>= 4` teams), and locked bracket integrity after play begins.
- **Live Scorekeeping (`/admin/matches`)**: Start/pause/resume controls, player-attributed goals strictly restricted to each team's registered squad, edit/delete goals with transactional score recalculation, audited manual override, and mandatory penalty-shootout tiebreaker for draws.
- **Automatic Results & Public Podium (`/results`)**: Derives Champion, Runner-Up, and Second Runner-Up directly from completed knockout matches; ranks Top Scorer from actual goals with manual tie resolution; blocks publishing incomplete results; exposes strictly non-PII standings publicly.

## Setup Instructions

### 1. Install Dependencies

```bash
npm install
```

### 2. Configure Environment Variables

Copy `.env.example` to `.env.local` and fill in your credentials (never commit `.env.local`):

```bash
cp .env.example .env.local
```

Required variables:

- `NEXT_PUBLIC_SUPABASE_URL` — `https://ytnnxquavlqhzqddwpzo.supabase.co`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY` — Supabase publishable/anon key
- `SUPABASE_SECRET_KEY` — Supabase secret/service-role key (server-only)
- `REGISTRATION_ACCESS_PASSWORD` — Shared access password given to schools
- `SESSION_SECRET` — Random 32+ byte secret (`node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`)
- Optional bootstrap vars for first `super_admin`: `BOOTSTRAP_ADMIN_EMAIL`, `BOOTSTRAP_ADMIN_PASSWORD`, `BOOTSTRAP_ADMIN_NAME`

### 3. Apply Supabase SQL Migrations

Run the following files **in order** inside your Supabase SQL Editor (or via Supabase CLI):

1. [`supabase/migrations/0001_initial_schema.sql`](supabase/migrations/0001_initial_schema.sql) — Schema, enums, constraints, indexes, triggers
2. [`supabase/migrations/0002_rls_and_functions.sql`](supabase/migrations/0002_rls_and_functions.sql) — RLS policies & atomic PostgreSQL RPCs
3. [`supabase/migrations/0003_seed_schools.sql`](supabase/migrations/0003_seed_schools.sql) — Default settings & exact UP (23) / HS (10) school lists

### 4. Bootstrap First Super Admin

```bash
npm run seed:admin
```

### 5. Development & Verification

```bash
npm run dev          # Start local dev server
npm test             # Run Vitest unit & security checks
npm run typecheck    # TypeScript strict check
npm run lint         # ESLint check
npm run build        # Production build
```

## Security Architecture

- Row Level Security (RLS) enabled on all 10 tables; anonymous clients cannot read `registrations`, `players`, `admin_users`, `audit_logs`, or `rate_limits`.
- Public registration writes run strictly through server-side Zod validation + HMAC-signed HttpOnly session cookies + `submit_registration` PostgreSQL transaction.
- Distributed rate limiting via `check_rate_limit` RPC works reliably across Vercel serverless instances.
- Same-origin CSRF verification on all mutating API routes plus strict CSP and security headers in `next.config.ts`.

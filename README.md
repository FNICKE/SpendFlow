# SpendFlow — Full-Stack Expense Tracker

Built with **Next.js 16 (App Router, TypeScript, Tailwind CSS v4)** and **Supabase (PostgreSQL 17, Auth, Storage, RLS)**.

For complete architecture diagrams, workflows, database schema, API routes, and security rules, see [`ARCHITECTURE.md`](./ARCHITECTURE.md).

## Features

- **Real-Email Authentication**: Email/password signup & login with show/hide password toggle, disposable/dummy domain blocklist, server-side DNS MX check, and Supabase email confirmation (`@supabase/ssr`).
- **OAuth Ready**: Google and GitHub OAuth buttons on both `/login` and `/signup` with a pre-flight check so disabled providers show a friendly toast instead of a raw error page.
- **Authenticator App (TOTP 2FA)**: Enroll Google Authenticator, Authy, Microsoft Authenticator, or 1Password via QR code or manual secret key in **Settings**, with strict `aal2` enforcement on `/mfa-verify` and protected routes.
- **Password Recovery**: Complete **Forgot Password** (`/forgot-password`), **Reset Password** (`/reset-password`), and logged-in **Change password** flow in **Settings**.
- **Auto-Seeded Onboarding**: New users automatically receive a `profiles` row (`role: 'user'`), starter accounts (`Main Bank`, `Cash Wallet`), and 12 starter income/expense categories via PostgreSQL trigger.
- **Role-Based Access Control (Super Admin)**: Strict per-user data isolation via Row Level Security (RLS) across all tables and storage. Users promoted to `super_admin` unlock `/admin` and `GET /api/admin/overview` for read-all visibility across every user's data.
- **Dashboard Analytics**: Monthly KPIs (Income, Expenses, Net Balance, Savings Rate), 6-month Cashflow bar chart, Category Donut chart, Budget progress, and Recent Transactions.
- **Transactions Ledger**: Add/edit/delete transactions with Server Actions + Zod validation, URL-driven search/filter/pagination, private receipt uploads (JPG/PNG/WebP/PDF), **CSV import** (bulk up to 500 rows with auto category linking), and CSV export.
- **Recurring & Subscriptions** (`/recurring`): Schedule daily/weekly/monthly/yearly rent, salary, EMIs, SIPs, or subscriptions, pause/resume rules, and **Post due** entries in one click.
- **Monthly Budgets**: Per-category spending limits with 80% warning, 100% exceeded alerts, and one-click **Copy last month**.
- **Accounts & Transfers** (`/accounts`): Live balances across banks, wallets, cash, and credit cards, plus internal account-to-account transfers that don't distort income/expense charts.
- **Reports & Insights** (`/reports`): 12-month Net Savings trend, Income vs. Expense comparison, Top Expense Categories, and **Print / Save PDF**.
- **Categories**: Custom income/expense categories with color swatches and Lucide icons.
- **Settings**: Update display name, default currency (`INR`, `USD`, `EUR`, `GBP`, `JPY`, `CAD`, `AUD`), budget cycle day, password, 2FA, and download full CSV backup.

## Quick Setup

### 1. Install dependencies
```bash
npm install
```

### 2. Configure Supabase
1. Create a new project at [supabase.com](https://supabase.com).
2. In **SQL Editor**, run both migrations in order:
   - [`supabase/migrations/0001_init.sql`](./supabase/migrations/0001_init.sql) — tables, indexes, triggers, starter seeding, base RLS, private `receipts` bucket.
   - [`supabase/migrations/0002_super_admin_and_rls_hardening.sql`](./supabase/migrations/0002_super_admin_and_rls_hardening.sql) — `role` & `email` columns, `is_super_admin()`, anti-privilege-escalation trigger, cross-user FK ownership RLS checks, and `super_admin` read-all policies.
3. In **Authentication → URL Configuration**, set **Site URL** to `http://localhost:3000` and add `http://localhost:3000/api/auth/callback` under **Redirect URLs** (plus your production URL when deploying).
4. *(Optional)* Enable **Google** and/or **GitHub** under **Authentication → Providers** using your Supabase callback URL (`https://<your-project-ref>.supabase.co/auth/v1/callback`).
5. *(Recommended for production)* Configure custom SMTP (Resend, Brevo, SendGrid) under **Authentication → SMTP Settings** to lift Supabase's free ~2–3 emails/hour limit.

### 3. Add environment variables
Create `.env.local` in the project root (gitignored — never commit it) with values from **Project Settings → API**:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-publishable-key
```

### 4. Run locally
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

### 5. Promote a Super Admin (Optional)
After signing up with your real email address, promote it in **Supabase SQL Editor**:

```sql
update public.profiles
set role = 'super_admin'
where email = 'your-real-email@gmail.com';
```

Refresh the app to see the **Super Admin** tab in the sidebar.

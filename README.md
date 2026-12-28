# SpendFlow — Full-Stack Expense Tracker

Built with **Next.js (App Router + TypeScript + Tailwind CSS)** and **Supabase (PostgreSQL + Auth + Storage + RLS)**.

## Features

- **Authentication**: Email/password sign up & sign in (plus ready-to-enable Google OAuth callback) powered by `@supabase/ssr`.
- **Auto-seeded onboarding**: New users automatically get a `profiles` row, starter accounts (`Main Bank`, `Cash Wallet`), and default income/expense categories via PostgreSQL trigger.
- **Dashboard Analytics**: Monthly KPIs (Income, Expenses, Net Balance, Savings Rate), 6-month Cashflow bar chart, Category Donut chart, Budget progress, and Recent Transactions.
- **Transactions Ledger**: Add/edit/delete transactions with Server Actions + Zod validation, URL-driven search/filter/pagination, private receipt uploads (JPG/PNG/WebP/PDF), and CSV export.
- **Monthly Budgets**: Per-category spending limits with 80% warning and 100% exceeded alerts.
- **Accounts & Wallets**: Live balances calculated from opening balances plus transactions.
- **Categories**: Custom income/expense categories with color swatches and Lucide icons.
- **Settings**: Update display name, default currency (`INR`, `USD`, `EUR`, `GBP`, `JPY`, `CAD`, `AUD`), budget cycle day, and download full CSV backup.

## Quick Setup

### 1. Install dependencies
```bash
npm install
```

### 2. Configure Supabase
1. Create a new project at [supabase.com](https://supabase.com).
2. Open **SQL Editor** in your Supabase Dashboard and run [`supabase/migrations/0001_init.sql`](./supabase/migrations/0001_init.sql).
   - Creates `profiles`, `accounts`, `categories`, `transactions`, `budgets` tables with indexes and `updated_at` triggers.
   - Adds the `handle_new_user()` trigger to seed starter accounts and categories on signup.
   - Enables **Row Level Security (RLS)** on every table.
   - Creates a private `receipts` storage bucket with per-user RLS policies.
3. *(Optional)* To enable Google OAuth, enable the Google provider in **Authentication → Providers** and add `http://localhost:3000/api/auth/callback` to Redirect URLs.

### 3. Add environment variables
Copy `.env.example` to `.env.local` and fill in your credentials from **Project Settings → API**:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-anon-or-publishable-key
```

### 4. Run locally
```bash
npm run dev
```
Open [http://localhost:3000](http://localhost:3000).

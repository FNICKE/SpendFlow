# SpendFlow — Full-Stack Expense Tracker

Built with **Next.js 16 (App Router, TypeScript, Tailwind CSS v4)** and **Supabase (PostgreSQL 17, Auth, Storage, RLS)**.

## Features

- **Real-Email Authentication**: Email/password signup & login with show/hide password toggle, disposable/dummy domain blocklist, server-side DNS MX check, and Supabase email confirmation (`@supabase/ssr`).
- **OAuth Ready**: Google and GitHub OAuth buttons on both `/login` and `/signup` with a pre-flight check so disabled providers show a friendly toast instead of a raw error page.
- **Authenticator App (TOTP 2FA)**: Enroll Google Authenticator, Authy, Microsoft Authenticator, or 1Password via QR code or manual secret key in **Settings**, with strict `aal2` enforcement on `/mfa-verify`, API routes, database RLS, and protected pages.
- **Password Recovery**: Complete **Forgot Password** (`/forgot-password`), **Reset Password** (`/reset-password`), and logged-in **Change password** flow in **Settings**.
- **Auto-Seeded Onboarding**: New users automatically receive a profile row, starter accounts (`Main Bank`, `Cash Wallet`), and 12 starter income/expense categories via PostgreSQL trigger.
- **Strict Per-User Isolation**: Every table and receipt file is protected by PostgreSQL Row Level Security (RLS) so each user can only access their own financial data.
- **Dashboard Analytics**: Cycle-aware KPIs (Total Account Balance, Income, Expenses, Savings Rate), 6-month Cashflow bar chart, Category Donut chart, Accounts & Balances strip, Budget progress, and Recent Transactions — backed by exact SQL aggregation RPCs.
- **Transactions Ledger**: Add/edit/delete transactions with Server Actions + Zod validation, URL-driven search/filter/pagination, private receipt uploads (JPG/PNG/WebP/PDF with magic-byte verification), **CSV import** (up to 500 rows with sign-based income/expense detection and auto category linking), and full paginated CSV export.
- **Recurring & Subscriptions** (`/recurring`): Schedule daily/weekly/monthly/yearly rent, salary, EMIs, SIPs, or subscriptions, pause/resume rules, and **Post due** entries atomically in one click.
- **Monthly Budgets**: Per-category spending limits respecting your configured budget cycle start day, with 80% warning, 100% exceeded alerts, and one-click **Copy last month**.
- **Accounts & Transfers** (`/accounts`): Live balances across banks, wallets, cash, and credit cards, plus internal account-to-account transfers that don't distort income/expense charts.
- **Reports & Insights** (`/reports`): 12-month Net Savings trend, Income vs. Expense comparison, Top Expense Categories, and **Print / Save PDF**.
- **Categories**: Custom income/expense categories with color swatches and Lucide icons.
- **Private AI Assistant**: Floating Groq-powered streaming assistant scoped strictly to the signed-in user's own financial snapshot, with per-user session isolation cleared on sign-out.
- **Settings**: Update display name, default currency (`INR`, `USD`, `EUR`, `GBP`, `JPY`, `CAD`, `AUD`), budget cycle start day (`1`–`28`), password, 2FA, and download full CSV backup.

## Quick Setup

### 1. Install dependencies
```bash
npm install
```

### 2. Configure Supabase
1. Create a new project at [supabase.com](https://supabase.com).
2. In **SQL Editor**, run the SQL files inside `supabase/migrations/` in numeric order (`0001` through `0007`).
3. In **Authentication → URL Configuration**, set **Site URL** to `http://localhost:3000` and add `http://localhost:3000/api/auth/callback` under **Redirect URLs** (plus your production URL when deploying).
4. *(Optional)* Enable **Google** and/or **GitHub** under **Authentication → Providers** using your Supabase callback URL (`https://<your-project-ref>.supabase.co/auth/v1/callback`).
5. *(Recommended for production)* Configure custom SMTP (Resend, Brevo, SendGrid) under **Authentication → SMTP Settings** to lift Supabase's free ~2–3 emails/hour limit.

### 3. Add environment variables
Copy `.env.example` to `.env.local` (gitignored — never commit it) and fill in your values:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=your-publishable-key
GROQ_API_KEY=your-groq-api-key
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

- `GROQ_API_KEY` is **server-only** (never prefix with `NEXT_PUBLIC_`).
- `NEXT_PUBLIC_APP_URL` is used to validate email confirmation and password-reset callback URLs.

### 4. Run locally & test
```bash
npm run dev
npm test
npm run lint
```
Open [http://localhost:3000](http://localhost:3000).

### 5. Optional MCP Server
To use the standalone MCP server inside `mcp-server/`, run `npm install` inside that directory first and configure its `.env` from `mcp-server/.env.example`.

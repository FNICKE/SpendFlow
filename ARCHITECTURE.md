# SpendFlow — Project Architecture & Workflow Reference

Complete technical documentation of the implemented **SpendFlow** full-stack Expense Tracker (`Next.js 16` + `Supabase`).

> **Note:** This file intentionally contains **no secrets, passwords, or real API keys**.

---

## 1. Tech Stack

| Layer | Technology | Role |
| :--- | :--- | :--- |
| **Framework** | Next.js 16 (App Router, Turbopack, TypeScript) | Routing, SSR, Server Components, Server Actions, Route Handlers |
| **Styling & UI** | Tailwind CSS v4 + custom primitives + Lucide Icons | Responsive light/dark UI, accessible modals, badges, forms |
| **Charts** | Recharts | 6-month Income vs. Expense bar chart & Category donut chart |
| **Validation** | Zod + custom real-email validator | Client/server schema validation & DNS MX domain verification |
| **Toasts & Dates** | Sonner + `date-fns` | User feedback and month/date range calculations |
| **Auth & DB** | Supabase Auth (`@supabase/ssr`) + PostgreSQL 17 | Cookie sessions, OAuth, TOTP MFA (`aal2`), RLS, triggers |
| **Storage** | Supabase Storage (`receipts`, private bucket) | Per-user receipt uploads (JPG/PNG/WebP/PDF, max 5 MB) |

---

## 2. System Architecture

```mermaid
flowchart LR
    B["Browser"] --> P["src/proxy.ts (Session Refresh, Auth & AAL2 Guard)"]
    P --> APP["Next.js 16 App Router"]

    subgraph NextJS["Next.js Full-Stack App"]
        SC["Server Components (Dashboard, Ledger, Admin)"]
        CC["Client Components (Forms, Charts, Modals)"]
        SA["Server Actions (CRUD, Auth, Receipt Signed URLs)"]
        RH["Route Handlers (/api/auth/callback, /api/transactions/export, /api/admin/overview)"]
    end

    APP --> SC
    APP --> CC
    CC --> SA
    CC --> RH

    subgraph Supabase["Supabase Platform"]
        AUTH["Supabase Auth (Email, Google/GitHub OAuth, TOTP MFA)"]
        DB["PostgreSQL 17 (RLS + Triggers + RBAC)"]
        ST["Private Storage Bucket (receipts)"]
    end

    P --> AUTH
    SC --> DB
    SA --> DB
    SA --> ST
    RH --> AUTH
    RH --> DB
```

---

## 3. Routes & API Endpoints

### Pages
| Route | Access | Purpose |
| :--- | :--- | :--- |
| `/` | Public | Landing page (redirects signed-in users to `/dashboard`; shows `SetupBanner` if env vars missing) |
| `/login` | Public | Email/password login + show/hide toggle + Google/GitHub OAuth + Forgot Password link |
| `/signup` | Public | Registration with real-email-only validation + Google/GitHub OAuth |
| `/forgot-password` | Public | Sends password recovery link via Supabase Auth |
| `/reset-password` | Recovery / Auth | Sets a new password with confirmation & show/hide toggles |
| `/mfa-verify` | Auth (`aal1`) | 6-digit TOTP verification gate for users with 2FA enabled |
| `/dashboard` | Auth (`aal2` if 2FA) | Monthly KPIs, Cashflow trend, Category donut, Budget progress, Recent transactions |
| `/transactions` | Auth (`aal2` if 2FA) | Full searchable/filterable/paginated ledger, Add/Edit/Delete modal, receipt viewer, CSV export |
| `/budgets` | Auth (`aal2` if 2FA) | Monthly category limits with 80% warning and 100% exceeded alerts |
| `/accounts` | Auth (`aal2` if 2FA) | Manage wallets, banks, credit cards, and live calculated balances |
| `/categories` | Auth (`aal2` if 2FA) | Custom income/expense categories with colors & Lucide icons |
| `/settings` | Auth (`aal2` if 2FA) | Profile, currency, budget cycle day, Change Password, TOTP 2FA setup, full CSV backup |
| `/admin` | `super_admin` only | Platform KPIs, searchable Users directory (Inspect per user), all Transactions/Accounts/Budgets, Export all CSV |

### Route Handlers (APIs)
| Endpoint | Auth Requirement | Behavior |
| :--- | :--- | :--- |
| `GET /api/auth/callback` | Public callback | Exchanges OAuth `code` or verifies email `token_hash` + `type`; routes `/reset-password` directly or enforces `/mfa-verify` if `aal2` required |
| `GET /api/transactions/export` | `401` if unauthenticated | Streams CSV of caller's filtered transactions. `?scope=all` returns `403` unless caller is `super_admin` |
| `GET /api/admin/overview` | `401` unauth / `403` non-admin | Returns JSON summary (`counts`, `profiles`, `accounts`, `transactions`, `budgets`) for `super_admin` only |

---

## 4. Key Workflows

### A. Real-Email Signup & Onboarding
1. Client validates format & blocks dummy/disposable domains (`src/lib/validators/email.ts`).
2. Server Action `signUp` re-validates with Zod and performs a **DNS MX check** (`src/lib/validators/email-server.ts`).
3. Supabase inserts into `auth.users` → Postgres trigger `handle_new_user()` automatically creates:
   - `public.profiles` (`role = 'user'`, `email` synced)
   - 2 starter accounts (`Main Bank`, `Cash Wallet`)
   - 12 starter categories (8 expense, 4 income)
4. Confirmation link redirects to `/api/auth/callback?next=/dashboard`.

### B. OAuth (Google / GitHub)
1. Client calls `checkOAuthProviderEnabled(provider)` server action before redirecting so disabled providers show a friendly toast instead of Supabase's raw 400 JSON page.
2. When enabled in Supabase Dashboard, `signInWithOAuth` redirects through Supabase → provider → `/api/auth/callback` → `/dashboard` (or `/mfa-verify` if 2FA is active).

### C. Two-Factor Authentication (TOTP MFA)
1. In **Settings**, `MfaSettings` calls `supabase.auth.mfa.enroll({ factorType: 'totp' })` and renders the returned SVG QR code + copyable manual secret.
2. User enters a 6-digit code to verify and activate the factor.
3. On subsequent logins (`signIn` and `src/lib/supabase/middleware.ts`), if `aal.nextLevel === 'aal2'` and `aal.currentLevel !== 'aal2'`, the user is redirected to `/mfa-verify` before accessing any protected route.

### D. Forgot & Reset Password
1. `/forgot-password` calls `requestPasswordReset()` → sends recovery email redirecting to `/api/auth/callback?next=/reset-password` (non-enumerating message prevents email probing).
2. `/reset-password` calls `resetPassword()` → updates password with `supabase.auth.updateUser({ password })`, then enforces `/mfa-verify` if the user has 2FA enabled.

### E. Transactions & Receipt Vault
1. `TransactionModal` (keyed form component, no `useEffect` state sync) submits `FormData` to `createTransaction` / `updateTransaction`.
2. Server Action validates with Zod, verifies auth, checks receipt MIME/size (`jpg/png/webp/pdf`, max 5 MB), uploads to private bucket `receipts/{user_id}/{tx_id}/{timestamp}-{filename}`, saves `receipt_path`, and revalidates views.
3. `getReceiptSignedUrl()` generates a 5-minute signed URL only if caller owns `{user_id}/...` **or** is `super_admin`.

---

## 5. Database Schema & Security Model

Applied via `supabase/migrations/0001_init.sql` and `supabase/migrations/0002_super_admin_and_rls_hardening.sql`.

```mermaid
erDiagram
    PROFILES ||--o{ ACCOUNTS : owns
    PROFILES ||--o{ CATEGORIES : owns
    PROFILES ||--o{ TRANSACTIONS : records
    PROFILES ||--o{ BUDGETS : sets
    ACCOUNTS ||--o{ TRANSACTIONS : "used in"
    CATEGORIES ||--o{ TRANSACTIONS : classifies
    CATEGORIES ||--o{ BUDGETS : limits

    PROFILES {
        uuid id PK "refs auth.users"
        text email "synced from auth.users"
        text full_name
        text role "user | super_admin"
        text currency
        int month_start_day
        timestamptz created_at
        timestamptz updated_at
    }
    ACCOUNTS {
        uuid id PK
        uuid user_id FK
        text name
        text type "cash | bank | credit_card | wallet"
        numeric opening_balance
    }
    CATEGORIES {
        uuid id PK
        uuid user_id FK
        text name
        text type "income | expense"
        text color
        text icon
    }
    TRANSACTIONS {
        uuid id PK
        uuid user_id FK
        uuid account_id FK
        uuid category_id FK
        text type "income | expense"
        numeric amount
        date transaction_date
        text description
        text receipt_path
    }
    BUDGETS {
        uuid id PK
        uuid user_id FK
        uuid category_id FK
        date month "YYYY-MM-01"
        numeric amount_limit
    }
```

### Security Invariants
- **RLS enabled** on all 5 `public` tables and **all privileges revoked from `anon`**.
- **Policies scoped strictly `TO authenticated`** (never `{public}`).
- **Per-user isolation**: regular users can only read/write rows where `auth.uid() = user_id` (or `id`).
- **Cross-user FK ownership checks** in RLS `WITH CHECK` policies on `transactions` (`account_id` and `category_id`) and `budgets` (`category_id`).
- **Anti-privilege escalation**: `prevent_profile_privilege_escalation()` trigger blocks non-privileged users from modifying `profiles.role` or `profiles.email`.
- **No recursive RLS**: `public.is_super_admin()` (`SECURITY DEFINER`, `set search_path = public`, granted only to `authenticated`) powers read-all policies for `super_admin`.
- **Trigger RPC lockdown**: `EXECUTE` revoked from `public`, `anon`, and `authenticated` on `handle_new_user()` and `handle_user_email_updated()`.
- **Private Storage**: `receipts` bucket is non-public with folder-scoped policies (`(storage.foldername(name))[1] = auth.uid()::text`), plus `WITH CHECK` on `UPDATE` and read-all for `super_admin`.

---

## 6. Folder Structure

```text
Expence Tracker/
├── src/
│   ├── actions/                # Server Actions (auth, transactions, budgets, accounts, categories, profile)
│   ├── app/
│   │   ├── (auth)/             # login, signup, forgot-password, reset-password, mfa-verify
│   │   ├── (dashboard)/        # dashboard, transactions, budgets, accounts, categories, settings, admin
│   │   ├── api/                # auth/callback, transactions/export, admin/overview
│   │   ├── globals.css
│   │   ├── layout.tsx
│   │   └── page.tsx
│   ├── components/
│   │   ├── accounts/           # AccountsView
│   │   ├── admin/              # AdminView (Super Admin Console)
│   │   ├── auth/               # AuthForms, MfaVerifyForm
│   │   ├── budgets/            # BudgetsView
│   │   ├── categories/         # CategoriesView
│   │   ├── dashboard/          # Recharts visualizations
│   │   ├── layout/             # AppShell, MonthSwitcher
│   │   ├── settings/           # SettingsView, MfaSettings
│   │   ├── transactions/       # TransactionsView, TransactionModal
│   │   └── ui/                 # Shared primitives
│   ├── lib/
│   │   ├── supabase/           # client.ts, server.ts, middleware.ts, env.ts
│   │   ├── validators/         # schemas.ts, email.ts, email-server.ts
│   │   ├── constants.ts
│   │   ├── data.ts             # getCurrentUserContext, requireSuperAdmin
│   │   ├── types.ts
│   │   └── utils.ts
│   └── proxy.ts                # Next.js 16 session refresh & route guard
├── supabase/
│   └── migrations/
│       ├── 0001_init.sql
│       └── 0002_super_admin_and_rls_hardening.sql
├── ARCHITECTURE.md
├── README.md
└── next.config.ts
```

---

## 7. Next Steps / Production Checklist

- Configure custom **SMTP** in Supabase so signup/reset emails aren't capped at ~2–3/hour.
- Enable **Google** and/or **GitHub** OAuth credentials in Supabase Dashboard.
- Deploy to **Vercel** with `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY`, then update **Site URL** & **Redirect URLs** in Supabase.
- Remove or rotate any test accounts (`member@spendflow.app`, `superadmin@spendflow.app`) before going live.
- Rotate your Supabase database password if it was ever shared outside a secrets manager.

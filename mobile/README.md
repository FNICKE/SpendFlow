# SpendFlow Mobile (React Native / Expo SDK 58)

Native iOS & Android companion app for SpendFlow, built with **Expo Router**, **TypeScript**, and **Supabase** using the exact same **AlignUI** light/dark design tokens as the web app (`#335cff` electric blue, neutral gray surfaces, green/red/orange status colors, hero gradient).

## Screens Included

- **Auth & Security:** Login, Sign Up (disposable-domain validation), Forgot Password, Reset Password, and TOTP 2FA Verification (`aal2`)
- **Bottom Tabs:** Dashboard (hero balance, KPIs, Accounts strip, 6-month cashflow bars, category spend, budgets, recent transactions), Transactions (search, filters, pagination, receipts, add/edit/delete), Budgets (cycle-aware limits, 80%/100% alerts, copy last month), Accounts (live balances + internal transfers), and More
- **Additional Screens:** Recurring & Subscriptions (atomic Post due), Reports & Insights (12-month cycle-aware breakdown), Categories (custom color & Lucide icons), Settings (profile, currency, cycle start day, password, TOTP 2FA, Light/Dark/System theme), Private AI Assistant (Bearer JWT + MFA `aal2`), and role-gated Super Admin Console & Audit Logs

## Setup

1. Install dependencies (already done during scaffold):
   ```bash
   cd mobile
   npm install
   ```
2. Copy environment template and fill in your values (never commit `.env`):
   ```bash
   cp .env.example .env
   ```
   Variables:
   - `EXPO_PUBLIC_SUPABASE_URL` — same Supabase project URL as the web app
   - `EXPO_PUBLIC_SUPABASE_ANON_KEY` — same Supabase publishable/anon key
   - `EXPO_PUBLIC_API_URL` — your deployed SpendFlow web URL (for `/api/chat`)
3. Add `spendflow://auth/callback` to **Supabase Dashboard → Authentication → URL Configuration → Redirect URLs** so email verification and password reset links return to the mobile app.
4. Run in **Expo Go**:
   ```bash
   npx expo start
   ```
   Scan the QR code with the **Expo Go** app on Android or iOS.

import Link from "next/link";
import { redirect } from "next/navigation";
import {
  ArrowRight,
  BarChart3,
  FileSpreadsheet,
  PiggyBank,
  Receipt,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { SetupBanner } from "@/components/setup-banner";
import { ThemeToggle } from "@/components/layout/theme-toggle";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  if (!isSupabaseConfigured()) {
    return <SetupBanner />;
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (user) {
    redirect("/dashboard");
  }

  const features = [
    {
      icon: BarChart3,
      title: "Live Dashboard Analytics",
      description:
        "See monthly income, expenses, savings rate, cashflow trends, and category breakdowns in one glance.",
    },
    {
      icon: PiggyBank,
      title: "Smart Monthly Budgets",
      description:
        "Set category spending limits with automatic progress bars and 80% / 100% overspend warnings.",
    },
    {
      icon: Wallet,
      title: "Multiple Accounts & Wallets",
      description:
        "Track bank accounts, cash wallets, credit cards, and digital wallets with real-time balances.",
    },
    {
      icon: Receipt,
      title: "Private Receipt Vault",
      description:
        "Attach JPG, PNG, WebP, or PDF receipts directly to transactions in private Supabase Storage.",
    },
    {
      icon: FileSpreadsheet,
      title: "Filters & CSV Export",
      description:
        "Search and filter by date, category, type, or account — then export clean CSV reports anytime.",
    },
    {
      icon: ShieldCheck,
      title: "Bank-Grade Data Isolation",
      description:
        "Every table and receipt bucket is locked with PostgreSQL Row Level Security (RLS).",
    },
  ];

  return (
    <div className="min-h-screen bg-background">
      <header className="sticky top-0 z-30 border-b border-border bg-sidebar/85 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-2 px-3 sm:px-6">
          <Link href="/" className="flex items-center gap-2 font-extrabold text-foreground min-w-0">
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <Wallet className="h-5 w-5" />
            </span>
            <span className="truncate text-base sm:text-lg tracking-tight">SpendFlow</span>
          </Link>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
            <ThemeToggle compact />
            <Link
              href="/login"
              className="rounded-xl px-2.5 py-2 text-xs sm:px-3.5 sm:text-sm font-semibold text-foreground transition hover:bg-muted whitespace-nowrap"
            >
              Sign in
            </Link>
            <Link
              href="/signup"
              className="inline-flex items-center gap-1 rounded-xl bg-primary px-3 py-2 text-xs sm:gap-1.5 sm:px-4 sm:text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary-hover whitespace-nowrap"
            >
              Get started
              <ArrowRight className="hidden h-4 w-4 sm:inline" />
            </Link>
          </div>
        </div>
      </header>

      <main>
        <section className="mx-auto max-w-6xl px-4 pb-12 pt-14 text-center sm:px-6 sm:pb-16 sm:pt-24">
          <span className="inline-flex items-center rounded-full bg-primary-soft px-3.5 py-1 text-xs font-semibold text-primary-soft-fg">
            Personal Wealth &amp; Expense Tracking
          </span>
          <h1 className="mx-auto mt-6 max-w-3xl text-3xl font-extrabold tracking-tight text-foreground sm:text-5xl lg:text-6xl leading-[1.08]">
            Master every rupee you earn, spend, and save.
          </h1>
          <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
            A calm, fast personal expense tracker with multi-account balances,
            category budgets, recurring rules, interactive charts, receipt uploads, and CSV tools.
          </p>
          <div className="mt-10 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/signup"
              className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-2xl bg-primary px-7 text-sm font-semibold text-primary-foreground shadow-sm transition hover:bg-primary-hover sm:w-auto"
            >
              Create free account
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              href="/login"
              className="editorial-card inline-flex h-12 w-full items-center justify-center rounded-2xl px-7 text-sm font-semibold text-foreground transition hover:bg-muted sm:w-auto"
            >
              I already have an account
            </Link>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-24 sm:px-6">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {features.map((item) => {
              const Icon = item.icon;
              return (
                <div
                  key={item.title}
                  className="editorial-card rounded-2xl p-6"
                >
                  <div className="mb-4 flex h-11 w-11 items-center justify-center rounded-xl bg-primary-soft text-primary-soft-fg">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h2 className="text-base font-bold text-foreground">
                    {item.title}
                  </h2>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
                    {item.description}
                  </p>
                </div>
              );
            })}
          </div>
        </section>
      </main>
    </div>
  );
}

import Link from "next/link";
import { Wallet, ShieldCheck, BarChart3, PiggyBank } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { SetupBanner } from "@/components/setup-banner";

export const dynamic = "force-dynamic";

export default function AuthLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!isSupabaseConfigured()) {
    return <SetupBanner />;
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-2 bg-slate-50 dark:bg-slate-950">
      {/* Left branding panel */}
      <div className="hidden lg:flex flex-col justify-between bg-gradient-to-br from-indigo-600 via-indigo-700 to-slate-900 p-12 text-white">
        <Link href="/" className="flex items-center gap-2.5 font-bold text-xl">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 backdrop-blur-sm">
            <Wallet className="h-5 w-5" />
          </span>
          SpendFlow
        </Link>

        <div className="max-w-md space-y-6">
          <h1 className="text-3xl font-bold leading-tight">
            Clarity over your personal finances, every single day.
          </h1>
          <p className="text-indigo-100/90 text-sm leading-relaxed">
            Sign in to log income &amp; expenses, monitor category budgets, upload
            receipts, and stay ahead of your monthly savings goals.
          </p>
          <div className="space-y-3 pt-2">
            {[
              { icon: BarChart3, text: "Interactive cashflow & category charts" },
              { icon: PiggyBank, text: "Automatic monthly budget alerts" },
              { icon: ShieldCheck, text: "Private data protected by Supabase RLS" },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-3 text-sm text-indigo-50">
                <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-white/10">
                  <Icon className="h-4 w-4" />
                </span>
                {text}
              </div>
            ))}
          </div>
        </div>

        <p className="text-xs text-indigo-200/70">
          Built with Next.js App Router &amp; Supabase
        </p>
      </div>

      {/* Right form panel */}
      <div className="flex flex-col items-center justify-center p-6 sm:p-10">
        <div className="mb-8 lg:hidden">
          <Link href="/" className="flex items-center gap-2.5 font-bold text-xl text-slate-900 dark:text-white">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <Wallet className="h-5 w-5" />
            </span>
            SpendFlow
          </Link>
        </div>
        <div className="w-full max-w-md">{children}</div>
      </div>
    </div>
  );
}

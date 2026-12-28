import Link from "next/link";
import { Wallet, ShieldCheck, BarChart3, PiggyBank } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase/env";
import { SetupBanner } from "@/components/setup-banner";
import { ThemeToggle } from "@/components/layout/theme-toggle";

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
    <div className="min-h-screen grid lg:grid-cols-2 bg-background">
      {/* Left branding panel */}
      <div className="editorial-hero hidden lg:flex flex-col justify-between p-12 relative overflow-hidden">
        <div className="pointer-events-none absolute -bottom-24 -right-24 h-80 w-80 rounded-full bg-white/8 blur-3xl" />
        <Link href="/" className="relative z-10 flex items-center gap-2.5 font-extrabold text-xl text-[#fdfaf3]">
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/14 backdrop-blur-sm">
            <Wallet className="h-5 w-5" />
          </span>
          SpendFlow
        </Link>

        <div className="relative z-10 max-w-md space-y-6">
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-[#fdfaf3]">
            Clarity over your personal finances, every single day.
          </h1>
          <p className="text-[#c6dfd2] text-sm leading-relaxed">
            Sign in to log income &amp; expenses, monitor category budgets, upload
            receipts, and stay ahead of your monthly savings goals.
          </p>
          <div className="space-y-3 pt-2">
            {[
              { icon: BarChart3, text: "Interactive cashflow & category charts" },
              { icon: PiggyBank, text: "Automatic monthly budget alerts" },
              { icon: ShieldCheck, text: "Private data protected by Supabase RLS" },
            ].map(({ icon: Icon, text }) => (
              <div key={text} className="flex items-center gap-3 text-sm text-[#eef6f1]">
                <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-white/12">
                  <Icon className="h-4 w-4" />
                </span>
                {text}
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-xs text-[#b7d7c8]/80">
          Built with Next.js App Router &amp; Supabase
        </p>
      </div>

      {/* Right form panel */}
      <div className="relative flex flex-col items-center justify-center p-6 sm:p-10">
        <div className="absolute right-5 top-5">
          <ThemeToggle compact />
        </div>
        <div className="mb-8 lg:hidden">
          <Link href="/" className="flex items-center gap-2.5 font-extrabold text-xl text-foreground">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-primary text-primary-foreground">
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

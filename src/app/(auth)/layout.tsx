import Image from "next/image";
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
      {/* Left branding panel with fintech hero artwork */}
      <div className="relative hidden lg:flex flex-col justify-between p-12 overflow-hidden bg-[#0e121b]">
        <Image
          src="/auth-hero.svg"
          alt="SpendFlow financial analytics artwork"
          fill
          priority
          unoptimized
          sizes="50vw"
          className="object-cover object-center select-none pointer-events-none"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 bg-gradient-to-t from-[#0e121b]/65 via-transparent to-[#0e121b]/30"
        />

        <Link
          href="/"
          className="relative z-10 flex items-center gap-2.5 font-extrabold text-xl text-white"
        >
          <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/15 backdrop-blur-md ring-1 ring-white/20">
            <Wallet className="h-5 w-5" />
          </span>
          SpendFlow
        </Link>

        <div className="relative z-10 max-w-md space-y-6">
          <span className="inline-flex items-center rounded-full bg-white/12 px-3 py-1 text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-[#c0d5ff] backdrop-blur-md ring-1 ring-white/15">
            Smart Personal Finance
          </span>
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-white">
            Clarity over your personal finances, every single day.
          </h1>
          <p className="text-[#d5e2ff] text-sm leading-relaxed">
            Sign in to log income &amp; expenses, monitor category budgets, upload
            receipts, and stay ahead of your monthly savings goals.
          </p>
          <div className="space-y-3 pt-2">
            {[
              { icon: BarChart3, text: "Interactive cashflow & category charts" },
              { icon: PiggyBank, text: "Automatic monthly budget alerts" },
              { icon: ShieldCheck, text: "Private data protected by Supabase RLS" },
            ].map(({ icon: Icon, text }) => (
              <div
                key={text}
                className="flex items-center gap-3 text-sm text-white/95"
              >
                <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/12 backdrop-blur-md ring-1 ring-white/15">
                  <Icon className="h-4 w-4" />
                </span>
                {text}
              </div>
            ))}
          </div>
        </div>

        <p className="relative z-10 text-xs text-[#c0d5ff]/85">
          Built with Next.js App Router &amp; Supabase
        </p>
      </div>

      {/* Right form panel */}
      <div className="relative flex flex-col items-center justify-center p-4 sm:p-8 lg:p-10">
        <div className="absolute right-4 top-4 sm:right-5 sm:top-5 z-20">
          <ThemeToggle compact />
        </div>

        {/* Compact mobile / tablet visual header */}
        <div className="relative mb-6 w-full max-w-md overflow-hidden rounded-2xl bg-[#0e121b] p-5 lg:hidden">
          <Image
            src="/auth-hero.svg"
            alt=""
            fill
            priority
            unoptimized
            sizes="100vw"
            className="object-cover object-center opacity-95 select-none pointer-events-none"
          />
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-[#0e121b]/70 via-[#0e121b]/45 to-transparent"
          />
          <div className="relative z-10 flex items-center justify-between gap-3">
            <Link
              href="/"
              className="flex items-center gap-2.5 font-extrabold text-lg text-white"
            >
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/15 backdrop-blur-md ring-1 ring-white/20">
                <Wallet className="h-4.5 w-4.5" />
              </span>
              SpendFlow
            </Link>
            <span className="rounded-full bg-white/12 px-2.5 py-0.5 text-[0.6875rem] font-semibold text-[#d5e2ff] backdrop-blur-md ring-1 ring-white/15">
              Personal Finance
            </span>
          </div>
          <p className="relative z-10 mt-3 text-xs text-[#d5e2ff] max-w-[18rem]">
            Track income, expenses, budgets &amp; accounts securely.
          </p>
        </div>

        <div className="w-full max-w-md">{children}</div>
      </div>
    </div>
  );
}

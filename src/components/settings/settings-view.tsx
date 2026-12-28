"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Download, KeyRound, Save } from "lucide-react";
import { updateProfile } from "@/actions/profile";
import { CURRENCIES } from "@/lib/constants";
import type { CurrencyCode, Profile } from "@/lib/types";
import { Button, Card, Input, Label, Select } from "@/components/ui/primitives";
import {
  MfaSettings,
  type TotpFactorSummary,
} from "@/components/settings/mfa-settings";

export function SettingsView({
  profile,
  email,
  totpFactors,
}: {
  profile: Profile;
  email: string;
  totpFactors: TotpFactorSummary[];
}) {
  const [isPending, startTransition] = useTransition();
  const [fullName, setFullName] = useState(profile.full_name ?? "");
  const [currency, setCurrency] = useState<CurrencyCode>(profile.currency);
  const [monthStartDay, setMonthStartDay] = useState(
    String(profile.month_start_day ?? 1)
  );

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    startTransition(async () => {
      const result = await updateProfile({
        full_name: fullName,
        currency,
        month_start_day: monthStartDay,
      });
      if (!result.success) {
        toast.error(result.error ?? "Failed to update settings.");
        return;
      }
      toast.success("Profile settings saved.");
    });
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Settings
        </h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          Manage your profile, preferred currency, and data exports.
        </p>
      </div>

      <Card className="p-6">
        <h2 className="mb-4 text-base font-semibold text-slate-900 dark:text-white">
          Profile &amp; Preferences
        </h2>
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <Label htmlFor="set-email">Email address</Label>
            <Input id="set-email" value={email} disabled />
          </div>

          <div>
            <Label htmlFor="set-name">Display name</Label>
            <Input
              id="set-name"
              required
              maxLength={80}
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <Label htmlFor="set-currency">Default currency</Label>
              <Select
                id="set-currency"
                value={currency}
                onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
              >
                {CURRENCIES.map((c) => (
                  <option key={c.code} value={c.code}>
                    {c.symbol} — {c.label}
                  </option>
                ))}
              </Select>
            </div>

            <div>
              <Label htmlFor="set-month-start">Budget cycle start day</Label>
              <Input
                id="set-month-start"
                type="number"
                min={1}
                max={28}
                required
                value={monthStartDay}
                onChange={(e) => setMonthStartDay(e.target.value)}
              />
            </div>
          </div>

          <div className="pt-2">
            <Button type="submit" loading={isPending}>
              <Save className="h-4 w-4" />
              Save changes
            </Button>
          </div>
        </form>
      </Card>

      <Card className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Password
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              Update your account password anytime.
            </p>
          </div>
          <Link
            href="/reset-password"
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <KeyRound className="h-4 w-4" />
            Change password
          </Link>
        </div>
      </Card>

      <MfaSettings initialFactors={totpFactors} />

      <Card className="p-6">
        <h2 className="text-base font-semibold text-slate-900 dark:text-white">
          Export Your Data
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Download a complete CSV backup of all your recorded transactions.
        </p>
        <div className="mt-4">
          <a
            href="/api/transactions/export"
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-slate-200 bg-white px-4 text-sm font-medium text-slate-700 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <Download className="h-4 w-4" />
            Download full CSV backup
          </a>
        </div>
      </Card>
    </div>
  );
}

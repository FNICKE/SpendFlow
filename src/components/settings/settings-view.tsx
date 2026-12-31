"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { ArrowRightLeft, Download, KeyRound, Save } from "lucide-react";
import { updateProfile } from "@/actions/profile";
import { CURRENCIES } from "@/lib/constants";
import type { CurrencyCode, Profile } from "@/lib/types";
import { formatCurrency } from "@/lib/utils";
import { LanguageSwitcher, useLanguage } from "@/lib/i18n";
import { Badge, Button, Card, Input, Label, Select } from "@/components/ui/primitives";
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
  const { t } = useLanguage();
  const [fullName, setFullName] = useState(profile.full_name ?? "");
  const [currency, setCurrency] = useState<CurrencyCode>(profile.currency);
  const [monthStartDay, setMonthStartDay] = useState(
    String(profile.month_start_day ?? 1)
  );
  const [convertAmounts, setConvertAmounts] = useState(true);
  const [fxPreview, setFxPreview] = useState<{
    from: CurrencyCode;
    to: CurrencyCode;
    rate: number;
    source: "live" | "fallback";
  } | null>(null);
  const [loadingRate, setLoadingRate] = useState(false);

  const currencyChanged = currency !== profile.currency;
  const activeFxPreview =
    currencyChanged &&
    fxPreview?.from === profile.currency &&
    fxPreview?.to === currency
      ? fxPreview
      : null;

  useEffect(() => {
    if (!currencyChanged) return;
    let active = true;
    const loadRate = async () => {
      try {
        const res = await fetch(`/api/rates?from=${profile.currency}&to=${currency}`);
        if (!res.ok || !active) return;
        const data = (await res.json()) as {
          rate?: number;
          source?: "live" | "fallback";
        };
        if (!active || typeof data.rate !== "number") return;
        setFxPreview({
          from: profile.currency,
          to: currency,
          rate: data.rate,
          source: data.source === "fallback" ? "fallback" : "live",
        });
      } catch {
        // ignore preview fetch errors
      } finally {
        if (active) setLoadingRate(false);
      }
    };
    void loadRate();
    return () => {
      active = false;
    };
  }, [currencyChanged, profile.currency, currency]);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    startTransition(async () => {
      const result = await updateProfile({
        full_name: fullName,
        currency,
        month_start_day: monthStartDay,
        convertAmounts,
      });
      if (!result.success) {
        toast.error(result.error ?? "Failed to update settings.");
        return;
      }
      if (result.data?.converted) {
        toast.success(
          `Converted ${result.data.from} → ${result.data.to} (1 ${result.data.from} = ${result.data.rate} ${result.data.to}) and saved.`
        );
      } else {
        toast.success("Profile settings saved.");
      }
    });
  };

  return (
    <div className="space-y-6 max-w-2xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          {t("settingsTitle")}
        </h1>
        <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
          {t("settingsSub")}
        </p>
      </div>

      <Card className="p-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              {t("language")}
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {t("languageDesc")}
            </p>
          </div>
          <LanguageSwitcher />
        </div>
      </Card>

      <Card className="p-6">
        <h2 className="mb-4 text-base font-semibold text-slate-900 dark:text-white">
          {t("profilePreferences")}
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
                onChange={(e) => {
                  const next = e.target.value as CurrencyCode;
                  setCurrency(next);
                  setLoadingRate(next !== profile.currency);
                }}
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

          {currencyChanged && (
            <div className="rounded-xl border border-primary/25 bg-primary-soft/50 p-4 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-foreground">
                  <ArrowRightLeft className="h-4 w-4 text-primary" />
                  <span>
                    {profile.currency} → {currency}
                  </span>
                </div>
                {activeFxPreview && (
                  <Badge variant={activeFxPreview.source === "live" ? "income" : "warning"}>
                    {activeFxPreview.source === "live" ? "Live rate" : "Estimated rate"}
                  </Badge>
                )}
              </div>

              {loadingRate && !activeFxPreview ? (
                <p className="text-xs text-muted-foreground">
                  Fetching live exchange rate...
                </p>
              ) : activeFxPreview ? (
                <div className="space-y-1 text-xs text-muted-foreground">
                  <p className="font-semibold text-foreground tabular-nums">
                    1 {activeFxPreview.from} = {activeFxPreview.rate} {activeFxPreview.to}
                  </p>
                  <p className="tabular-nums">
                    Example: {formatCurrency(1000, activeFxPreview.from)} →{" "}
                    <span className="font-semibold text-foreground">
                      {formatCurrency(1000 * activeFxPreview.rate, activeFxPreview.to)}
                    </span>
                  </p>
                </div>
              ) : null}

              <label className="flex items-start gap-2.5 pt-1 text-xs text-foreground cursor-pointer">
                <input
                  type="checkbox"
                  checked={convertAmounts}
                  onChange={(e) => setConvertAmounts(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-border accent-primary"
                />
                <span>
                  Convert all existing account balances, transactions, budgets,
                  recurring rules, and transfers using this exchange rate.
                </span>
              </label>
            </div>
          )}

          <div className="pt-2">
            <Button type="submit" loading={isPending}>
              <Save className="h-4 w-4" />
              {currencyChanged && convertAmounts
                ? t("convertAndSave", { currency })
                : t("saveChanges")}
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
            className="inline-flex h-9 items-center gap-2 rounded-xl border border-border bg-card px-3.5 text-sm font-semibold text-foreground transition hover:bg-muted"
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
            className="inline-flex h-10 items-center gap-2 rounded-xl border border-border bg-card px-4 text-sm font-semibold text-foreground transition hover:bg-muted"
          >
            <Download className="h-4 w-4" />
            Download full CSV backup
          </a>
        </div>
      </Card>
    </div>
  );
}

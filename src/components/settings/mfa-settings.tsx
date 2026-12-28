"use client";

import { useState } from "react";
import { toast } from "sonner";
import {
  CheckCircle2,
  Copy,
  ShieldCheck,
  ShieldPlus,
  Trash2,
} from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Badge, Button, Card, Input, Label } from "@/components/ui/primitives";

export interface TotpFactorSummary {
  id: string;
  friendly_name?: string;
  status: string;
  created_at: string;
}

interface PendingEnrollment {
  factorId: string;
  qrCode: string;
  secret: string;
}

export function MfaSettings({
  initialFactors,
}: {
  initialFactors: TotpFactorSummary[];
}) {
  const [factors, setFactors] = useState<TotpFactorSummary[]>(initialFactors);
  const [enrolling, setEnrolling] = useState<PendingEnrollment | null>(null);
  const [verifyCode, setVerifyCode] = useState("");
  const [loading, setLoading] = useState(false);

  const verifiedFactors = factors.filter((f) => f.status === "verified");
  const isEnabled = verifiedFactors.length > 0;

  const refreshFactors = async () => {
    const supabase = createClient();
    const { data } = await supabase.auth.mfa.listFactors();
    if (data?.totp) {
      setFactors(
        data.totp.map((f) => ({
          id: f.id,
          friendly_name: f.friendly_name,
          status: f.status,
          created_at: f.created_at,
        }))
      );
    }
  };

  const handleStartEnroll = async () => {
    setLoading(true);
    try {
      const supabase = createClient();

      // Remove any stale unverified TOTP enrollments so re-enrolling never collides
      const { data: existing } = await supabase.auth.mfa.listFactors();
      const unverified = (existing?.totp ?? []).filter(
        (f) => f.status !== "verified"
      );
      for (const stale of unverified) {
        await supabase.auth.mfa.unenroll({ factorId: stale.id });
      }

      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: `SpendFlow Authenticator`,
      });

      if (error || !data) {
        toast.error(error?.message ?? "Could not start authenticator setup.");
        setLoading(false);
        return;
      }

      setEnrolling({
        factorId: data.id,
        qrCode: data.totp.qr_code,
        secret: data.totp.secret,
      });
      setVerifyCode("");
    } catch {
      toast.error("Could not start authenticator setup.");
    } finally {
      setLoading(false);
    }
  };

  const handleCancelEnroll = async () => {
    if (!enrolling) return;
    setLoading(true);
    try {
      const supabase = createClient();
      await supabase.auth.mfa.unenroll({ factorId: enrolling.factorId });
      setEnrolling(null);
      setVerifyCode("");
      await refreshFactors();
    } finally {
      setLoading(false);
    }
  };

  const handleVerifyEnroll = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!enrolling) return;

    const cleaned = verifyCode.replace(/\s+/g, "");
    if (!/^\d{6}$/.test(cleaned)) {
      toast.error("Enter the 6-digit code from your authenticator app.");
      return;
    }

    setLoading(true);
    try {
      const supabase = createClient();
      const { data: challenge, error: challengeError } =
        await supabase.auth.mfa.challenge({ factorId: enrolling.factorId });

      if (challengeError) {
        toast.error(challengeError.message);
        setLoading(false);
        return;
      }

      const { error: verifyError } = await supabase.auth.mfa.verify({
        factorId: enrolling.factorId,
        challengeId: challenge.id,
        code: cleaned,
      });

      if (verifyError) {
        toast.error("Invalid code. Check your authenticator app and try again.");
        setLoading(false);
        return;
      }

      toast.success("Authenticator app enabled! Your account now uses 2FA.");
      setEnrolling(null);
      setVerifyCode("");
      await refreshFactors();
    } catch {
      toast.error("Verification failed. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const handleRemoveFactor = async (factorId: string) => {
    if (
      !window.confirm(
        "Disable this authenticator app? You will no longer be asked for a 6-digit code when signing in."
      )
    ) {
      return;
    }
    setLoading(true);
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.mfa.unenroll({ factorId });
      if (error) {
        toast.error(error.message);
        return;
      }
      toast.success("Authenticator app removed.");
      await refreshFactors();
    } finally {
      setLoading(false);
    }
  };

  const handleCopySecret = async () => {
    if (!enrolling?.secret) return;
    try {
      await navigator.clipboard.writeText(enrolling.secret);
      toast.success("Secret key copied.");
    } catch {
      toast.error("Unable to copy secret key.");
    }
  };

  return (
    <Card className="p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Two-Factor Authentication (Authenticator App)
            </h2>
            <Badge variant={isEnabled ? "income" : "neutral"}>
              {isEnabled ? "Enabled" : "Not enabled"}
            </Badge>
          </div>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Protect your account with a 6-digit code from Google Authenticator,
            Authy, Microsoft Authenticator, or 1Password.
          </p>
        </div>

        {!enrolling && !isEnabled && (
          <Button onClick={handleStartEnroll} loading={loading} size="sm">
            <ShieldPlus className="h-4 w-4" />
            Set up authenticator
          </Button>
        )}
      </div>

      {/* Active enrolled authenticators */}
      {verifiedFactors.length > 0 && (
        <div className="mt-4 space-y-2">
          {verifiedFactors.map((factor) => (
            <div
              key={factor.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800"
            >
              <div className="flex items-center gap-3 min-w-0">
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
                  <ShieldCheck className="h-4.5 w-4.5" />
                </span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                    {factor.friendly_name || "Authenticator App"}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Verified TOTP device
                  </p>
                </div>
              </div>

              <Button
                variant="ghost"
                size="sm"
                className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-500/10"
                disabled={loading}
                onClick={() => handleRemoveFactor(factor.id)}
              >
                <Trash2 className="h-4 w-4" />
                Remove
              </Button>
            </div>
          ))}
        </div>
      )}

      {/* QR Code enrollment wizard */}
      {enrolling && (
        <div className="mt-5 rounded-2xl border border-indigo-200 bg-indigo-50/40 p-5 dark:border-indigo-500/30 dark:bg-indigo-500/5">
          <div className="flex flex-col gap-5 sm:flex-row sm:items-start">
            <div className="flex shrink-0 flex-col items-center">
              <div className="rounded-xl bg-white p-2 shadow-xs ring-1 ring-slate-200">
                {/* Supabase returns an SVG data URI for the TOTP QR code */}
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={enrolling.qrCode}
                  alt="Scan this QR code with your authenticator app"
                  className="h-40 w-40"
                />
              </div>
              <span className="mt-2 text-xs text-slate-500">
                Scan with authenticator app
              </span>
            </div>

            <div className="flex-1 space-y-4">
              <div>
                <p className="text-sm font-semibold text-slate-900 dark:text-white">
                  1. Scan the QR code or enter this key manually
                </p>
                <div className="mt-2 flex items-center gap-2">
                  <code className="flex-1 break-all rounded-lg border border-slate-200 bg-white px-3 py-2 font-mono text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200">
                    {enrolling.secret}
                  </code>
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={handleCopySecret}
                    aria-label="Copy secret key"
                  >
                    <Copy className="h-4 w-4" />
                  </Button>
                </div>
              </div>

              <form onSubmit={handleVerifyEnroll} className="space-y-3">
                <div>
                  <Label htmlFor="enroll-code">
                    2. Enter the 6-digit code to activate
                  </Label>
                  <Input
                    id="enroll-code"
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    maxLength={6}
                    required
                    value={verifyCode}
                    onChange={(e) =>
                      setVerifyCode(
                        e.target.value.replace(/\D/g, "").slice(0, 6)
                      )
                    }
                    placeholder="000000"
                    className="max-w-[180px] text-center font-mono text-base font-semibold tracking-[0.25em]"
                  />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button type="submit" loading={loading} size="sm">
                    <CheckCircle2 className="h-4 w-4" />
                    Verify &amp; enable
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={loading}
                    onClick={handleCancelEnroll}
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </Card>
  );
}

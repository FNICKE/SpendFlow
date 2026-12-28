"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { CheckCircle2, Eye, EyeOff } from "lucide-react";
import {
  checkOAuthProviderEnabled,
  requestPasswordReset,
  resetPassword,
  signIn,
  signUp,
} from "@/actions/auth";
import { CURRENCIES } from "@/lib/constants";
import { createClient } from "@/lib/supabase/client";
import { validateRealEmailFormat } from "@/lib/validators/email";
import { Button, Card, Input, Label, Select } from "@/components/ui/primitives";

function GoogleIcon() {
  return (
    <svg className="h-4 w-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
      <path
        fill="#4285F4"
        d="M23.745 12.27c0-.79-.07-1.54-.19-2.27h-11.3v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"
      />
      <path
        fill="#34A853"
        d="M12.255 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96h-3.98v3.09C3.515 21.3 7.565 24 12.255 24z"
      />
      <path
        fill="#FBBC05"
        d="M5.525 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62h-3.98a11.86 11.86 0 0 0 0 10.76l3.98-3.09z"
      />
      <path
        fill="#EA4335"
        d="M12.255 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C18.205 1.19 15.495 0 12.255 0c-4.69 0-8.74 2.7-10.71 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"
      />
    </svg>
  );
}

function GitHubIcon() {
  return (
    <svg
      className="h-4 w-4 shrink-0 fill-current"
      viewBox="0 0 24 24"
      aria-hidden="true"
    >
      <path d="M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332-5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12" />
    </svg>
  );
}

function OAuthButtons({ nextPath }: { nextPath?: string }) {
  const [loadingProvider, setLoadingProvider] = useState<
    "google" | "github" | null
  >(null);

  const handleOAuth = async (provider: "google" | "github") => {
    setLoadingProvider(provider);
    const label = provider === "google" ? "Google" : "GitHub";
    try {
      const enabled = await checkOAuthProviderEnabled(provider);
      if (!enabled) {
        toast.error(
          `${label} OAuth is disabled in Supabase. Enable it in Authentication → Providers → ${label}.`
        );
        setLoadingProvider(null);
        return;
      }

      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: {
          redirectTo: `${window.location.origin}/api/auth/callback?next=${encodeURIComponent(
            nextPath || "/dashboard"
          )}`,
        },
      });
      if (error) {
        toast.error(`${label} OAuth error: ${error.message}`);
        setLoadingProvider(null);
      }
    } catch {
      toast.error(
        `${label} sign-in is not enabled on this Supabase project yet.`
      );
      setLoadingProvider(null);
    }
  };

  return (
    <>
      <div className="my-5 flex items-center gap-3">
        <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
        <span className="text-xs text-slate-400">or continue with</span>
        <div className="h-px flex-1 bg-slate-200 dark:bg-slate-800" />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <Button
          type="button"
          variant="outline"
          size="lg"
          loading={loadingProvider === "google"}
          disabled={loadingProvider !== null}
          onClick={() => handleOAuth("google")}
        >
          {loadingProvider !== "google" && <GoogleIcon />}
          Google
        </Button>

        <Button
          type="button"
          variant="outline"
          size="lg"
          loading={loadingProvider === "github"}
          disabled={loadingProvider !== null}
          onClick={() => handleOAuth("github")}
        >
          {loadingProvider !== "github" && <GitHubIcon />}
          GitHub
        </Button>
      </div>
    </>
  );
}

function PasswordInput({
  id,
  name,
  autoComplete,
  placeholder,
  minLength,
}: {
  id: string;
  name: string;
  autoComplete: string;
  placeholder: string;
  minLength?: number;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="relative">
      <Input
        id={id}
        name={name}
        type={visible ? "text" : "password"}
        required
        minLength={minLength}
        autoComplete={autoComplete}
        placeholder={placeholder}
        className="pr-10"
      />
      <button
        type="button"
        onClick={() => setVisible((prev) => !prev)}
        aria-label={visible ? "Hide password" : "Show password"}
        aria-pressed={visible}
        className="absolute inset-y-0 right-0 flex items-center justify-center px-3 text-slate-400 transition-colors hover:text-slate-600 focus-visible:outline-none focus-visible:text-indigo-600 dark:text-slate-500 dark:hover:text-slate-300 cursor-pointer"
      >
        {visible ? (
          <EyeOff className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Eye className="h-4 w-4" aria-hidden="true" />
        )}
      </button>
    </div>
  );
}

export function LoginForm({ nextPath }: { nextPath?: string }) {
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    if (nextPath) formData.set("next", nextPath);

    startTransition(async () => {
      const result = await signIn(formData);
      if (result && !result.success) {
        toast.error(result.error ?? "Unable to sign in.");
      }
    });
  };

  return (
    <Card className="p-8">
      <div className="mb-6">
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Welcome back
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Sign in to access your expense tracker.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Label htmlFor="email">Email</Label>
          <Input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@gmail.com"
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between gap-2">
            <Label htmlFor="password" className="mb-0">
              Password
            </Label>
            <Link
              href="/forgot-password"
              className="text-xs font-medium text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
            >
              Forgot password?
            </Link>
          </div>
          <PasswordInput
            id="password"
            name="password"
            autoComplete="current-password"
            placeholder="••••••••"
          />
        </div>

        <Button type="submit" loading={isPending} className="w-full" size="lg">
          Sign in
        </Button>
      </form>

      <OAuthButtons nextPath={nextPath} />

      <p className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
        Don&apos;t have an account?{" "}
        <Link
          href="/signup"
          className="font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
        >
          Sign up
        </Link>
      </p>
    </Card>
  );
}

export function SignupForm() {
  const [isPending, startTransition] = useTransition();
  const [needsConfirmation, setNeedsConfirmation] = useState(false);
  const [emailError, setEmailError] = useState<string | null>(null);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const email = String(formData.get("email") || "");

    const formatErr = validateRealEmailFormat(email);
    if (formatErr) {
      setEmailError(formatErr);
      toast.error(formatErr);
      return;
    }
    setEmailError(null);

    startTransition(async () => {
      const result = await signUp(formData);
      if (result && !result.success) {
        if (result.error?.toLowerCase().includes("email")) {
          setEmailError(result.error);
        }
        toast.error(result.error ?? "Unable to create account.");
        return;
      }
      if (result?.data?.needsEmailConfirmation) {
        setNeedsConfirmation(true);
        toast.success("Account created! Please verify your real email address.");
      }
    });
  };

  if (needsConfirmation) {
    return (
      <Card className="p-8 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
          Verify your email
        </h2>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          We sent a verification link to your inbox. Click it to confirm you own
          this email address, then sign in to your dashboard.
        </p>
        <Link
          href="/login"
          className="mt-6 inline-flex h-10 items-center justify-center rounded-lg bg-indigo-600 px-5 text-sm font-medium text-white hover:bg-indigo-700"
        >
          Back to sign in
        </Link>
      </Card>
    );
  }

  return (
    <Card className="p-8">
      <div className="mb-6">
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Create your account
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Use a real email address — disposable and dummy emails are blocked.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Label htmlFor="fullName">Full name</Label>
          <Input
            id="fullName"
            name="fullName"
            type="text"
            required
            placeholder="Alex Sharma"
          />
        </div>

        <div>
          <Label htmlFor="email">Email (real email only)</Label>
          <Input
            id="email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@gmail.com"
            aria-invalid={Boolean(emailError)}
            onChange={(e) => {
              if (emailError) {
                setEmailError(validateRealEmailFormat(e.target.value));
              }
            }}
          />
          {emailError && (
            <p className="mt-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
              {emailError}
            </p>
          )}
        </div>

        <div>
          <Label htmlFor="password">Password</Label>
          <PasswordInput
            id="password"
            name="password"
            minLength={6}
            autoComplete="new-password"
            placeholder="At least 6 characters"
          />
        </div>

        <div>
          <Label htmlFor="currency">Default currency</Label>
          <Select id="currency" name="currency" defaultValue="INR">
            {CURRENCIES.map((c) => (
              <option key={c.code} value={c.code}>
                {c.symbol} — {c.label}
              </option>
            ))}
          </Select>
        </div>

        <Button type="submit" loading={isPending} className="w-full" size="lg">
          Create account
        </Button>
      </form>

      <OAuthButtons nextPath="/dashboard" />

      <p className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
        >
          Sign in
        </Link>
      </p>
    </Card>
  );
}

export function ForgotPasswordForm() {
  const [isPending, startTransition] = useTransition();
  const [sent, setSent] = useState(false);

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      const result = await requestPasswordReset(formData);
      if (!result.success) {
        toast.error(result.error ?? "Unable to send reset email.");
        return;
      }
      setSent(true);
      toast.success("Check your inbox for a password reset link.");
    });
  };

  if (sent) {
    return (
      <Card className="p-8 text-center">
        <div className="mx-auto mb-4 flex h-12 w-12 items-center justify-center rounded-full bg-emerald-100 text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-400">
          <CheckCircle2 className="h-6 w-6" />
        </div>
        <h2 className="text-xl font-bold text-slate-900 dark:text-white">
          Check your email
        </h2>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          If an account exists for that email address, we sent a password reset
          link. Click the link to choose a new password.
        </p>
        <Link
          href="/login"
          className="mt-6 inline-flex h-10 items-center justify-center rounded-lg bg-indigo-600 px-5 text-sm font-medium text-white hover:bg-indigo-700"
        >
          Back to sign in
        </Link>
      </Card>
    );
  }

  return (
    <Card className="p-8">
      <div className="mb-6">
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Forgot password?
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Enter your account email and we&apos;ll send you a link to reset your
          password.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Label htmlFor="reset-email">Email</Label>
          <Input
            id="reset-email"
            name="email"
            type="email"
            required
            autoComplete="email"
            placeholder="you@gmail.com"
          />
        </div>

        <Button type="submit" loading={isPending} className="w-full" size="lg">
          Send reset link
        </Button>
      </form>

      <p className="mt-6 text-center text-sm text-slate-500 dark:text-slate-400">
        Remember your password?{" "}
        <Link
          href="/login"
          className="font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
        >
          Sign in
        </Link>
      </p>
    </Card>
  );
}

export function ResetPasswordForm() {
  const [isPending, startTransition] = useTransition();

  const handleSubmit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);

    startTransition(async () => {
      const result = await resetPassword(formData);
      if (result && !result.success) {
        toast.error(result.error ?? "Unable to update password.");
      }
    });
  };

  return (
    <Card className="p-8">
      <div className="mb-6">
        <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
          Set a new password
        </h2>
        <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
          Choose a strong password for your account.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <Label htmlFor="new-password">New password</Label>
          <PasswordInput
            id="new-password"
            name="password"
            minLength={6}
            autoComplete="new-password"
            placeholder="At least 6 characters"
          />
        </div>

        <div>
          <Label htmlFor="confirm-password">Confirm new password</Label>
          <PasswordInput
            id="confirm-password"
            name="confirmPassword"
            minLength={6}
            autoComplete="new-password"
            placeholder="Re-enter your new password"
          />
        </div>

        <Button type="submit" loading={isPending} className="w-full" size="lg">
          Update password
        </Button>
      </form>
    </Card>
  );
}

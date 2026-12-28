"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import {
  forgotPasswordSchema,
  loginSchema,
  resetPasswordSchema,
  signupSchema,
} from "@/lib/validators/schemas";
import { verifyEmailDomainHasMx } from "@/lib/validators/email-server";
import type { ActionResult } from "@/lib/types";

export async function signIn(formData: FormData): Promise<ActionResult> {
  const parsed = loginSchema.safeParse({
    email: formData.get("email"),
    password: formData.get("password"),
  });

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid login details",
    };
  }

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });

  if (error) {
    return { success: false, error: error.message };
  }

  const next = String(formData.get("next") || "/dashboard");
  const safeNext =
    next.startsWith("/") && !next.startsWith("//") ? next : "/dashboard";

  // Check if user has an enrolled authenticator factor requiring AAL2
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.nextLevel === "aal2" && aal?.currentLevel !== "aal2") {
    redirect(`/mfa-verify?next=${encodeURIComponent(safeNext)}`);
  }

  redirect(safeNext);
}

export async function signUp(
  formData: FormData
): Promise<ActionResult<{ needsEmailConfirmation?: boolean }>> {
  const parsed = signupSchema.safeParse({
    fullName: formData.get("fullName"),
    email: formData.get("email"),
    password: formData.get("password"),
    currency: formData.get("currency") || "INR",
  });

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid signup details",
    };
  }

  // Reject disposable, dummy, placeholder, and non-existent email domains
  const realEmailError = await verifyEmailDomainHasMx(parsed.data.email);
  if (realEmailError) {
    return { success: false, error: realEmailError };
  }

  const headerStore = await headers();
  const origin =
    headerStore.get("origin") ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "http://localhost:3000";

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${origin}/api/auth/callback?next=/dashboard`,
      data: {
        full_name: parsed.data.fullName,
        currency: parsed.data.currency,
      },
    },
  });

  if (error) {
    return { success: false, error: error.message };
  }

  // If Supabase requires email confirmation, session will be null
  if (!data.session) {
    return {
      success: true,
      data: { needsEmailConfirmation: true },
    };
  }

  redirect("/dashboard");
}

export async function checkOAuthProviderEnabled(
  provider: "google" | "github"
): Promise<boolean> {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) return false;

  try {
    const res = await fetch(`${url}/auth/v1/settings`, {
      headers: { apikey: key },
      cache: "no-store",
    });
    if (!res.ok) return true; // Let Supabase handle error if settings endpoint fails
    const data = (await res.json()) as {
      external?: Record<string, boolean>;
    };
    return Boolean(data.external?.[provider]);
  } catch {
    return true;
  }
}

export async function requestPasswordReset(
  formData: FormData
): Promise<ActionResult> {
  const parsed = forgotPasswordSchema.safeParse({
    email: formData.get("email"),
  });

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Enter a valid email address",
    };
  }

  const headerStore = await headers();
  const origin =
    headerStore.get("origin") ||
    process.env.NEXT_PUBLIC_APP_URL ||
    "http://localhost:3000";

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(
    parsed.data.email,
    {
      redirectTo: `${origin}/api/auth/callback?next=/reset-password`,
    }
  );

  if (error) {
    // Surface rate-limit errors clearly so users know why an email wasn't sent
    if (error.message.toLowerCase().includes("rate limit")) {
      return { success: false, error: error.message };
    }
    return { success: true };
  }

  return { success: true };
}

export async function resetPassword(formData: FormData): Promise<ActionResult> {
  const parsed = resetPasswordSchema.safeParse({
    password: formData.get("password"),
    confirmPassword: formData.get("confirmPassword"),
  });

  if (!parsed.success) {
    return {
      success: false,
      error: parsed.error.issues[0]?.message ?? "Invalid password",
    };
  }

  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return {
      success: false,
      error: "Your reset link has expired. Please request a new one.",
    };
  }

  const { error } = await supabase.auth.updateUser({
    password: parsed.data.password,
  });

  if (error) {
    return { success: false, error: error.message };
  }

  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  if (aal?.nextLevel === "aal2" && aal?.currentLevel !== "aal2") {
    redirect("/mfa-verify?next=/dashboard");
  }

  redirect("/dashboard");
}

export async function signOut(): Promise<void> {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

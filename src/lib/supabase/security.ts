import type { SupabaseClient, User } from "@supabase/supabase-js";

const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuid(value: string | null | undefined): value is string {
  return typeof value === "string" && UUID_RE.test(value);
}

/**
 * Ensures redirect targets are strictly same-origin relative paths.
 * Rejects protocol-relative URLs (`//evil.com`), backslashes (`/\evil.com`),
 * embedded schemes, and control characters.
 */
export function isSafeInternalRedirect(
  rawNext: string | null | undefined,
  fallback = "/dashboard"
): string {
  if (!rawNext || typeof rawNext !== "string") return fallback;
  const trimmed = rawNext.trim();
  if (
    !trimmed.startsWith("/") ||
    trimmed.startsWith("//") ||
    trimmed.startsWith("/\\") ||
    trimmed.includes("\\") ||
    /[\u0000-\u001F\u007F]/.test(trimmed)
  ) {
    return fallback;
  }
  return trimmed;
}

export function sanitizeSearchQuery(raw: string | null | undefined): string {
  if (!raw) return "";
  return raw
    .replace(/[,()*\\"%_]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}

/**
 * Resolves a safe app origin for auth emails (confirmation / password reset).
 * Trusts the request `Origin` header only when it matches a configured app URL,
 * preventing spoofed `Origin` headers from poisoning email links.
 */
export function resolveSafeAppOrigin(rawOrigin: string | null): string {
  const candidates = [
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.VERCEL_PROJECT_PRODUCTION_URL
      ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`
      : null,
    process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : null,
    process.env.NODE_ENV !== "production" ? "http://localhost:3000" : null,
    process.env.NODE_ENV !== "production" ? "http://127.0.0.1:3000" : null,
  ];

  const allowed = new Set<string>();
  for (const c of candidates) {
    if (!c) continue;
    try {
      allowed.add(new URL(c).origin);
    } catch {
      // skip malformed env value
    }
  }

  if (rawOrigin) {
    try {
      const parsed = new URL(rawOrigin).origin;
      if (allowed.has(parsed)) return parsed;
    } catch {
      // ignore invalid origin header
    }
  }

  const preferred = process.env.NEXT_PUBLIC_APP_URL;
  if (preferred) {
    try {
      return new URL(preferred).origin;
    } catch {
      // fall through
    }
  }

  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) {
    return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  }
  if (process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  return "http://localhost:3000";
}

export async function sessionNeedsMfa(
  supabase: SupabaseClient
): Promise<boolean> {
  const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
  return aal?.nextLevel === "aal2" && aal?.currentLevel !== "aal2";
}

export type AuthedSessionResult =
  | { ok: true; user: User }
  | { ok: false; status: 401 | 403; error: string };

/**
 * Validates both JWT authentication AND MFA AAL2 status for Server Actions
 * and Route Handlers.
 */
export async function requireAuthedSession(
  supabase: SupabaseClient
): Promise<AuthedSessionResult> {
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, status: 401, error: "You must be signed in." };
  }

  if (await sessionNeedsMfa(supabase)) {
    return {
      ok: false,
      status: 403,
      error: "Two-factor verification required.",
    };
  }

  return { ok: true, user };
}

export async function requireSuperAdminSession(
  supabase: SupabaseClient
): Promise<AuthedSessionResult> {
  const auth = await requireAuthedSession(supabase);
  if (!auth.ok) return auth;

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", auth.user.id)
    .single();

  if (profile?.role !== "super_admin") {
    return {
      ok: false,
      status: 403,
      error: "Forbidden: super admin access required",
    };
  }

  return auth;
}

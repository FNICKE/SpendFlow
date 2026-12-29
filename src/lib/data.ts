import { cache } from "react";
import { redirect } from "next/navigation";
import type { SupabaseClient } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { sessionNeedsMfa } from "@/lib/supabase/security";
import type { Account, Category, Profile } from "./types";

export const getCurrentUserContext = cache(async () => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  if (await sessionNeedsMfa(supabase)) {
    redirect("/mfa-verify");
  }

  const [profileRes, accountsRes, categoriesRes] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", user.id).single(),
    supabase
      .from("accounts")
      .select("*")
      .eq("user_id", user.id)
      .order("created_at", { ascending: true }),
    supabase
      .from("categories")
      .select("*")
      .eq("user_id", user.id)
      .order("type", { ascending: true })
      .order("name", { ascending: true }),
  ]);

  const fallbackProfile: Profile = {
    id: user.id,
    email: user.email ?? null,
    full_name:
      user.user_metadata?.full_name ?? user.email?.split("@")[0] ?? "User",
    role: "user",
    currency: (user.user_metadata?.currency as Profile["currency"]) ?? "INR",
    month_start_day: 1,
    created_at: new Date().toISOString(),
    updated_at: new Date().toISOString(),
  };

  return {
    supabase,
    user,
    profile: (profileRes.data as Profile | null) ?? fallbackProfile,
    accounts: (accountsRes.data as Account[] | null) ?? [],
    categories: (categoriesRes.data as Category[] | null) ?? [],
  };
});

export interface AccountBalanceStat {
  account_id: string;
  tx_count: number;
  current_balance: number;
}

/**
 * Fetches exact live account balances via PostgreSQL RPC (no 1,000-row cap).
 * Enforces RLS and MFA AAL2 server-side.
 */
export async function getAccountBalancesMap(
  supabase: SupabaseClient
): Promise<Map<string, AccountBalanceStat>> {
  const { data, error } = await supabase.rpc("get_account_balances");
  if (error) {
    throw new Error(error.message);
  }
  const map = new Map<string, AccountBalanceStat>();
  for (const row of (data ?? []) as {
    account_id: string;
    tx_count: number | string;
    current_balance: number | string;
  }[]) {
    map.set(row.account_id, {
      account_id: row.account_id,
      tx_count: Number(row.tx_count ?? 0),
      current_balance: Number(row.current_balance ?? 0),
    });
  }
  return map;
}

export async function requireSuperAdmin() {
  const ctx = await getCurrentUserContext();
  if (ctx.profile.role !== "super_admin") {
    redirect("/dashboard");
  }
  return ctx;
}

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { sessionNeedsMfa } from "@/lib/supabase/security";
import type { Account, Category, Profile } from "./types";

export async function getCurrentUserContext() {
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
}

export async function requireSuperAdmin() {
  const ctx = await getCurrentUserContext();
  if (ctx.profile.role !== "super_admin") {
    redirect("/dashboard");
  }
  return ctx;
}

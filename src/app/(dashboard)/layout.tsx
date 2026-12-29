import { isSupabaseConfigured } from "@/lib/supabase/env";
import { getCurrentUserContext } from "@/lib/data";
import { SetupBanner } from "@/components/setup-banner";
import { AppShell } from "@/components/layout/app-shell";

export const dynamic = "force-dynamic";

export default async function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  if (!isSupabaseConfigured()) {
    return <SetupBanner />;
  }

  const { user, profile, accounts, categories } = await getCurrentUserContext();

  return (
    <AppShell
      userId={user.id}
      userEmail={user.email ?? ""}
      fullName={profile.full_name || user.email?.split("@")[0] || "User"}
      isSuperAdmin={profile.role === "super_admin"}
      currency={profile.currency}
      accounts={accounts}
      categories={categories}
    >
      {children}
    </AppShell>
  );
}

import type { Metadata } from "next";
import { getCurrentUserContext } from "@/lib/data";
import { SettingsView } from "@/components/settings/settings-view";
import type { TotpFactorSummary } from "@/components/settings/mfa-settings";

export const metadata: Metadata = {
  title: "Settings",
};

export default async function SettingsPage() {
  const { supabase, user, profile } = await getCurrentUserContext();
  const { data: factorsData } = await supabase.auth.mfa.listFactors();

  const totpFactors: TotpFactorSummary[] = (factorsData?.totp ?? []).map(
    (f) => ({
      id: f.id,
      friendly_name: f.friendly_name,
      status: f.status,
      created_at: f.created_at,
    })
  );

  return (
    <SettingsView
      profile={profile}
      email={user.email ?? ""}
      totpFactors={totpFactors}
    />
  );
}

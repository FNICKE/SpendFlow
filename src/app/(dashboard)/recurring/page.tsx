import type { Metadata } from "next";
import { format } from "date-fns";
import { getCurrentUserContext } from "@/lib/data";
import type { RecurringWithRelations } from "@/lib/types";
import { RecurringView } from "@/components/recurring/recurring-view";

export const metadata: Metadata = {
  title: "Recurring",
};

export default async function RecurringPage() {
  const { supabase, user, profile, accounts, categories } =
    await getCurrentUserContext();

  const { data } = await supabase
    .from("recurring_transactions")
    .select(
      "*, accounts(id, name, type), categories(id, name, color, icon, type)"
    )
    .eq("user_id", user.id)
    .order("is_active", { ascending: false })
    .order("next_run_date", { ascending: true });

  return (
    <RecurringView
      rules={(data ?? []) as unknown as RecurringWithRelations[]}
      accounts={accounts}
      categories={categories}
      currency={profile.currency}
      todayStr={format(new Date(), "yyyy-MM-dd")}
    />
  );
}

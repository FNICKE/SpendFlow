import type { Metadata } from "next";
import { getCurrentUserContext } from "@/lib/data";
import {
  AccountsView,
  type AccountWithBalance,
} from "@/components/accounts/accounts-view";

export const metadata: Metadata = {
  title: "Accounts",
};

export default async function AccountsPage() {
  const { supabase, user, profile, accounts } = await getCurrentUserContext();

  const { data: txRows } = await supabase
    .from("transactions")
    .select("account_id, type, amount")
    .eq("user_id", user.id);

  const deltaByAccount = new Map<string, number>();
  const countByAccount = new Map<string, number>();

  for (const row of txRows ?? []) {
    const amt = Number(row.amount);
    const delta = row.type === "income" ? amt : -amt;
    deltaByAccount.set(
      row.account_id,
      (deltaByAccount.get(row.account_id) ?? 0) + delta
    );
    countByAccount.set(
      row.account_id,
      (countByAccount.get(row.account_id) ?? 0) + 1
    );
  }

  const enriched: AccountWithBalance[] = accounts.map((acc) => ({
    ...acc,
    current_balance:
      Number(acc.opening_balance) + (deltaByAccount.get(acc.id) ?? 0),
    transaction_count: countByAccount.get(acc.id) ?? 0,
  }));

  return <AccountsView accounts={enriched} currency={profile.currency} />;
}

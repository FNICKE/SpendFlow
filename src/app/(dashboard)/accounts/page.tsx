import type { Metadata } from "next";
import { getAccountBalancesMap, getCurrentUserContext } from "@/lib/data";
import type { TransferWithRelations } from "@/lib/types";
import {
  AccountsView,
  type AccountWithBalance,
} from "@/components/accounts/accounts-view";

export const metadata: Metadata = {
  title: "Accounts",
};

export default async function AccountsPage() {
  const { supabase, user, profile, accounts } = await getCurrentUserContext();

  const [balanceMap, transfersRes] = await Promise.all([
    getAccountBalancesMap(supabase),
    supabase
      .from("transfers")
      .select(
        "*, from_account:accounts!transfers_from_account_id_fkey(id, name, type), to_account:accounts!transfers_to_account_id_fkey(id, name, type)"
      )
      .eq("user_id", user.id)
      .order("transfer_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(20),
  ]);

  const transfers = (transfersRes.data ?? []) as unknown as TransferWithRelations[];

  const enriched: AccountWithBalance[] = accounts.map((acc) => {
    const stat = balanceMap.get(acc.id);
    return {
      ...acc,
      current_balance: stat?.current_balance ?? Number(acc.opening_balance),
      transaction_count: stat?.tx_count ?? 0,
    };
  });

  return (
    <AccountsView
      accounts={enriched}
      transfers={transfers}
      currency={profile.currency}
    />
  );
}

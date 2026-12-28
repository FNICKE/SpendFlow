import type { Metadata } from "next";
import { getCurrentUserContext } from "@/lib/data";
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

  const [txRes, transfersRes] = await Promise.all([
    supabase
      .from("transactions")
      .select("account_id, type, amount")
      .eq("user_id", user.id),
    supabase
      .from("transfers")
      .select(
        "*, from_account:accounts!transfers_from_account_id_fkey(id, name, type), to_account:accounts!transfers_to_account_id_fkey(id, name, type)"
      )
      .eq("user_id", user.id)
      .order("transfer_date", { ascending: false })
      .order("created_at", { ascending: false }),
  ]);

  const deltaByAccount = new Map<string, number>();
  const countByAccount = new Map<string, number>();

  for (const row of txRes.data ?? []) {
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

  const transfers = (transfersRes.data ?? []) as unknown as TransferWithRelations[];
  for (const tr of transfers) {
    const amt = Number(tr.amount);
    deltaByAccount.set(
      tr.from_account_id,
      (deltaByAccount.get(tr.from_account_id) ?? 0) - amt
    );
    deltaByAccount.set(
      tr.to_account_id,
      (deltaByAccount.get(tr.to_account_id) ?? 0) + amt
    );
  }

  const enriched: AccountWithBalance[] = accounts.map((acc) => ({
    ...acc,
    current_balance:
      Number(acc.opening_balance) + (deltaByAccount.get(acc.id) ?? 0),
    transaction_count: countByAccount.get(acc.id) ?? 0,
  }));

  return (
    <AccountsView
      accounts={enriched}
      transfers={transfers.slice(0, 20)}
      currency={profile.currency}
    />
  );
}

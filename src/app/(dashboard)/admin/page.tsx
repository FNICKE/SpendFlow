import type { Metadata } from "next";
import { requireSuperAdmin } from "@/lib/data";
import type { Profile } from "@/lib/types";
import {
  AdminView,
  type AdminAccountRow,
  type AdminBudgetRow,
  type AdminTransactionRow,
  type AdminUserSummary,
} from "@/components/admin/admin-view";

export const metadata: Metadata = {
  title: "Super Admin",
};

export default async function AdminPage() {
  const { supabase, profile } = await requireSuperAdmin();

  const [
    profilesRes,
    accountsRes,
    categoriesRes,
    transactionsRes,
    txCountRes,
    budgetsCountRes,
    budgetsRes,
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("*")
      .order("created_at", { ascending: false }),
    supabase.from("accounts").select("*").order("created_at", { ascending: false }),
    supabase.from("categories").select("id, name"),
    supabase
      .from("transactions")
      .select("*")
      .order("transaction_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(500),
    supabase.from("transactions").select("id", { count: "exact", head: true }),
    supabase.from("budgets").select("id", { count: "exact", head: true }),
    supabase.from("budgets").select("*").order("month", { ascending: false }),
  ]);

  const allProfiles = (profilesRes.data ?? []) as Profile[];
  const allAccounts = accountsRes.data ?? [];
  const allCategories = categoriesRes.data ?? [];
  const allTransactions = transactionsRes.data ?? [];
  const allBudgets = budgetsRes.data ?? [];

  const profileMap = new Map(allProfiles.map((p) => [p.id, p]));
  const accountMap = new Map(allAccounts.map((a) => [a.id, a]));
  const categoryMap = new Map(allCategories.map((c) => [c.id, c.name]));

  const summaryMap = new Map<string, AdminUserSummary>(
    allProfiles.map((p) => [
      p.id,
      {
        id: p.id,
        email: p.email,
        full_name: p.full_name,
        role: p.role,
        currency: p.currency,
        created_at: p.created_at,
        accountCount: 0,
        budgetCount: 0,
        transactionCount: 0,
        totalIncome: 0,
        totalExpense: 0,
      },
    ])
  );

  for (const acc of allAccounts) {
    const s = summaryMap.get(acc.user_id);
    if (s) s.accountCount += 1;
  }
  for (const b of allBudgets) {
    const s = summaryMap.get(b.user_id);
    if (s) s.budgetCount += 1;
  }
  for (const tx of allTransactions) {
    const s = summaryMap.get(tx.user_id);
    if (!s) continue;
    s.transactionCount += 1;
    if (tx.type === "income") s.totalIncome += Number(tx.amount);
    else s.totalExpense += Number(tx.amount);
  }

  const txRows: AdminTransactionRow[] = allTransactions.map((tx) => {
    const owner = profileMap.get(tx.user_id);
    return {
      id: tx.id,
      user_id: tx.user_id,
      ownerName: owner?.full_name || owner?.email || "User",
      ownerEmail: owner?.email || "",
      ownerCurrency: owner?.currency || "INR",
      transaction_date: tx.transaction_date,
      type: tx.type,
      amount: Number(tx.amount),
      description: tx.description,
      receipt_path: tx.receipt_path,
      categoryName: tx.category_id
        ? (categoryMap.get(tx.category_id) ?? "Uncategorized")
        : "Uncategorized",
      accountName: accountMap.get(tx.account_id)?.name ?? "Account",
    };
  });

  const accountRows: AdminAccountRow[] = allAccounts.map((acc) => {
    const owner = profileMap.get(acc.user_id);
    return {
      id: acc.id,
      user_id: acc.user_id,
      ownerName: owner?.full_name || owner?.email || "User",
      ownerCurrency: owner?.currency || "INR",
      name: acc.name,
      type: acc.type,
      opening_balance: Number(acc.opening_balance),
    };
  });

  const budgetRows: AdminBudgetRow[] = allBudgets.map((b) => {
    const owner = profileMap.get(b.user_id);
    return {
      id: b.id,
      user_id: b.user_id,
      ownerName: owner?.full_name || owner?.email || "User",
      ownerCurrency: owner?.currency || "INR",
      categoryName: categoryMap.get(b.category_id) ?? "Category",
      month: b.month,
      amount_limit: Number(b.amount_limit),
    };
  });

  return (
    <AdminView
      users={Array.from(summaryMap.values())}
      transactions={txRows}
      accounts={accountRows}
      budgets={budgetRows}
      totalTransactionCount={txCountRes.count ?? txRows.length}
      totalBudgetCount={budgetsCountRes.count ?? budgetRows.length}
      displayCurrency={profile.currency}
    />
  );
}

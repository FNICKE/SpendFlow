import type { Metadata } from "next";
import { getCurrentUserContext } from "@/lib/data";
import type { Budget, BudgetWithProgress } from "@/lib/types";
import { getMonthRange } from "@/lib/utils";
import { BudgetsView } from "@/components/budgets/budgets-view";

export const metadata: Metadata = {
  title: "Budgets",
};

export default async function BudgetsPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const params = await searchParams;
  const { supabase, user, profile, categories } = await getCurrentUserContext();
  const { monthKey, budgetMonth, monthStart, monthEnd, label } = getMonthRange(
    params.month,
    profile.month_start_day ?? 1
  );

  const [budgetsRes, expensesRes] = await Promise.all([
    supabase
      .from("budgets")
      .select("*")
      .eq("user_id", user.id)
      .eq("month", budgetMonth),
    supabase
      .from("transactions")
      .select("category_id, amount")
      .eq("user_id", user.id)
      .eq("type", "expense")
      .gte("transaction_date", monthStart)
      .lte("transaction_date", monthEnd),
  ]);

  const spentByCategory = new Map<string, number>();
  for (const row of expensesRes.data ?? []) {
    if (!row.category_id) continue;
    spentByCategory.set(
      row.category_id,
      (spentByCategory.get(row.category_id) ?? 0) + Number(row.amount)
    );
  }

  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const budgets: BudgetWithProgress[] = ((budgetsRes.data ?? []) as Budget[])
    .map((b) => {
      const limit = Number(b.amount_limit);
      const spent = spentByCategory.get(b.category_id) ?? 0;
      const remaining = limit - spent;
      const percentage = limit > 0 ? (spent / limit) * 100 : 0;
      return {
        ...b,
        category: categoryMap.get(b.category_id) ?? null,
        spent,
        remaining,
        percentage,
      };
    })
    .sort((a, b) => b.percentage - a.percentage);

  const expenseCategories = categories.filter((c) => c.type === "expense");

  return (
    <BudgetsView
      monthKey={monthKey}
      monthLabel={label}
      budgets={budgets}
      expenseCategories={expenseCategories}
      currency={profile.currency}
    />
  );
}

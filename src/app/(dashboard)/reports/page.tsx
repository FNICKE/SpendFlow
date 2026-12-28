import type { Metadata } from "next";
import { format, parseISO } from "date-fns";
import { getCurrentUserContext } from "@/lib/data";
import { getMonthKey, getRecentMonthKeys } from "@/lib/utils";
import {
  ReportsView,
  type ReportMonthPoint,
  type TopCategoryItem,
} from "@/components/reports/reports-view";

export const metadata: Metadata = {
  title: "Reports",
};

export default async function ReportsPage() {
  const { supabase, user, profile, categories } = await getCurrentUserContext();
  const currentMonth = getMonthKey();
  const monthKeys = getRecentMonthKeys(currentMonth, 12);
  const startDate = `${monthKeys[0]}-01`;

  const { data: txRows } = await supabase
    .from("transactions")
    .select("type, amount, transaction_date, category_id")
    .eq("user_id", user.id)
    .gte("transaction_date", startDate);

  const monthMap = new Map<string, { income: number; expense: number }>();
  for (const key of monthKeys) {
    monthMap.set(key, { income: 0, expense: 0 });
  }

  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const spendByCat = new Map<string, { name: string; color: string; amount: number }>();

  let totalIncome = 0;
  let totalExpense = 0;

  for (const row of txRows ?? []) {
    const amt = Number(row.amount);
    const mKey = row.transaction_date.slice(0, 7);
    const bucket = monthMap.get(mKey);
    if (bucket) {
      if (row.type === "income") bucket.income += amt;
      else bucket.expense += amt;
    }

    if (row.type === "income") {
      totalIncome += amt;
    } else {
      totalExpense += amt;
      const cat = row.category_id ? categoryMap.get(row.category_id) : null;
      const catKey = row.category_id ?? "uncategorized";
      const prev = spendByCat.get(catKey) ?? {
        name: cat?.name ?? "Uncategorized",
        color: cat?.color ?? "#94a3b8",
        amount: 0,
      };
      prev.amount += amt;
      spendByCat.set(catKey, prev);
    }
  }

  const monthlyPoints: ReportMonthPoint[] = monthKeys.map((key) => {
    const b = monthMap.get(key) ?? { income: 0, expense: 0 };
    return {
      month: format(parseISO(`${key}-01`), "MMM yy"),
      income: Number(b.income.toFixed(2)),
      expense: Number(b.expense.toFixed(2)),
      savings: Number((b.income - b.expense).toFixed(2)),
    };
  });

  const topCategories: TopCategoryItem[] = Array.from(spendByCat.values())
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 8)
    .map((item) => ({
      ...item,
      share: totalExpense > 0 ? (item.amount / totalExpense) * 100 : 0,
    }));

  const activeMonths = monthlyPoints.filter(
    (p) => p.income > 0 || p.expense > 0
  ).length;
  const savings = totalIncome - totalExpense;
  const savingsRate = totalIncome > 0 ? (savings / totalIncome) * 100 : 0;

  return (
    <ReportsView
      monthlyPoints={monthlyPoints}
      topCategories={topCategories}
      totals={{
        income: totalIncome,
        expense: totalExpense,
        savings,
        avgMonthlyExpense: activeMonths > 0 ? totalExpense / activeMonths : 0,
        savingsRate,
      }}
      currency={profile.currency}
    />
  );
}

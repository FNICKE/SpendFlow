import type { Metadata } from "next";
import { format, parseISO } from "date-fns";
import { getCurrentUserContext } from "@/lib/data";
import { getCycleKeyForDate, getMonthRange, getRecentMonthKeys } from "@/lib/utils";
import {
  ReportsView,
  type ReportMonthPoint,
  type TopCategoryItem,
} from "@/components/reports/reports-view";

export const metadata: Metadata = {
  title: "Reports",
};

export default async function ReportsPage() {
  const { supabase, profile, categories } = await getCurrentUserContext();
  const cycleStartDay = profile.month_start_day ?? 1;
  const currentMonth = getCycleKeyForDate(new Date(), cycleStartDay);
  const monthKeys = getRecentMonthKeys(currentMonth, 12);
  const startDate = getMonthRange(monthKeys[0], cycleStartDay).monthStart;
  const endDate = getMonthRange(currentMonth, cycleStartDay).monthEnd;

  const { data: rows } = await supabase.rpc("get_monthly_totals", {
    p_start: startDate,
    p_end: endDate,
    p_cycle_start_day: cycleStartDay,
  });

  const monthMap = new Map<string, { income: number; expense: number }>();
  for (const key of monthKeys) {
    monthMap.set(key, { income: 0, expense: 0 });
  }

  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const spendByCat = new Map<string, { name: string; color: string; amount: number }>();

  let totalIncome = 0;
  let totalExpense = 0;

  for (const row of (rows ?? []) as {
    cycle_key: string;
    category_id: string | null;
    type: "income" | "expense";
    total_amount: number | string;
  }[]) {
    const amt = Number(row.total_amount);
    const bucket = monthMap.get(row.cycle_key);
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

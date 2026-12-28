import type { Metadata } from "next";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Percent,
  PiggyBank,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { getCurrentUserContext } from "@/lib/data";
import type { TransactionWithRelations } from "@/lib/types";
import {
  cn,
  formatCurrency,
  formatDate,
  getMonthRange,
  getRecentMonthKeys,
} from "@/lib/utils";
import { Badge, Card, EmptyState } from "@/components/ui/primitives";
import { CategoryIcon } from "@/components/category-icon";
import { MonthSwitcher } from "@/components/layout/month-switcher";
import {
  CashflowChart,
  CategoryPieChart,
  type CategorySlice,
  type MonthlyCashflowPoint,
} from "@/components/dashboard/charts";

export const metadata: Metadata = {
  title: "Dashboard",
};

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ month?: string }>;
}) {
  const params = await searchParams;
  const { monthKey, monthStart, monthEnd, label } = getMonthRange(params.month);
  const trendMonths = getRecentMonthKeys(monthKey, 6);
  const trendStart = `${trendMonths[0]}-01`;

  const { supabase, user, profile, accounts, categories } =
    await getCurrentUserContext();

  const [trendTxRes, monthTxRes, budgetsRes] = await Promise.all([
    supabase
      .from("transactions")
      .select("type, amount, transaction_date")
      .eq("user_id", user.id)
      .gte("transaction_date", trendStart)
      .lte("transaction_date", monthEnd),
    supabase
      .from("transactions")
      .select(
        "*, accounts(id, name, type), categories(id, name, color, icon, type)"
      )
      .eq("user_id", user.id)
      .gte("transaction_date", monthStart)
      .lte("transaction_date", monthEnd)
      .order("transaction_date", { ascending: false })
      .order("created_at", { ascending: false }),
    supabase
      .from("budgets")
      .select("*")
      .eq("user_id", user.id)
      .eq("month", monthStart),
  ]);

  const monthTransactions = (monthTxRes.data ?? []) as unknown as TransactionWithRelations[];
  const trendTransactions = trendTxRes.data ?? [];
  const budgets = budgetsRes.data ?? [];

  // Summary KPIs
  let totalIncome = 0;
  let totalExpense = 0;
  const expenseByCategory = new Map<string, { name: string; color: string; value: number }>();

  for (const tx of monthTransactions) {
    const amt = Number(tx.amount);
    if (tx.type === "income") {
      totalIncome += amt;
    } else {
      totalExpense += amt;
      const key = tx.category_id ?? "uncategorized";
      const prev = expenseByCategory.get(key) ?? {
        name: tx.categories?.name ?? "Uncategorized",
        color: tx.categories?.color ?? "#94a3b8",
        value: 0,
      };
      prev.value += amt;
      expenseByCategory.set(key, prev);
    }
  }

  const netBalance = totalIncome - totalExpense;
  const savingsRate =
    totalIncome > 0 ? Math.max(-100, ((totalIncome - totalExpense) / totalIncome) * 100) : 0;

  // Cashflow trend points
  const trendMap = new Map<string, { income: number; expense: number }>();
  for (const key of trendMonths) trendMap.set(key, { income: 0, expense: 0 });
  for (const tx of trendTransactions) {
    const mKey = tx.transaction_date.slice(0, 7);
    const bucket = trendMap.get(mKey);
    if (!bucket) continue;
    if (tx.type === "income") bucket.income += Number(tx.amount);
    else bucket.expense += Number(tx.amount);
  }
  const cashflowData: MonthlyCashflowPoint[] = trendMonths.map((key) => {
    const bucket = trendMap.get(key) ?? { income: 0, expense: 0 };
    return {
      month: format(parseISO(`${key}-01`), "MMM yy"),
      income: Number(bucket.income.toFixed(2)),
      expense: Number(bucket.expense.toFixed(2)),
    };
  });

  // Category pie chart data
  const categoryData: CategorySlice[] = Array.from(expenseByCategory.values()).sort(
    (a, b) => b.value - a.value
  );

  // Budgets progress
  const categoryMap = new Map(categories.map((c) => [c.id, c]));
  const budgetItems = budgets
    .map((b) => {
      const cat = categoryMap.get(b.category_id) ?? null;
      const spent = expenseByCategory.get(b.category_id)?.value ?? 0;
      const limit = Number(b.amount_limit);
      const pct = limit > 0 ? (spent / limit) * 100 : 0;
      return { id: b.id, category: cat, spent, limit, pct };
    })
    .sort((a, b) => b.pct - a.pct);

  const recentTransactions = monthTransactions.slice(0, 6);
  const currency = profile.currency;

  const kpis = [
    {
      label: "Total Income",
      value: formatCurrency(totalIncome, currency),
      icon: ArrowUpRight,
      tone: "text-emerald-600 bg-emerald-50 dark:bg-emerald-500/15 dark:text-emerald-400",
    },
    {
      label: "Total Expenses",
      value: formatCurrency(totalExpense, currency),
      icon: ArrowDownRight,
      tone: "text-rose-600 bg-rose-50 dark:bg-rose-500/15 dark:text-rose-400",
    },
    {
      label: "Net Balance",
      value: formatCurrency(netBalance, currency),
      icon: Wallet,
      tone:
        netBalance >= 0
          ? "text-indigo-600 bg-indigo-50 dark:bg-indigo-500/15 dark:text-indigo-400"
          : "text-rose-600 bg-rose-50 dark:bg-rose-500/15 dark:text-rose-400",
    },
    {
      label: "Savings Rate",
      value: `${savingsRate.toFixed(1)}%`,
      icon: Percent,
      tone: "text-amber-600 bg-amber-50 dark:bg-amber-500/15 dark:text-amber-400",
    },
  ];

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Dashboard
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            Financial overview for {label} across {accounts.length}{" "}
            {accounts.length === 1 ? "account" : "accounts"}.
          </p>
        </div>
        <MonthSwitcher monthKey={monthKey} />
      </div>

      {/* KPI cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {kpis.map(({ label: kpiLabel, value, icon: Icon, tone }) => (
          <Card key={kpiLabel} className="p-5">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium uppercase tracking-wide text-slate-500 dark:text-slate-400">
                {kpiLabel}
              </p>
              <span className={cn("flex h-9 w-9 items-center justify-center rounded-xl", tone)}>
                <Icon className="h-4.5 w-4.5" />
              </span>
            </div>
            <p className="mt-3 text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {value}
            </p>
          </Card>
        ))}
      </div>

      {/* Charts row */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold text-slate-900 dark:text-white">
                Cashflow Trend
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Income vs. expenses over the last 6 months
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-500">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                Income
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-rose-500" />
                Expense
              </span>
            </div>
          </div>
          <CashflowChart data={cashflowData} currency={currency} />
        </Card>

        <Card className="p-6 lg:col-span-5">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Spending by Category
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Where your money went in {label}
            </p>
          </div>
          <CategoryPieChart data={categoryData} currency={currency} />
        </Card>
      </div>

      {/* Bottom row: Recent transactions & Budgets */}
      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Recent Transactions
            </h2>
            <Link
              href="/transactions"
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
            >
              View all
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {recentTransactions.length === 0 ? (
            <EmptyState
              icon={<TrendingUp className="h-5 w-5" />}
              title="No transactions this month"
              description="Click 'Add transaction' to record your first income or expense."
            />
          ) : (
            <div className="divide-y divide-slate-100 dark:divide-slate-800">
              {recentTransactions.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-4 py-3 first:pt-0 last:pb-0"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white"
                      style={{
                        backgroundColor: tx.categories?.color ?? "#64748b",
                      }}
                    >
                      <CategoryIcon
                        name={tx.categories?.icon ?? "tag"}
                        className="h-4.5 w-4.5"
                      />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-slate-100">
                        {tx.description || tx.categories?.name || "Untitled"}
                      </p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {tx.categories?.name ?? "Uncategorized"} &middot;{" "}
                        {tx.accounts?.name ?? "Account"} &middot;{" "}
                        {formatDate(tx.transaction_date)}
                      </p>
                    </div>
                  </div>
                  <p
                    className={cn(
                      "shrink-0 text-sm font-semibold tabular-nums",
                      tx.type === "income"
                        ? "text-emerald-600 dark:text-emerald-400"
                        : "text-slate-900 dark:text-slate-100"
                    )}
                  >
                    {tx.type === "income" ? "+" : "-"}
                    {formatCurrency(Number(tx.amount), currency)}
                  </p>
                </div>
              ))}
            </div>
          )}
        </Card>

        <Card className="p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Monthly Budgets
            </h2>
            <Link
              href={`/budgets?month=${monthKey}`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-500 dark:text-indigo-400"
            >
              Manage
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          {budgetItems.length === 0 ? (
            <EmptyState
              icon={<PiggyBank className="h-5 w-5" />}
              title="No budgets set"
              description="Set category spending limits to get automatic overspend warnings."
              action={
                <Link
                  href={`/budgets?month=${monthKey}`}
                  className="inline-flex h-8 items-center rounded-lg bg-indigo-600 px-3 text-xs font-medium text-white hover:bg-indigo-700"
                >
                  Create a budget
                </Link>
              }
            />
          ) : (
            <div className="space-y-4">
              {budgetItems.slice(0, 5).map((item) => {
                const isOver = item.pct >= 100;
                const isWarn = item.pct >= 80 && item.pct < 100;
                return (
                  <div key={item.id} className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="flex items-center gap-2 font-medium text-slate-800 dark:text-slate-200 truncate">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{
                            backgroundColor: item.category?.color ?? "#6366f1",
                          }}
                        />
                        {item.category?.name ?? "Category"}
                        {(isOver || isWarn) && (
                          <Badge variant={isOver ? "expense" : "warning"}>
                            <AlertTriangle className="mr-1 h-3 w-3" />
                            {isOver ? "Exceeded" : "Near limit"}
                          </Badge>
                        )}
                      </span>
                      <span className="text-xs text-slate-500 shrink-0 tabular-nums">
                        {formatCurrency(item.spent, currency)} /{" "}
                        {formatCurrency(item.limit, currency)}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all",
                          isOver
                            ? "bg-rose-500"
                            : isWarn
                              ? "bg-amber-500"
                              : "bg-indigo-600"
                        )}
                        style={{ width: `${Math.min(100, item.pct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

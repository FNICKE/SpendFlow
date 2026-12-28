import type { Metadata } from "next";
import Link from "next/link";
import { format, parseISO } from "date-fns";
import {
  AlertTriangle,
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Banknote,
  CreditCard,
  Landmark,
  Percent,
  PiggyBank,
  Smartphone,
  TrendingUp,
  Wallet,
} from "lucide-react";
import { getCurrentUserContext } from "@/lib/data";
import { ACCOUNT_TYPES } from "@/lib/constants";
import type { AccountType, TransactionWithRelations } from "@/lib/types";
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

const ACCOUNT_ICON: Record<AccountType, typeof Landmark> = {
  bank: Landmark,
  cash: Banknote,
  credit_card: CreditCard,
  wallet: Smartphone,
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

  const [trendTxRes, monthTxRes, budgetsRes, allTxRes, transfersRes] =
    await Promise.all([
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
      supabase
        .from("transactions")
        .select("account_id, type, amount")
        .eq("user_id", user.id),
      supabase
        .from("transfers")
        .select("from_account_id, to_account_id, amount")
        .eq("user_id", user.id),
    ]);

  const monthTransactions = (monthTxRes.data ?? []) as unknown as TransactionWithRelations[];
  const trendTransactions = trendTxRes.data ?? [];
  const budgets = budgetsRes.data ?? [];

  // Live account balances (opening balance + all transactions + internal transfers)
  const deltaByAccount = new Map<string, number>();
  for (const row of allTxRes.data ?? []) {
    const amt = Number(row.amount);
    const delta = row.type === "income" ? amt : -amt;
    deltaByAccount.set(
      row.account_id,
      (deltaByAccount.get(row.account_id) ?? 0) + delta
    );
  }
  for (const tr of transfersRes.data ?? []) {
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
  const accountBalances = accounts.map((acc) => ({
    ...acc,
    current_balance:
      Number(acc.opening_balance) + (deltaByAccount.get(acc.id) ?? 0),
  }));
  const totalAccountBalance = accountBalances.reduce(
    (sum, acc) => sum + acc.current_balance,
    0
  );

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
        color: tx.categories?.color ?? "#8c968e",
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

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
            Dashboard
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Financial overview for {label} across {accounts.length}{" "}
            {accounts.length === 1 ? "account" : "accounts"}.
          </p>
        </div>
        <MonthSwitcher monthKey={monthKey} />
      </div>

      {/* KPI cards: Hero Total Account Balance + 3 monthly cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-12">
        <div className="editorial-hero relative min-w-0 overflow-hidden rounded-2xl p-5 sm:p-6 xl:col-span-4">
          <div className="pointer-events-none absolute -right-10 -top-10 h-36 w-36 rounded-full bg-white/10 blur-2xl" />
          <div className="flex items-center justify-between gap-2">
            <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.08em] text-[#c0d5ff]">
              Total Account Balance
            </p>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-white/15 text-white">
              <Wallet className="h-4.5 w-4.5" />
            </span>
          </div>
          <p className="mt-3 break-words text-2xl font-extrabold tracking-tight tabular-nums sm:text-[1.875rem]">
            {formatCurrency(totalAccountBalance, currency)}
          </p>
          <span className="mt-3 inline-flex max-w-full flex-wrap items-center rounded-full bg-white/15 px-2.5 py-0.5 text-xs font-semibold text-white tabular-nums">
            {label} net: {netBalance >= 0 ? "+" : ""}
            {formatCurrency(netBalance, currency)}
          </span>
        </div>

        <Card className="min-w-0 p-5 xl:col-span-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
              Total Income
            </p>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-income-soft text-income">
              <ArrowUpRight className="h-4.5 w-4.5" />
            </span>
          </div>
          <p className="mt-3 break-words text-xl font-extrabold tracking-tight text-foreground tabular-nums sm:text-2xl">
            {formatCurrency(totalIncome, currency)}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            Recorded inflows this month
          </p>
        </Card>

        <Card className="min-w-0 p-5 xl:col-span-3">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
              Total Expenses
            </p>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-expense-soft text-expense">
              <ArrowDownRight className="h-4.5 w-4.5" />
            </span>
          </div>
          <p className="mt-3 break-words text-xl font-extrabold tracking-tight text-foreground tabular-nums sm:text-2xl">
            {formatCurrency(totalExpense, currency)}
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            Across {categoryData.length}{" "}
            {categoryData.length === 1 ? "category" : "categories"}
          </p>
        </Card>

        <Card className="min-w-0 p-5 xl:col-span-2">
          <div className="flex items-center justify-between gap-2">
            <p className="text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
              Savings
            </p>
            <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-warning-soft text-warning">
              <Percent className="h-4 w-4" />
            </span>
          </div>
          <p className="mt-3 text-xl font-extrabold tracking-tight text-foreground tabular-nums sm:text-2xl">
            {savingsRate.toFixed(1)}%
          </p>
          <p className="mt-2 text-xs text-muted-foreground">
            Savings rate
          </p>
        </Card>
      </div>

      {/* Accounts & Balances strip */}
      <Card className="p-5 sm:p-6">
        <div className="mb-4 flex items-center justify-between gap-2">
          <div>
            <h2 className="text-base font-bold tracking-tight text-foreground">
              Accounts &amp; Balances
            </h2>
            <p className="text-xs text-muted-foreground">
              Live money across your {accountBalances.length}{" "}
              {accountBalances.length === 1 ? "account" : "accounts"} (includes transfers)
            </p>
          </div>
          <Link
            href="/accounts"
            className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary-hover"
          >
            Manage
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {accountBalances.length === 0 ? (
          <EmptyState
            icon={<Wallet className="h-5 w-5" />}
            title="No accounts yet"
            description="Create a bank account, cash wallet, or credit card to track your balance."
            action={
              <Link
                href="/accounts"
                className="inline-flex h-9 items-center rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary-hover"
              >
                Add account
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {accountBalances.map((acc) => {
              const Icon = ACCOUNT_ICON[acc.type] ?? Wallet;
              const typeLabel =
                ACCOUNT_TYPES.find((t) => t.value === acc.type)?.label ??
                acc.type;
              return (
                <Link
                  key={acc.id}
                  href="/accounts"
                  className="group flex min-w-0 flex-wrap items-center justify-between gap-2.5 rounded-xl border border-border bg-muted/40 p-3.5 transition hover:border-border-strong hover:bg-muted"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary-soft text-primary-soft-fg">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {acc.name}
                      </p>
                      <p className="truncate text-[0.6875rem] text-muted-foreground">
                        {typeLabel}
                      </p>
                    </div>
                  </div>
                  <p
                    className={cn(
                      "shrink-0 text-sm font-bold tabular-nums",
                      acc.current_balance >= 0
                        ? "text-foreground"
                        : "text-expense"
                    )}
                  >
                    {formatCurrency(acc.current_balance, currency)}
                  </p>
                </Link>
              );
            })}
          </div>
        )}
      </Card>

      {/* Charts row */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="min-w-0 p-4 sm:p-6 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-bold tracking-tight text-foreground">
                Cashflow Trend
              </h2>
              <p className="text-xs text-muted-foreground">
                Income vs. expenses over the last 6 months
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs font-medium text-muted-foreground">
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--chart-income)]" />
                Income
              </span>
              <span className="flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-[var(--chart-expense)]" />
                Expense
              </span>
            </div>
          </div>
          <CashflowChart data={cashflowData} currency={currency} />
        </Card>

        <Card className="min-w-0 p-4 sm:p-6 lg:col-span-5">
          <div className="mb-4">
            <h2 className="text-base font-bold tracking-tight text-foreground">
              Spending by Category
            </h2>
            <p className="text-xs text-muted-foreground">
              Where your money went in {label}
            </p>
          </div>
          <CategoryPieChart data={categoryData} currency={currency} />
        </Card>
      </div>

      {/* Bottom row: Recent transactions & Budgets */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="min-w-0 p-4 sm:p-6 lg:col-span-7">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold tracking-tight text-foreground">
              Recent Transactions
            </h2>
            <Link
              href="/transactions"
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary-hover"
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
            <div className="divide-y divide-border">
              {recentTransactions.map((tx) => (
                <div
                  key={tx.id}
                  className="flex items-center justify-between gap-4 py-3.5 first:pt-0 last:pb-0"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <span
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white"
                      style={{
                        backgroundColor: tx.categories?.color ?? "#6b756e",
                      }}
                    >
                      <CategoryIcon
                        name={tx.categories?.icon ?? "tag"}
                        className="h-4.5 w-4.5"
                      />
                    </span>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-foreground">
                        {tx.description || tx.categories?.name || "Untitled"}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">
                        {tx.categories?.name ?? "Uncategorized"} &middot;{" "}
                        {tx.accounts?.name ?? "Account"} &middot;{" "}
                        {formatDate(tx.transaction_date)}
                      </p>
                    </div>
                  </div>
                  <p
                    className={cn(
                      "shrink-0 text-sm font-bold tabular-nums",
                      tx.type === "income" ? "text-income" : "text-foreground"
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

        <Card className="min-w-0 p-4 sm:p-6 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <h2 className="text-base font-bold tracking-tight text-foreground">
              Monthly Budgets
            </h2>
            <Link
              href={`/budgets?month=${monthKey}`}
              className="inline-flex items-center gap-1 text-xs font-semibold text-primary hover:text-primary-hover"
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
                  className="inline-flex h-9 items-center rounded-xl bg-primary px-4 text-xs font-semibold text-primary-foreground hover:bg-primary-hover"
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
                  <div key={item.id} className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-sm">
                      <span className="flex items-center gap-2 font-semibold text-foreground truncate">
                        <span
                          className="h-2.5 w-2.5 rounded-full shrink-0"
                          style={{
                            backgroundColor: item.category?.color ?? "#1f6b49",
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
                      <span className="text-xs text-muted-foreground shrink-0 tabular-nums">
                        {formatCurrency(item.spent, currency)} /{" "}
                        {formatCurrency(item.limit, currency)}
                      </span>
                    </div>
                    <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
                      <div
                        className={cn(
                          "h-full rounded-full transition-all",
                          isOver
                            ? "bg-expense"
                            : isWarn
                              ? "bg-warning"
                              : "bg-[var(--chart-income)]"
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

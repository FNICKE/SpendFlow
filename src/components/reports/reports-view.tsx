"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Printer, TrendingDown, TrendingUp, Wallet } from "lucide-react";
import type { CurrencyCode } from "@/lib/types";
import { cn, formatCompactCurrency, formatCurrency } from "@/lib/utils";
import { Button, Card } from "@/components/ui/primitives";

export interface ReportMonthPoint {
  month: string;
  income: number;
  expense: number;
  savings: number;
}

export interface TopCategoryItem {
  name: string;
  color: string;
  amount: number;
  share: number;
}

export function ReportsView({
  monthlyPoints,
  topCategories,
  totals,
  currency,
}: {
  monthlyPoints: ReportMonthPoint[];
  topCategories: TopCategoryItem[];
  totals: {
    income: number;
    expense: number;
    savings: number;
    avgMonthlyExpense: number;
    savingsRate: number;
  };
  currency: CurrencyCode;
}) {
  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Reports &amp; Insights
          </h1>
          <p className="mt-0.5 text-sm text-slate-500 dark:text-slate-400">
            12-month financial performance, savings trend, and top spending categories.
          </p>
        </div>

        <Button
          variant="outline"
          className="print:hidden"
          onClick={() => window.print()}
        >
          <Printer className="h-4 w-4" />
          Print / Save PDF
        </Button>
      </div>

      {/* KPIs */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
              12-Mo Income
            </span>
            <TrendingUp className="h-4 w-4 text-emerald-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {formatCurrency(totals.income, currency)}
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
              12-Mo Expenses
            </span>
            <TrendingDown className="h-4 w-4 text-rose-500" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {formatCurrency(totals.expense, currency)}
          </p>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
              Net Savings
            </span>
            <Wallet className="h-4 w-4 text-indigo-500" />
          </div>
          <p
            className={cn(
              "mt-2 text-2xl font-bold tabular-nums",
              totals.savings >= 0
                ? "text-emerald-600 dark:text-emerald-400"
                : "text-rose-600 dark:text-rose-400"
            )}
          >
            {formatCurrency(totals.savings, currency)}
          </p>
        </Card>

        <Card className="p-5">
          <span className="text-xs font-medium uppercase tracking-wide text-slate-500">
            Avg Monthly Spend
          </span>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-white tabular-nums">
            {formatCurrency(totals.avgMonthlyExpense, currency)}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            Savings rate: {totals.savingsRate.toFixed(1)}%
          </p>
        </Card>
      </div>

      {/* Net savings trend */}
      <Card className="p-6">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-slate-900 dark:text-white">
            Monthly Net Savings Trend
          </h2>
          <p className="text-xs text-slate-500">
            Income minus expenses for each of the last 12 months
          </p>
        </div>
        <div className="h-[280px] w-full">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={monthlyPoints}
              margin={{ top: 10, right: 10, left: -8, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="#e2e8f0"
                className="dark:opacity-20"
              />
              <XAxis
                dataKey="month"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#64748b", fontSize: 12 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: "#64748b", fontSize: 12 }}
                tickFormatter={(v) => formatCompactCurrency(Number(v), currency)}
              />
              <Tooltip
                contentStyle={{
                  borderRadius: "12px",
                  border: "1px solid #e2e8f0",
                  fontSize: "12px",
                }}
                formatter={(value) => formatCurrency(Number(value), currency)}
              />
              <Area
                type="monotone"
                dataKey="savings"
                name="Net Savings"
                stroke="#4f46e5"
                fill="rgba(79, 70, 229, 0.14)"
                strokeWidth={2.5}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid gap-6 lg:grid-cols-12">
        <Card className="p-6 lg:col-span-7">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Income vs. Expenses (12 Months)
            </h2>
          </div>
          <div className="h-[280px] w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={monthlyPoints}
                margin={{ top: 10, right: 10, left: -8, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="#e2e8f0"
                  className="dark:opacity-20"
                />
                <XAxis
                  dataKey="month"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#64748b", fontSize: 11 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "#64748b", fontSize: 12 }}
                  tickFormatter={(v) =>
                    formatCompactCurrency(Number(v), currency)
                  }
                />
                <Tooltip
                  contentStyle={{
                    borderRadius: "12px",
                    border: "1px solid #e2e8f0",
                    fontSize: "12px",
                  }}
                  formatter={(value) => formatCurrency(Number(value), currency)}
                />
                <Bar
                  dataKey="income"
                  name="Income"
                  fill="#10b981"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={20}
                />
                <Bar
                  dataKey="expense"
                  name="Expense"
                  fill="#f43f5e"
                  radius={[4, 4, 0, 0]}
                  maxBarSize={20}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="p-6 lg:col-span-5">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900 dark:text-white">
              Top Expense Categories
            </h2>
            <p className="text-xs text-slate-500">Last 12 months</p>
          </div>

          {topCategories.length === 0 ? (
            <div className="flex h-[240px] items-center justify-center text-sm text-slate-400">
              No expense data yet.
            </div>
          ) : (
            <div className="space-y-3.5">
              {topCategories.map((cat) => (
                <div key={cat.name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2 font-medium text-slate-800 dark:text-slate-200 truncate">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: cat.color }}
                      />
                      {cat.name}
                    </span>
                    <span className="text-xs text-slate-600 dark:text-slate-300 tabular-nums shrink-0">
                      {formatCurrency(cat.amount, currency)}{" "}
                      <span className="text-slate-400">
                        ({cat.share.toFixed(1)}%)
                      </span>
                    </span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className="h-full rounded-full"
                      style={{
                        width: `${Math.min(100, cat.share)}%`,
                        backgroundColor: cat.color,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

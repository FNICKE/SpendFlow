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

const TOOLTIP_STYLE = {
  borderRadius: "14px",
  border: "1px solid var(--border)",
  backgroundColor: "var(--card)",
  color: "var(--foreground)",
  boxShadow: "0 12px 24px -8px rgba(0, 0, 0, 0.16)",
  fontSize: "12px",
};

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
          <h1 className="text-2xl font-extrabold tracking-tight text-foreground sm:text-3xl">
            Reports &amp; Insights
          </h1>
          <p className="mt-1 text-sm text-muted-foreground">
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
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="editorial-hero min-w-0 rounded-2xl p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-[#c0d5ff]">
              Net Savings (12 Mo)
            </span>
            <Wallet className="h-4 w-4 shrink-0 text-white" />
          </div>
          <p className="mt-3 break-words text-xl font-extrabold tabular-nums sm:text-2xl">
            {formatCurrency(totals.savings, currency)}
          </p>
          <p className="mt-1 text-xs text-[#d5e2ff]">
            Savings rate: {totals.savingsRate.toFixed(1)}%
          </p>
        </div>

        <Card className="min-w-0 p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
              12-Mo Income
            </span>
            <TrendingUp className="h-4 w-4 shrink-0 text-income" />
          </div>
          <p className="mt-3 break-words text-xl font-extrabold text-foreground tabular-nums sm:text-2xl">
            {formatCurrency(totals.income, currency)}
          </p>
        </Card>

        <Card className="min-w-0 p-5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
              12-Mo Expenses
            </span>
            <TrendingDown className="h-4 w-4 shrink-0 text-expense" />
          </div>
          <p className="mt-3 break-words text-xl font-extrabold text-foreground tabular-nums sm:text-2xl">
            {formatCurrency(totals.expense, currency)}
          </p>
        </Card>

        <Card className="min-w-0 p-5">
          <span className="text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
            Avg Monthly Spend
          </span>
          <p
            className={cn(
              "mt-3 break-words text-xl font-extrabold text-foreground tabular-nums sm:text-2xl"
            )}
          >
            {formatCurrency(totals.avgMonthlyExpense, currency)}
          </p>
          <p className="mt-1 text-xs text-muted-foreground">
            Across active months
          </p>
        </Card>
      </div>

      {/* Net savings trend */}
      <Card className="min-w-0 p-4 sm:p-6">
        <div className="mb-4">
          <h2 className="text-base font-bold tracking-tight text-foreground">
            Monthly Net Savings Trend
          </h2>
          <p className="text-xs text-muted-foreground">
            Income minus expenses for each of the last 12 months
          </p>
        </div>
        <div className="h-[14rem] w-full sm:h-[17.5rem]">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart
              data={monthlyPoints}
              margin={{ top: 10, right: 10, left: -8, bottom: 0 }}
            >
              <CartesianGrid
                strokeDasharray="3 3"
                vertical={false}
                stroke="var(--chart-grid)"
              />
              <XAxis
                dataKey="month"
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--chart-tick)", fontSize: 12 }}
              />
              <YAxis
                axisLine={false}
                tickLine={false}
                tick={{ fill: "var(--chart-tick)", fontSize: 12 }}
                tickFormatter={(v) => formatCompactCurrency(Number(v), currency)}
              />
              <Tooltip
                contentStyle={TOOLTIP_STYLE}
                itemStyle={{ color: "var(--foreground)" }}
                labelStyle={{ color: "var(--muted-foreground)", fontWeight: 600 }}
                formatter={(value) => formatCurrency(Number(value), currency)}
              />
              <Area
                type="monotone"
                dataKey="savings"
                name="Net Savings"
                stroke="var(--chart-savings)"
                fill="var(--primary-soft)"
                strokeWidth={2.5}
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </Card>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        <Card className="min-w-0 p-4 sm:p-6 lg:col-span-7">
          <div className="mb-4">
            <h2 className="text-base font-bold tracking-tight text-foreground">
              Income vs. Expenses (12 Months)
            </h2>
          </div>
          <div className="h-[14rem] w-full sm:h-[17.5rem]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={monthlyPoints}
                margin={{ top: 10, right: 10, left: -8, bottom: 0 }}
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="var(--chart-grid)"
                />
                <XAxis
                  dataKey="month"
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--chart-tick)", fontSize: 11 }}
                />
                <YAxis
                  axisLine={false}
                  tickLine={false}
                  tick={{ fill: "var(--chart-tick)", fontSize: 12 }}
                  tickFormatter={(v) =>
                    formatCompactCurrency(Number(v), currency)
                  }
                />
                <Tooltip
                  cursor={{ fill: "var(--primary-soft)" }}
                  contentStyle={TOOLTIP_STYLE}
                  itemStyle={{ color: "var(--foreground)" }}
                  labelStyle={{ color: "var(--muted-foreground)", fontWeight: 600 }}
                  formatter={(value) => formatCurrency(Number(value), currency)}
                />
                <Bar
                  dataKey="income"
                  name="Income"
                  fill="var(--chart-income)"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={20}
                />
                <Bar
                  dataKey="expense"
                  name="Expense"
                  fill="var(--chart-expense)"
                  radius={[5, 5, 0, 0]}
                  maxBarSize={20}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Card>

        <Card className="min-w-0 p-4 sm:p-6 lg:col-span-5">
          <div className="mb-4">
            <h2 className="text-base font-bold tracking-tight text-foreground">
              Top Expense Categories
            </h2>
            <p className="text-xs text-muted-foreground">Last 12 months</p>
          </div>

          {topCategories.length === 0 ? (
            <div className="flex h-[15rem] items-center justify-center text-sm text-muted-foreground">
              No expense data yet.
            </div>
          ) : (
            <div className="space-y-3.5">
              {topCategories.map((cat) => (
                <div key={cat.name} className="space-y-1.5">
                  <div className="flex items-center justify-between text-sm">
                    <span className="flex items-center gap-2 font-semibold text-foreground truncate">
                      <span
                        className="h-2.5 w-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: cat.color }}
                      />
                      {cat.name}
                    </span>
                    <span className="text-xs text-foreground/85 tabular-nums shrink-0">
                      {formatCurrency(cat.amount, currency)}{" "}
                      <span className="text-muted-foreground">
                        ({cat.share.toFixed(1)}%)
                      </span>
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-muted">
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

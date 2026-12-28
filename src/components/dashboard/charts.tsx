"use client";

import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import type { CurrencyCode } from "@/lib/types";
import { formatCompactCurrency, formatCurrency } from "@/lib/utils";

export interface MonthlyCashflowPoint {
  month: string;
  income: number;
  expense: number;
}

export interface CategorySlice {
  name: string;
  value: number;
  color: string;
}

const TOOLTIP_STYLE = {
  borderRadius: "14px",
  border: "1px solid var(--border)",
  backgroundColor: "var(--card)",
  color: "var(--foreground)",
  boxShadow: "0 12px 24px -8px rgba(0, 0, 0, 0.16)",
  fontSize: "12px",
};

export function CashflowChart({
  data,
  currency,
}: {
  data: MonthlyCashflowPoint[];
  currency: CurrencyCode;
}) {
  return (
    <div className="h-[15rem] w-full sm:h-[18.125rem]">
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 10, left: -8, bottom: 0 }}>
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
            radius={[6, 6, 0, 0]}
            maxBarSize={26}
          />
          <Bar
            dataKey="expense"
            name="Expense"
            fill="var(--chart-expense)"
            radius={[6, 6, 0, 0]}
            maxBarSize={26}
          />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

export function CategoryPieChart({
  data,
  currency,
}: {
  data: CategorySlice[];
  currency: CurrencyCode;
}) {
  const total = data.reduce((sum, item) => sum + item.value, 0);

  if (data.length === 0 || total <= 0) {
    return (
      <div className="flex h-[15rem] items-center justify-center text-sm text-muted-foreground sm:h-[18.125rem]">
        No expenses recorded for this month yet.
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-4 sm:flex-row sm:items-center lg:flex-col xl:flex-row">
      <div className="relative mx-auto h-[13rem] w-[13rem] shrink-0 sm:mx-0 sm:h-[13.5rem] sm:w-[13.5rem]">
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="name"
              innerRadius={62}
              outerRadius={90}
              paddingAngle={3}
              strokeWidth={0}
            >
              {data.map((entry) => (
                <Cell key={entry.name} fill={entry.color} />
              ))}
            </Pie>
            <Tooltip
              contentStyle={TOOLTIP_STYLE}
              itemStyle={{ color: "var(--foreground)" }}
              formatter={(value) => formatCurrency(Number(value), currency)}
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[0.625rem] font-semibold uppercase tracking-[0.08em] text-muted-foreground">
            Spent
          </span>
          <span className="mt-0.5 text-sm font-extrabold text-foreground tabular-nums">
            {formatCompactCurrency(total, currency)}
          </span>
        </div>
      </div>

      <div className="w-full flex-1 space-y-2.5 max-h-[14.5rem] overflow-y-auto pr-1">
        {data.map((item) => {
          const pct = ((item.value / total) * 100).toFixed(1);
          return (
            <div key={item.name} className="flex items-center justify-between gap-3 text-sm">
              <div className="flex items-center gap-2 min-w-0">
                <span
                  className="h-2.5 w-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: item.color }}
                />
                <span className="truncate text-foreground/85">
                  {item.name}
                </span>
              </div>
              <div className="text-right shrink-0 tabular-nums">
                <span className="font-semibold text-foreground">
                  {formatCurrency(item.value, currency)}
                </span>
                <span className="ml-1.5 text-xs text-muted-foreground">{pct}%</span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

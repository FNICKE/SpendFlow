import React, { useCallback, useEffect, useMemo, useState } from "react";
import { RefreshControl, ScrollView, Text, View } from "react-native";
import { format, parseISO } from "date-fns";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/auth-provider";
import {
  formatCompactCurrency,
  formatCurrency,
  getCycleKeyForDate,
  getMonthRange,
  getRecentMonthKeys,
} from "@/lib/format";
import { FONT } from "@/constants/theme";
import {
  Card,
  CenteredColumn,
  ErrorBanner,
  HeroCard,
  LoadingState,
  ProgressBar,
} from "@/components/primitives";

export default function ReportsScreen() {
  const { profile, categories, colors } = useAuth();
  const currency = profile?.currency ?? "INR";
  const cycleStartDay = profile?.month_start_day ?? 1;

  const [rows, setRows] = useState<
    {
      cycle_key: string;
      category_id: string | null;
      type: "income" | "expense";
      total_amount: number;
    }[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const monthKeys = useMemo(() => {
    const current = getCycleKeyForDate(new Date(), cycleStartDay);
    return getRecentMonthKeys(current, 12);
  }, [cycleStartDay]);

  const loadReports = useCallback(async () => {
    setError(null);
    const startDate = getMonthRange(monthKeys[0], cycleStartDay).monthStart;
    const endDate = getMonthRange(
      monthKeys[monthKeys.length - 1],
      cycleStartDay
    ).monthEnd;
    const { data, error: rErr } = await supabase.rpc("get_monthly_totals", {
      p_start: startDate,
      p_end: endDate,
      p_cycle_start_day: cycleStartDay,
    });
    if (rErr) setError(rErr.message);
    setRows(
      ((data ?? []) as {
        cycle_key: string;
        category_id: string | null;
        type: "income" | "expense";
        total_amount: number | string;
      }[]).map((r) => ({
        ...r,
        total_amount: Number(r.total_amount ?? 0),
      }))
    );
    setLoading(false);
  }, [monthKeys, cycleStartDay]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadReports();
    setRefreshing(false);
  };

  const summary = useMemo(() => {
    const monthMap = new Map<string, { income: number; expense: number }>();
    for (const k of monthKeys) monthMap.set(k, { income: 0, expense: 0 });
    const catById = new Map(categories.map((c) => [c.id, c]));
    const spendByCat = new Map<
      string,
      { name: string; color: string; amount: number }
    >();
    let totalIncome = 0;
    let totalExpense = 0;

    for (const r of rows) {
      const b = monthMap.get(r.cycle_key);
      if (b) {
        if (r.type === "income") b.income += r.total_amount;
        else b.expense += r.total_amount;
      }
      if (r.type === "income") {
        totalIncome += r.total_amount;
      } else {
        totalExpense += r.total_amount;
        const cat = r.category_id ? catById.get(r.category_id) : null;
        const key = r.category_id ?? "uncategorized";
        const prev = spendByCat.get(key) ?? {
          name: cat?.name ?? "Uncategorized",
          color: cat?.color ?? "#94a3b8",
          amount: 0,
        };
        prev.amount += r.total_amount;
        spendByCat.set(key, prev);
      }
    }

    const monthly = monthKeys.map((k) => {
      const b = monthMap.get(k) ?? { income: 0, expense: 0 };
      return {
        key: k,
        label: format(parseISO(`${k}-01`), "MMM yy"),
        income: b.income,
        expense: b.expense,
        savings: b.income - b.expense,
      };
    });

    const activeMonths = monthly.filter(
      (m) => m.income > 0 || m.expense > 0
    ).length;
    const savings = totalIncome - totalExpense;
    const savingsRate = totalIncome > 0 ? (savings / totalIncome) * 100 : 0;
    const avgExpense = activeMonths > 0 ? totalExpense / activeMonths : 0;

    const topCats = Array.from(spendByCat.values())
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 8)
      .map((c) => ({
        ...c,
        share: totalExpense > 0 ? (c.amount / totalExpense) * 100 : 0,
      }));

    return {
      monthly,
      totalIncome,
      totalExpense,
      savings,
      savingsRate,
      avgExpense,
      topCats,
      maxMonthly: Math.max(
        1,
        ...monthly.flatMap((m) => [m.income, m.expense])
      ),
    };
  }, [rows, monthKeys, categories]);

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <LoadingState label="Generating report..." />
      </View>
    );
  }

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      style={{ flex: 1, backgroundColor: colors.background }}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => void onRefresh()}
          tintColor={colors.primary}
        />
      }
      contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
    >
      <CenteredColumn style={{ gap: 12 }}>
      {error ? <ErrorBanner message={error} /> : null}

      <HeroCard style={{ gap: 6 }}>
        <Text
          style={{
            fontFamily: FONT.semibold,
            fontSize: 11,
            textTransform: "uppercase",
            letterSpacing: 0.8,
            color: colors.heroMutedText,
          }}
        >
          Net Savings (12 Months)
        </Text>
        <Text
          selectable
          style={{
            fontFamily: FONT.extrabold,
            fontSize: 30,
            letterSpacing: -0.8,
            color: "#ffffff",
            fontVariant: ["tabular-nums"],
          }}
        >
          {formatCurrency(summary.savings, currency)}
        </Text>
        <Text
          style={{
            fontFamily: FONT.medium,
            fontSize: 12.5,
            color: colors.heroSubText,
          }}
        >
          Savings rate: {summary.savingsRate.toFixed(1)}%
        </Text>
      </HeroCard>

      <View style={{ flexDirection: "row", gap: 10 }}>
        <Card style={{ flex: 1, gap: 4 }}>
          <Text
            style={{
              fontFamily: FONT.semibold,
              fontSize: 11,
              letterSpacing: 0.5,
              color: colors.mutedForeground,
              textTransform: "uppercase",
            }}
          >
            12-Mo Income
          </Text>
          <Text
            selectable
            numberOfLines={1}
            adjustsFontSizeToFit
            style={{
              fontFamily: FONT.bold,
              fontSize: 18,
              letterSpacing: -0.4,
              color: colors.income,
              fontVariant: ["tabular-nums"],
            }}
          >
            {formatCurrency(summary.totalIncome, currency)}
          </Text>
        </Card>
        <Card style={{ flex: 1, gap: 4 }}>
          <Text
            style={{
              fontFamily: FONT.semibold,
              fontSize: 11,
              letterSpacing: 0.5,
              color: colors.mutedForeground,
              textTransform: "uppercase",
            }}
          >
            12-Mo Expense
          </Text>
          <Text
            selectable
            numberOfLines={1}
            adjustsFontSizeToFit
            style={{
              fontFamily: FONT.bold,
              fontSize: 18,
              letterSpacing: -0.4,
              color: colors.expense,
              fontVariant: ["tabular-nums"],
            }}
          >
            {formatCurrency(summary.totalExpense, currency)}
          </Text>
        </Card>
      </View>

      <Card style={{ gap: 4 }}>
        <Text
          style={{
            fontFamily: FONT.semibold,
            fontSize: 11,
            letterSpacing: 0.5,
            color: colors.mutedForeground,
            textTransform: "uppercase",
          }}
        >
          Average Monthly Spend
        </Text>
        <Text
          style={{
            fontFamily: FONT.extrabold,
            fontSize: 22,
            letterSpacing: -0.5,
            color: colors.foreground,
            fontVariant: ["tabular-nums"],
          }}
        >
          {formatCurrency(summary.avgExpense, currency)}
        </Text>
      </Card>

      <Card style={{ gap: 12 }}>
        <Text
          style={{
            fontFamily: FONT.bold,
            fontSize: 15.5,
            letterSpacing: -0.25,
            color: colors.foreground,
          }}
        >
          Monthly Breakdown
        </Text>
        {summary.monthly
          .slice()
          .reverse()
          .map((m) => (
            <View key={m.key} style={{ gap: 5 }}>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                }}
              >
                <Text
                  style={{
                    fontFamily: FONT.semibold,
                    fontSize: 12.5,
                    color: colors.foreground,
                  }}
                >
                  {m.label}
                </Text>
                <Text
                  style={{
                    fontFamily: FONT.semibold,
                    fontSize: 11.5,
                    color: m.savings >= 0 ? colors.income : colors.expense,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {m.savings >= 0 ? "+" : ""}
                  {formatCompactCurrency(m.savings, currency)}
                </Text>
              </View>
              <View style={{ gap: 3 }}>
                <ProgressBar
                  percent={(m.income / summary.maxMonthly) * 100}
                  color={colors.chartIncome}
                  height={6}
                />
                <ProgressBar
                  percent={(m.expense / summary.maxMonthly) * 100}
                  color={colors.chartExpense}
                  height={6}
                />
              </View>
            </View>
          ))}
      </Card>

      <Card style={{ gap: 12 }}>
        <Text
          style={{
            fontFamily: FONT.bold,
            fontSize: 15.5,
            letterSpacing: -0.25,
            color: colors.foreground,
          }}
        >
          Top Expense Categories
        </Text>
        {summary.topCats.length === 0 ? (
          <Text
            style={{
              fontFamily: FONT.regular,
              fontSize: 13,
              color: colors.mutedForeground,
            }}
          >
            No expense data yet.
          </Text>
        ) : (
          summary.topCats.map((c) => (
            <View key={c.name} style={{ gap: 5 }}>
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                }}
              >
                <Text
                  style={{
                    fontFamily: FONT.semibold,
                    fontSize: 13,
                    color: colors.foreground,
                  }}
                >
                  {c.name}
                </Text>
                <Text
                  style={{
                    fontFamily: FONT.semibold,
                    fontSize: 12,
                    color: colors.foreground,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {formatCurrency(c.amount, currency)} ({c.share.toFixed(1)}%)
                </Text>
              </View>
              <ProgressBar percent={c.share} color={c.color} height={7} />
            </View>
          ))
        )}
      </Card>
      </CenteredColumn>
    </ScrollView>
  );
}

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, RefreshControl, ScrollView, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowRightLeft,
  ArrowUpRight,
  Banknote,
  Calendar,
  CreditCard,
  Landmark,
  Moon,
  PiggyBank,
  Plus,
  Smartphone,
  Sparkles,
  Sun,
  Wallet,
} from "lucide-react-native";
import { format, parseISO } from "date-fns";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/auth-provider";
import { useLanguage } from "@/providers/language-provider";
import {
  formatCompactCurrency,
  formatCurrency,
  formatDate,
  getMonthRange,
  getRecentMonthKeys,
} from "@/lib/format";
import type {
  AccountType,
  Budget,
  TransactionWithRelations,
} from "@/types";
import { FONT, RADII } from "@/constants/theme";
import {
  Badge,
  Button,
  Card,
  CenteredColumn,
  Divider,
  EmptyState,
  ErrorBanner,
  HeroCard,
  LoadingState,
  MonthSwitcherBar,
  ProgressBar,
  SectionHeader,
} from "@/components/primitives";
import { CategoryIcon } from "@/components/category-icon";
import { CashflowBarChart, CategoryDonutChart } from "@/components/charts";
import { TransactionSheet } from "@/components/transaction-sheet";
import { SidebarMenuButton } from "@/components/sidebar-drawer";

const ACCOUNT_ICON: Record<AccountType, typeof Landmark> = {
  bank: Landmark,
  cash: Banknote,
  credit_card: CreditCard,
  wallet: Smartphone,
};

export default function DashboardScreen() {
  const {
    user,
    profile,
    accounts,
    categories,
    balanceMap,
    totalBalance,
    isDark,
    setThemeMode,
    colors,
    refreshData,
  } = useAuth();
  const { t } = useLanguage();
  const router = useRouter();
  const insets = useSafeAreaInsets();

  const cycleStartDay = profile?.month_start_day ?? 1;
  const currency = profile?.currency ?? "INR";
  const firstName =
    (profile?.full_name || user?.email?.split("@")[0] || "there").split(" ")[0];

  const [monthKey, setMonthKey] = useState<string | undefined>(undefined);
  const {
    monthKey: activeKey,
    budgetMonth,
    monthStart,
    monthEnd,
    label,
  } = useMemo(
    () => getMonthRange(monthKey, cycleStartDay),
    [monthKey, cycleStartDay]
  );

  const [monthTxs, setMonthTxs] = useState<TransactionWithRelations[]>([]);
  const [budgets, setBudgets] = useState<Budget[]>([]);
  const [trendTotals, setTrendTotals] = useState<
    { cycle_key: string; type: "income" | "expense"; total_amount: number }[]
  >([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [addOpen, setAddOpen] = useState(false);

  const trendMonths = useMemo(
    () => getRecentMonthKeys(activeKey, 6),
    [activeKey]
  );

  const loadDashboard = useCallback(async () => {
    if (!user) return;
    setError(null);
    try {
      const trendStart = getMonthRange(trendMonths[0], cycleStartDay).monthStart;
      const [trendRes, txRes, budRes] = await Promise.all([
        supabase.rpc("get_monthly_totals", {
          p_start: trendStart,
          p_end: monthEnd,
          p_cycle_start_day: cycleStartDay,
        }),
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
          .eq("month", budgetMonth),
      ]);

      if (trendRes.error) setError(trendRes.error.message);
      else if (txRes.error) setError(txRes.error.message);
      else if (budRes.error) setError(budRes.error.message);

      setTrendTotals(
        ((trendRes.data ?? []) as {
          cycle_key: string;
          type: "income" | "expense";
          total_amount: number | string;
        }[]).map((r) => ({
          cycle_key: r.cycle_key,
          type: r.type,
          total_amount: Number(r.total_amount ?? 0),
        }))
      );
      setMonthTxs((txRes.data ?? []) as unknown as TransactionWithRelations[]);
      setBudgets((budRes.data ?? []) as Budget[]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load dashboard."
      );
    } finally {
      setLoading(false);
    }
  }, [user, trendMonths, cycleStartDay, monthStart, monthEnd, budgetMonth]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refreshData(), loadDashboard()]);
    setRefreshing(false);
  };

  const { totalIncome, totalExpense, spendByCategory } = useMemo(() => {
    let income = 0;
    let expense = 0;
    const catMap = new Map<
      string,
      { name: string; color: string; value: number }
    >();
    for (const tx of monthTxs) {
      const amt = Number(tx.amount);
      if (tx.type === "income") {
        income += amt;
      } else {
        expense += amt;
        const key = tx.category_id ?? "uncategorized";
        const prev = catMap.get(key) ?? {
          name: tx.categories?.name ?? "Uncategorized",
          color: tx.categories?.color ?? "#8c968e",
          value: 0,
        };
        prev.value += amt;
        catMap.set(key, prev);
      }
    }
    return {
      totalIncome: income,
      totalExpense: expense,
      spendByCategory: catMap,
    };
  }, [monthTxs]);

  const netBalance = totalIncome - totalExpense;
  const savingsRate =
    totalIncome > 0
      ? Math.max(-100, ((totalIncome - totalExpense) / totalIncome) * 100)
      : 0;

  const cashflowItems = useMemo(() => {
    const map = new Map<string, { income: number; expense: number }>();
    for (const k of trendMonths) map.set(k, { income: 0, expense: 0 });
    for (const row of trendTotals) {
      const b = map.get(row.cycle_key);
      if (!b) continue;
      if (row.type === "income") b.income += row.total_amount;
      else b.expense += row.total_amount;
    }
    return trendMonths.map((k) => {
      const b = map.get(k) ?? { income: 0, expense: 0 };
      return {
        key: k,
        label: format(parseISO(`${k}-01`), "MMM"),
        income: b.income,
        expense: b.expense,
      };
    });
  }, [trendMonths, trendTotals]);

  const categoryById = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const budgetItems = useMemo(() => {
    return budgets
      .map((b) => {
        const cat = categoryById.get(b.category_id) ?? null;
        const spent = spendByCategory.get(b.category_id)?.value ?? 0;
        const limit = Number(b.amount_limit);
        const pct = limit > 0 ? (spent / limit) * 100 : 0;
        return { id: b.id, cat, spent, limit, pct };
      })
      .sort((a, b) => b.pct - a.pct);
  }, [budgets, categoryById, spendByCategory]);

  const donutData = useMemo(
    () =>
      Array.from(spendByCategory.values())
        .sort((a, b) => b.value - a.value)
        .slice(0, 6),
    [spendByCategory]
  );

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <LoadingState label="Loading your finances..." />
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      <ScrollView
        contentInsetAdjustmentBehavior="automatic"
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={() => void onRefresh()}
            tintColor={colors.primary}
          />
        }
        contentContainerStyle={{
          paddingTop: insets.top + 14,
          paddingHorizontal: 16,
          paddingBottom: 40,
        }}
      >
        <CenteredColumn style={{ gap: 18 }}>
          {/* Editorial top greeting header */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingHorizontal: 2,
              gap: 10,
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
              <SidebarMenuButton />
              <View>
                <Text
                  style={{
                    fontFamily: FONT.medium,
                    fontSize: 12.5,
                    color: colors.subtleText,
                  }}
                >
                  {t("welcomeBack")}
                </Text>
                <Text
                  style={{
                    fontFamily: FONT.bold,
                    fontSize: 22,
                    letterSpacing: -0.5,
                    color: colors.foreground,
                    marginTop: 1,
                  }}
                >
                  {firstName}
                </Text>
              </View>
            </View>
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Pressable
                onPress={() => router.push("/calendar")}
                accessibilityLabel="Open Calendar"
                style={({ pressed }) => ({
                  width: 38,
                  height: 38,
                  borderRadius: RADII.full,
                  backgroundColor: colors.card,
                  borderWidth: 1,
                  borderColor: colors.border,
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: pressed ? 0.65 : 1,
                })}
              >
                <Calendar size={17} color={colors.foreground} />
              </Pressable>
              <Pressable
                onPress={() => setThemeMode(isDark ? "light" : "dark")}
                accessibilityLabel="Toggle theme"
                style={({ pressed }) => ({
                  width: 38,
                  height: 38,
                  borderRadius: RADII.full,
                  backgroundColor: colors.card,
                  borderWidth: 1,
                  borderColor: colors.border,
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: pressed ? 0.65 : 1,
                })}
              >
                {isDark ? (
                  <Sun size={17} color={colors.foreground} />
                ) : (
                  <Moon size={17} color={colors.foreground} />
                )}
              </Pressable>
            </View>
          </View>

          {error ? <ErrorBanner message={error} /> : null}

          {/* Hero Total Balance Card */}
          <HeroCard style={{ padding: 22, gap: 14 }}>
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <Text
                style={{
                  fontFamily: FONT.semibold,
                  fontSize: 11,
                  letterSpacing: 0.8,
                  textTransform: "uppercase",
                  color: colors.heroMutedText,
                }}
              >
                Total Balance
              </Text>
              <View
                style={{
                  backgroundColor: "rgba(255,255,255,0.16)",
                  paddingHorizontal: 9,
                  paddingVertical: 3,
                  borderRadius: RADII.full,
                }}
              >
                <Text
                  style={{
                    fontFamily: FONT.semibold,
                    fontSize: 11,
                    color: "#ffffff",
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  Save {savingsRate.toFixed(0)}%
                </Text>
              </View>
            </View>

            <View style={{ gap: 4 }}>
              <Text
                selectable
                style={{
                  fontFamily: FONT.extrabold,
                  fontSize: 33,
                  lineHeight: 39,
                  letterSpacing: -1.1,
                  color: "#ffffff",
                  fontVariant: ["tabular-nums"],
                }}
              >
                {formatCurrency(totalBalance, currency)}
              </Text>
              <Text
                style={{
                  fontFamily: FONT.medium,
                  fontSize: 12.5,
                  color: colors.heroSubText,
                  fontVariant: ["tabular-nums"],
                }}
              >
                {label} net: {netBalance >= 0 ? "+" : ""}
                {formatCurrency(netBalance, currency)}
              </Text>
            </View>
          </HeroCard>

          {/* Signature fintech quick-action row */}
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              gap: 8,
            }}
          >
            {[
              {
                label: "Add",
                icon: Plus,
                primary: true,
                onPress: () => setAddOpen(true),
              },
              {
                label: "Transfer",
                icon: ArrowRightLeft,
                onPress: () => router.push("/(tabs)/accounts"),
              },
              {
                label: "Budgets",
                icon: PiggyBank,
                onPress: () => router.push("/(tabs)/budgets"),
              },
              {
                label: "Ask AI",
                icon: Sparkles,
                onPress: () => router.push("/assistant"),
              },
            ].map(({ label: actLabel, icon: Icon, primary, onPress }) => (
              <Pressable
                key={actLabel}
                onPress={onPress}
                style={({ pressed }) => ({
                  flex: 1,
                  alignItems: "center",
                  gap: 6,
                  opacity: pressed ? 0.72 : 1,
                })}
              >
                <View
                  style={{
                    width: 48,
                    height: 48,
                    borderRadius: 16,
                    borderCurve: "continuous",
                    backgroundColor: primary ? colors.primary : colors.card,
                    borderWidth: primary ? 0 : 1,
                    borderColor: colors.border,
                    alignItems: "center",
                    justifyContent: "center",
                    boxShadow: primary
                      ? "0 6px 14px rgba(51, 92, 255, 0.28)"
                      : colors.cardShadow,
                  }}
                >
                  <Icon
                    size={20}
                    color={primary ? "#ffffff" : colors.foreground}
                    strokeWidth={2}
                  />
                </View>
                <Text
                  style={{
                    fontFamily: FONT.semibold,
                    fontSize: 11.5,
                    color: colors.mutedForeground,
                  }}
                >
                  {actLabel}
                </Text>
              </Pressable>
            ))}
          </View>

          <MonthSwitcherBar
            monthKey={activeKey}
            label={label}
            onChange={setMonthKey}
          />

          {/* Single hairline-divided Income / Expense summary surface */}
          <Card padded={false} style={{ flexDirection: "row" }}>
            <View style={{ flex: 1, padding: 16, gap: 6 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <View
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 7,
                    backgroundColor: colors.incomeSoft,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <ArrowDownLeft size={14} color={colors.income} />
                </View>
                <Text
                  style={{
                    fontFamily: FONT.semibold,
                    fontSize: 11.5,
                    color: colors.mutedForeground,
                  }}
                >
                  Income
                </Text>
              </View>
              <Text
                selectable
                numberOfLines={1}
                adjustsFontSizeToFit
                style={{
                  fontFamily: FONT.bold,
                  fontSize: 18,
                  letterSpacing: -0.4,
                  color: colors.foreground,
                  fontVariant: ["tabular-nums"],
                }}
              >
                {formatCurrency(totalIncome, currency)}
              </Text>
            </View>

            <View style={{ width: 1, backgroundColor: colors.border }} />

            <View style={{ flex: 1, padding: 16, gap: 6 }}>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <View
                  style={{
                    width: 24,
                    height: 24,
                    borderRadius: 7,
                    backgroundColor: colors.expenseSoft,
                    alignItems: "center",
                    justifyContent: "center",
                  }}
                >
                  <ArrowUpRight size={14} color={colors.expense} />
                </View>
                <Text
                  style={{
                    fontFamily: FONT.semibold,
                    fontSize: 11.5,
                    color: colors.mutedForeground,
                  }}
                >
                  Expenses
                </Text>
              </View>
              <Text
                selectable
                numberOfLines={1}
                adjustsFontSizeToFit
                style={{
                  fontFamily: FONT.bold,
                  fontSize: 18,
                  letterSpacing: -0.4,
                  color: colors.foreground,
                  fontVariant: ["tabular-nums"],
                }}
              >
                {formatCurrency(totalExpense, currency)}
              </Text>
            </View>
          </Card>

          {/* Accounts & Balances (hairline-grouped rows) */}
          <View style={{ gap: 10 }}>
            <SectionHeader
              title="Accounts"
              actionLabel="Manage"
              onAction={() => router.push("/(tabs)/accounts")}
            />
            {accounts.length === 0 ? (
              <EmptyState
                icon={<Wallet size={20} color={colors.primarySoftFg} />}
                title="No accounts yet"
                description="Add a bank account, cash wallet, or credit card."
                action={
                  <Button
                    size="sm"
                    title="Add account"
                    onPress={() => router.push("/(tabs)/accounts")}
                  />
                }
              />
            ) : (
              <Card padded={false}>
                {accounts.map((acc, idx) => {
                  const Icon = ACCOUNT_ICON[acc.type] ?? Wallet;
                  const bal =
                    balanceMap.get(acc.id)?.current_balance ??
                    Number(acc.opening_balance);
                  return (
                    <View key={acc.id}>
                      {idx > 0 ? <Divider inset={62} /> : null}
                      <Pressable
                        onPress={() => router.push("/(tabs)/accounts")}
                        style={({ pressed }) => ({
                          flexDirection: "row",
                          alignItems: "center",
                          justifyContent: "space-between",
                          paddingVertical: 13,
                          paddingHorizontal: 16,
                          opacity: pressed ? 0.65 : 1,
                        })}
                      >
                        <View
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 12,
                            flex: 1,
                          }}
                        >
                          <View
                            style={{
                              width: 36,
                              height: 36,
                              borderRadius: 11,
                              backgroundColor: colors.muted,
                              alignItems: "center",
                              justifyContent: "center",
                            }}
                          >
                            <Icon size={17} color={colors.foreground} />
                          </View>
                          <Text
                            numberOfLines={1}
                            style={{
                              fontFamily: FONT.semibold,
                              fontSize: 14,
                              color: colors.foreground,
                              flexShrink: 1,
                            }}
                          >
                            {acc.name}
                          </Text>
                        </View>
                        <Text
                          style={{
                            fontFamily: FONT.bold,
                            fontSize: 14.5,
                            letterSpacing: -0.25,
                            color:
                              bal >= 0 ? colors.foreground : colors.expense,
                            fontVariant: ["tabular-nums"],
                          }}
                        >
                          {formatCurrency(bal, currency)}
                        </Text>
                      </Pressable>
                    </View>
                  );
                })}
              </Card>
            )}
          </View>

          {/* 6-Month Cashflow Bar Chart */}
          <Card style={{ gap: 14 }}>
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <View>
                <Text
                  style={{
                    fontFamily: FONT.bold,
                    fontSize: 15,
                    letterSpacing: -0.25,
                    color: colors.foreground,
                  }}
                >
                  Cashflow
                </Text>
                <Text
                  style={{
                    fontFamily: FONT.regular,
                    fontSize: 12,
                    color: colors.subtleText,
                    marginTop: 1,
                  }}
                >
                  6-month income vs. expenses
                </Text>
              </View>
              <View style={{ flexDirection: "row", gap: 10 }}>
                <View
                  style={{ flexDirection: "row", alignItems: "center", gap: 5 }}
                >
                  <View
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 4,
                      backgroundColor: colors.chartIncome,
                    }}
                  />
                  <Text
                    style={{
                      fontFamily: FONT.medium,
                      fontSize: 11,
                      color: colors.mutedForeground,
                    }}
                  >
                    In
                  </Text>
                </View>
                <View
                  style={{ flexDirection: "row", alignItems: "center", gap: 5 }}
                >
                  <View
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 4,
                      backgroundColor: colors.chartExpense,
                    }}
                  />
                  <Text
                    style={{
                      fontFamily: FONT.medium,
                      fontSize: 11,
                      color: colors.mutedForeground,
                    }}
                  >
                    Out
                  </Text>
                </View>
              </View>
            </View>
            <CashflowBarChart items={cashflowItems} currency={currency} />
          </Card>

          {/* Spending by Category Donut Chart */}
          <Card style={{ gap: 14 }}>
            <View>
              <Text
                style={{
                  fontFamily: FONT.bold,
                  fontSize: 15,
                  letterSpacing: -0.25,
                  color: colors.foreground,
                }}
              >
                Spending Breakdown
              </Text>
              <Text
                style={{
                  fontFamily: FONT.regular,
                  fontSize: 12,
                  color: colors.subtleText,
                  marginTop: 1,
                }}
              >
                By category for {label}
              </Text>
            </View>
            <CategoryDonutChart data={donutData} currency={currency} />
          </Card>

          {/* Recent Transactions (grouped hairline rows) */}
          <View style={{ gap: 10 }}>
            <SectionHeader
              title="Recent Activity"
              actionLabel="See all"
              onAction={() => router.push("/(tabs)/transactions")}
            />
            {monthTxs.length === 0 ? (
              <EmptyState
                icon={<Wallet size={20} color={colors.primarySoftFg} />}
                title="No transactions yet"
                description="Tap Add above to record your first income or expense."
              />
            ) : (
              <Card padded={false}>
                {monthTxs.slice(0, 6).map((tx, idx) => (
                  <View key={tx.id}>
                    {idx > 0 ? <Divider inset={66} /> : null}
                    <View
                      style={{
                        flexDirection: "row",
                        alignItems: "center",
                        justifyContent: "space-between",
                        paddingVertical: 13,
                        paddingHorizontal: 16,
                        gap: 12,
                      }}
                    >
                      <View
                        style={{
                          flexDirection: "row",
                          alignItems: "center",
                          gap: 12,
                          flex: 1,
                        }}
                      >
                        <View
                          style={{
                            width: 38,
                            height: 38,
                            borderRadius: 11,
                            backgroundColor: tx.categories?.color ?? "#6b7280",
                            alignItems: "center",
                            justifyContent: "center",
                          }}
                        >
                          <CategoryIcon name={tx.categories?.icon} size={17} />
                        </View>
                        <View style={{ flex: 1, gap: 1 }}>
                          <Text
                            numberOfLines={1}
                            style={{
                              fontFamily: FONT.semibold,
                              fontSize: 13.5,
                              color: colors.foreground,
                            }}
                          >
                            {tx.description || tx.categories?.name || "Untitled"}
                          </Text>
                          <Text
                            numberOfLines={1}
                            style={{
                              fontFamily: FONT.regular,
                              fontSize: 11.5,
                              color: colors.subtleText,
                            }}
                          >
                            {tx.categories?.name ?? "Uncategorized"} ·{" "}
                            {formatDate(tx.transaction_date)}
                          </Text>
                        </View>
                      </View>
                      <Text
                        style={{
                          fontFamily: FONT.bold,
                          fontSize: 13.5,
                          letterSpacing: -0.2,
                          color:
                            tx.type === "income"
                              ? colors.income
                              : colors.foreground,
                          fontVariant: ["tabular-nums"],
                        }}
                      >
                        {tx.type === "income" ? "+" : "-"}
                        {formatCurrency(Number(tx.amount), currency)}
                      </Text>
                    </View>
                  </View>
                ))}
              </Card>
            )}
          </View>

          {/* Monthly Budgets */}
          {budgetItems.length > 0 ? (
            <View style={{ gap: 10 }}>
              <SectionHeader
                title="Budgets"
                actionLabel="Manage"
                onAction={() => router.push("/(tabs)/budgets")}
              />
              <Card style={{ gap: 14 }}>
                {budgetItems.slice(0, 4).map((item) => {
                  const over = item.pct >= 100;
                  const warn = item.pct >= 80 && item.pct < 100;
                  return (
                    <View key={item.id} style={{ gap: 7 }}>
                      <View
                        style={{
                          flexDirection: "row",
                          justifyContent: "space-between",
                          alignItems: "center",
                          gap: 8,
                        }}
                      >
                        <View
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 6,
                            flex: 1,
                          }}
                        >
                          <Text
                            numberOfLines={1}
                            style={{
                              fontFamily: FONT.semibold,
                              fontSize: 13.5,
                              color: colors.foreground,
                            }}
                          >
                            {item.cat?.name ?? "Category"}
                          </Text>
                          {over || warn ? (
                            <Badge
                              variant={over ? "expense" : "warning"}
                              label={over ? "Over" : "Near"}
                            />
                          ) : null}
                        </View>
                        <Text
                          style={{
                            fontFamily: FONT.medium,
                            fontSize: 11.5,
                            color: colors.mutedForeground,
                            fontVariant: ["tabular-nums"],
                          }}
                        >
                          {formatCompactCurrency(item.spent, currency)} /{" "}
                          {formatCompactCurrency(item.limit, currency)}
                        </Text>
                      </View>
                      <ProgressBar
                        percent={item.pct}
                        height={7}
                        color={
                          over
                            ? colors.expense
                            : warn
                              ? colors.warning
                              : colors.chartIncome
                        }
                      />
                      {over ? (
                        <View
                          style={{
                            flexDirection: "row",
                            alignItems: "center",
                            gap: 4,
                          }}
                        >
                          <AlertTriangle size={12} color={colors.expense} />
                          <Text
                            style={{
                              fontFamily: FONT.semibold,
                              fontSize: 11,
                              color: colors.expense,
                            }}
                          >
                            Over by{" "}
                            {formatCurrency(item.spent - item.limit, currency)}
                          </Text>
                        </View>
                      ) : null}
                    </View>
                  );
                })}
              </Card>
            </View>
          ) : null}
        </CenteredColumn>
      </ScrollView>

      <TransactionSheet
        visible={addOpen}
        onClose={() => setAddOpen(false)}
        onSaved={() => void loadDashboard()}
      />
    </View>
  );
}

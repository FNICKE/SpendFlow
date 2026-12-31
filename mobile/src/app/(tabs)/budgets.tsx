import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import {
  AlertTriangle,
  Copy,
  Pencil,
  PiggyBank,
  Plus,
  Trash2,
} from "lucide-react-native";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/auth-provider";
import { formatCurrency, getMonthRange, shiftMonthKey } from "@/lib/format";
import type { Budget, BudgetWithProgress } from "@/types";
import { FONT, RADII } from "@/constants/theme";
import {
  Badge,
  Button,
  Card,
  CenteredColumn,
  EmptyState,
  ErrorBanner,
  InputField,
  LoadingState,
  ModalSheet,
  MonthSwitcherBar,
  ProgressBar,
} from "@/components/primitives";
import { CategoryIcon } from "@/components/category-icon";

export default function BudgetsScreen() {
  const { user, profile, categories, colors } = useAuth();
  const currency = profile?.currency ?? "INR";
  const cycleStartDay = profile?.month_start_day ?? 1;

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

  const [budgets, setBudgets] = useState<BudgetWithProgress[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [selectedCatId, setSelectedCatId] = useState("");
  const [amountLimit, setAmountLimit] = useState("");
  const [saving, setSaving] = useState(false);
  const [copying, setCopying] = useState(false);

  const expenseCategories = useMemo(
    () => categories.filter((c) => c.type === "expense"),
    [categories]
  );

  const loadBudgets = useCallback(async () => {
    if (!user) return;
    setError(null);
    try {
      const [budRes, expRes] = await Promise.all([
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

      if (budRes.error) setError(budRes.error.message);
      else if (expRes.error) setError(expRes.error.message);

      const spentMap = new Map<string, number>();
      for (const row of expRes.data ?? []) {
        if (!row.category_id) continue;
        spentMap.set(
          row.category_id,
          (spentMap.get(row.category_id) ?? 0) + Number(row.amount)
        );
      }

      const catById = new Map(categories.map((c) => [c.id, c]));
      const items: BudgetWithProgress[] = ((budRes.data ?? []) as Budget[])
        .map((b) => {
          const limit = Number(b.amount_limit);
          const spent = spentMap.get(b.category_id) ?? 0;
          return {
            ...b,
            category: catById.get(b.category_id) ?? null,
            spent,
            remaining: limit - spent,
            percentage: limit > 0 ? (spent / limit) * 100 : 0,
          };
        })
        .sort((a, b) => b.percentage - a.percentage);

      setBudgets(items);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load budgets.");
    } finally {
      setLoading(false);
    }
  }, [user, budgetMonth, monthStart, monthEnd, categories]);

  useEffect(() => {
    void loadBudgets();
  }, [loadBudgets]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadBudgets();
    setRefreshing(false);
  };

  const openCreate = () => {
    const used = new Set(budgets.map((b) => b.category_id));
    const first = expenseCategories.find((c) => !used.has(c.id));
    setSelectedCatId(first?.id ?? expenseCategories[0]?.id ?? "");
    setAmountLimit("");
    setModalOpen(true);
  };

  const openEdit = (b: BudgetWithProgress) => {
    setSelectedCatId(b.category_id);
    setAmountLimit(String(b.amount_limit));
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!user) return;
    const limit = Number(amountLimit);
    if (!selectedCatId || !Number.isFinite(limit) || limit <= 0) {
      Alert.alert("Invalid budget", "Pick a category and enter a limit > 0.");
      return;
    }
    setSaving(true);
    try {
      const { error: upErr } = await supabase.from("budgets").upsert(
        {
          user_id: user.id,
          category_id: selectedCatId,
          month: budgetMonth,
          amount_limit: limit,
        },
        { onConflict: "user_id,category_id,month" }
      );
      if (upErr) {
        Alert.alert("Error", upErr.message);
        return;
      }
      setModalOpen(false);
      await loadBudgets();
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id: string) => {
    Alert.alert("Remove budget?", "Remove this category limit for the month?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          void (async () => {
            if (!user) return;
            await supabase
              .from("budgets")
              .delete()
              .eq("id", id)
              .eq("user_id", user.id);
            await loadBudgets();
          })();
        },
      },
    ]);
  };

  const handleCopyLastMonth = async () => {
    if (!user) return;
    const prevKey = shiftMonthKey(activeKey, -1);
    setCopying(true);
    try {
      const { data: prev, error: fErr } = await supabase
        .from("budgets")
        .select("category_id, amount_limit")
        .eq("user_id", user.id)
        .eq("month", `${prevKey}-01`);
      if (fErr) {
        Alert.alert("Error", fErr.message);
        return;
      }
      if (!prev || prev.length === 0) {
        Alert.alert(
          "Nothing to copy",
          "No budgets were found in the previous month."
        );
        return;
      }
      const { error: uErr } = await supabase.from("budgets").upsert(
        prev.map((b) => ({
          user_id: user.id,
          category_id: b.category_id,
          month: budgetMonth,
          amount_limit: Number(b.amount_limit),
        })),
        { onConflict: "user_id,category_id,month" }
      );
      if (uErr) {
        Alert.alert("Error", uErr.message);
        return;
      }
      Alert.alert("Copied", `Copied ${prev.length} budgets from last month.`);
      await loadBudgets();
    } finally {
      setCopying(false);
    }
  };

  const totalLimit = budgets.reduce((s, b) => s + Number(b.amount_limit), 0);
  const totalSpent = budgets.reduce((s, b) => s + b.spent, 0);
  const overallPct = totalLimit > 0 ? (totalSpent / totalLimit) * 100 : 0;

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <LoadingState label="Loading budgets..." />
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
        contentContainerStyle={{ padding: 16, paddingBottom: 48 }}
      >
        <CenteredColumn style={{ gap: 14 }}>
        <MonthSwitcherBar
          monthKey={activeKey}
          label={label}
          onChange={setMonthKey}
        />

        <View style={{ flexDirection: "row", gap: 8 }}>
          <Button
            title="Copy last month"
            variant="outline"
            loading={copying}
            icon={<Copy size={15} color={colors.foreground} />}
            style={{ flex: 1 }}
            onPress={() => void handleCopyLastMonth()}
          />
          <Button
            title="Set budget"
            icon={<Plus size={15} color="#ffffff" />}
            style={{ flex: 1 }}
            onPress={openCreate}
            disabled={expenseCategories.length === 0}
          />
        </View>

        {error ? <ErrorBanner message={error} /> : null}

        {budgets.length > 0 ? (
          <Card style={{ gap: 10 }}>
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "flex-end",
              }}
            >
              <View>
                <Text
                  style={{
                    fontFamily: FONT.semibold,
                    fontSize: 11,
                    letterSpacing: 0.5,
                    textTransform: "uppercase",
                    color: colors.mutedForeground,
                  }}
                >
                  Total Monthly Budget
                </Text>
                <Text
                  selectable
                  style={{
                    fontFamily: FONT.extrabold,
                    fontSize: 21,
                    letterSpacing: -0.45,
                    color: colors.foreground,
                    fontVariant: ["tabular-nums"],
                    marginTop: 2,
                  }}
                >
                  {formatCurrency(totalSpent, currency)}{" "}
                  <Text
                    style={{
                      fontFamily: FONT.medium,
                      fontSize: 13.5,
                      color: colors.mutedForeground,
                    }}
                  >
                    / {formatCurrency(totalLimit, currency)}
                  </Text>
                </Text>
              </View>
              <Badge
                label={`${overallPct.toFixed(0)}% used`}
                variant={
                  overallPct >= 100
                    ? "expense"
                    : overallPct >= 80
                      ? "warning"
                      : "income"
                }
              />
            </View>
            <ProgressBar
              percent={overallPct}
              height={10}
              color={
                overallPct >= 100
                  ? colors.expense
                  : overallPct >= 80
                    ? colors.warning
                    : colors.primary
              }
            />
          </Card>
        ) : null}

        {budgets.length === 0 ? (
          <EmptyState
            icon={<PiggyBank size={22} color={colors.primarySoftFg} />}
            title="No budgets for this period"
            description="Set monthly spending limits on your expense categories."
            action={
              <Button size="sm" title="Set first budget" onPress={openCreate} />
            }
          />
        ) : (
          budgets.map((b) => {
            const over = b.percentage >= 100;
            const warn = b.percentage >= 80 && b.percentage < 100;
            return (
              <Card key={b.id} style={{ gap: 10 }}>
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 10,
                      flex: 1,
                    }}
                  >
                    <View
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: RADII.md,
                        backgroundColor: b.category?.color ?? colors.primary,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <CategoryIcon name={b.category?.icon} size={17} />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text
                        numberOfLines={1}
                        style={{
                          fontFamily: FONT.bold,
                          fontSize: 14.5,
                          letterSpacing: -0.15,
                          color: colors.foreground,
                        }}
                      >
                        {b.category?.name ?? "Category"}
                      </Text>
                      <Text
                        style={{
                          fontFamily: FONT.regular,
                          fontSize: 11.5,
                          color: colors.subtleText,
                        }}
                      >
                        {b.percentage.toFixed(0)}% spent
                      </Text>
                    </View>
                  </View>
                  <View style={{ flexDirection: "row", gap: 10 }}>
                    <Pressable onPress={() => openEdit(b)} hitSlop={8}>
                      <Pencil size={16} color={colors.mutedForeground} />
                    </Pressable>
                    <Pressable onPress={() => handleDelete(b.id)} hitSlop={8}>
                      <Trash2 size={16} color={colors.expense} />
                    </Pressable>
                  </View>
                </View>

                <ProgressBar
                  percent={b.percentage}
                  height={9}
                  color={
                    over
                      ? colors.expense
                      : warn
                        ? colors.warning
                        : colors.chartIncome
                  }
                />

                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <Text
                    style={{
                      fontFamily: FONT.medium,
                      fontSize: 12,
                      color: colors.mutedForeground,
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {formatCurrency(b.spent, currency)} of{" "}
                    {formatCurrency(Number(b.amount_limit), currency)}
                  </Text>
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
                          fontSize: 11.5,
                          color: colors.expense,
                        }}
                      >
                        Over {formatCurrency(Math.abs(b.remaining), currency)}
                      </Text>
                    </View>
                  ) : (
                    <Text
                      style={{
                        fontFamily: FONT.semibold,
                        fontSize: 11.5,
                        color: warn ? colors.warning : colors.income,
                        fontVariant: ["tabular-nums"],
                      }}
                    >
                      {formatCurrency(b.remaining, currency)} left
                    </Text>
                  )}
                </View>
              </Card>
            );
          })
        )}
        </CenteredColumn>
      </ScrollView>

      <ModalSheet
        visible={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Set monthly budget"
        description={`Choose an expense category and limit for ${label}.`}
      >
        <View style={{ gap: 6 }}>
          <Text
            style={{
              fontFamily: FONT.semibold,
              fontSize: 12.5,
              color: colors.foreground,
            }}
          >
            Expense category
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {expenseCategories.map((cat) => {
              const active = selectedCatId === cat.id;
              return (
                <Pressable
                  key={cat.id}
                  onPress={() => setSelectedCatId(cat.id)}
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 6,
                    paddingHorizontal: 11,
                    paddingVertical: 8,
                    borderRadius: RADII.full,
                    borderWidth: 1,
                    borderColor: active ? colors.primary : colors.border,
                    backgroundColor: active ? colors.primarySoft : colors.card,
                  }}
                >
                  <View
                    style={{
                      width: 8,
                      height: 8,
                      borderRadius: 4,
                      backgroundColor: cat.color,
                    }}
                  />
                  <Text
                    style={{
                      fontFamily: FONT.semibold,
                      fontSize: 12,
                      color: active ? colors.primarySoftFg : colors.foreground,
                    }}
                  >
                    {cat.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        <InputField
          label={`Monthly limit (${currency})`}
          value={amountLimit}
          onChangeText={setAmountLimit}
          keyboardType="decimal-pad"
          placeholder="e.g., 10000"
        />

        <View style={{ flexDirection: "row", gap: 10 }}>
          <Button
            title="Cancel"
            variant="outline"
            style={{ flex: 1 }}
            onPress={() => setModalOpen(false)}
          />
          <Button
            title="Save budget"
            loading={saving}
            style={{ flex: 1 }}
            onPress={() => void handleSave()}
          />
        </View>
      </ModalSheet>
    </View>
  );
}

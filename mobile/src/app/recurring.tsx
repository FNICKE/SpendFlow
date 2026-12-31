import React, { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  View,
} from "react-native";
import {
  Pause,
  Play,
  Plus,
  Repeat,
  Trash2,
} from "lucide-react-native";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/auth-provider";
import { FREQUENCIES } from "@/constants/spendflow";
import {
  formatCurrency,
  formatDate,
  getLocalTodayString,
} from "@/lib/format";
import type {
  RecurringFrequency,
  RecurringWithRelations,
  TransactionType,
} from "@/types";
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
  SegmentedToggle,
} from "@/components/primitives";
import { CategoryIcon } from "@/components/category-icon";

export default function RecurringScreen() {
  const { user, profile, accounts, categories, colors, refreshData } =
    useAuth();
  const currency = profile?.currency ?? "INR";
  const todayStr = getLocalTodayString();

  const [rules, setRules] = useState<RecurringWithRelations[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [posting, setPosting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [modalOpen, setModalOpen] = useState(false);
  const [type, setType] = useState<TransactionType>("expense");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");
  const [accountId, setAccountId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [frequency, setFrequency] = useState<RecurringFrequency>("monthly");
  const [nextRunDate, setNextRunDate] = useState(todayStr);
  const [saving, setSaving] = useState(false);

  const loadRules = useCallback(async () => {
    if (!user) return;
    setError(null);
    const { data, error: qErr } = await supabase
      .from("recurring_transactions")
      .select(
        "*, accounts(id, name, type), categories(id, name, color, icon, type)"
      )
      .eq("user_id", user.id)
      .order("is_active", { ascending: false })
      .order("next_run_date", { ascending: true });
    if (qErr) setError(qErr.message);
    setRules((data ?? []) as unknown as RecurringWithRelations[]);
    setLoading(false);
  }, [user]);

  useEffect(() => {
    void loadRules();
  }, [loadRules]);

  const onRefresh = async () => {
    setRefreshing(true);
    await loadRules();
    setRefreshing(false);
  };

  const dueCount = rules.filter(
    (r) => r.is_active && r.next_run_date <= todayStr
  ).length;

  const openCreate = () => {
    setType("expense");
    setAmount("");
    setDescription("");
    setAccountId(accounts[0]?.id ?? "");
    setCategoryId("");
    setFrequency("monthly");
    setNextRunDate(getLocalTodayString());
    setModalOpen(true);
  };

  const handleSave = async () => {
    if (!user) return;
    const amt = Number(amount);
    if (!description.trim() || !accountId || !Number.isFinite(amt) || amt <= 0) {
      Alert.alert(
        "Invalid rule",
        "Enter description, valid amount, and pick an account."
      );
      return;
    }
    setSaving(true);
    try {
      const { error: insErr } = await supabase
        .from("recurring_transactions")
        .insert({
          user_id: user.id,
          type,
          amount: amt,
          description: description.trim(),
          account_id: accountId,
          category_id: categoryId || null,
          frequency,
          next_run_date: nextRunDate.trim(),
          is_active: true,
        });
      if (insErr) {
        Alert.alert("Error", insErr.message);
        return;
      }
      setModalOpen(false);
      await loadRules();
    } finally {
      setSaving(false);
    }
  };

  const handlePostDue = async () => {
    setPosting(true);
    try {
      const { data, error: rpcErr } = await supabase.rpc(
        "post_due_recurring_transactions",
        { p_today: getLocalTodayString() }
      );
      if (rpcErr) {
        Alert.alert("Error", rpcErr.message);
        return;
      }
      const created = Number(data ?? 0);
      Alert.alert(
        created > 0 ? "Posted" : "Up to date",
        created > 0
          ? `Posted ${created} recurring ${created === 1 ? "transaction" : "transactions"}.`
          : "No active recurring rules are due today."
      );
      await Promise.all([refreshData(), loadRules()]);
    } finally {
      setPosting(false);
    }
  };

  const toggleActive = async (rule: RecurringWithRelations) => {
    if (!user) return;
    await supabase
      .from("recurring_transactions")
      .update({ is_active: !rule.is_active })
      .eq("id", rule.id)
      .eq("user_id", user.id);
    await loadRules();
  };

  const handleDelete = (id: string) => {
    Alert.alert("Delete rule?", "Remove this recurring schedule?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          void (async () => {
            if (!user) return;
            await supabase
              .from("recurring_transactions")
              .delete()
              .eq("id", id)
              .eq("user_id", user.id);
            await loadRules();
          })();
        },
      },
    ]);
  };

  const filteredCats = categories.filter((c) => c.type === type);

  if (loading) {
    return (
      <View style={{ flex: 1, backgroundColor: colors.background }}>
        <LoadingState label="Loading recurring rules..." />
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
        contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
      >
        <CenteredColumn style={{ gap: 12 }}>
        <View style={{ flexDirection: "row", gap: 8 }}>
          <Button
            title={dueCount > 0 ? `Post due (${dueCount})` : "Post due"}
            variant="outline"
            loading={posting}
            style={{ flex: 1 }}
            onPress={() => void handlePostDue()}
          />
          <Button
            title="New rule"
            icon={<Plus size={15} color="#ffffff" />}
            style={{ flex: 1 }}
            onPress={openCreate}
          />
        </View>

        {error ? <ErrorBanner message={error} /> : null}

        {rules.length === 0 ? (
          <EmptyState
            icon={<Repeat size={22} color={colors.primarySoftFg} />}
            title="No recurring rules yet"
            description="Schedule rent, salary, EMIs, or subscriptions and post them in one tap."
          />
        ) : (
          rules.map((r) => {
            const isDue = r.is_active && r.next_run_date <= todayStr;
            return (
              <Card key={r.id} style={{ gap: 10 }}>
                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 10,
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
                        backgroundColor: r.categories?.color ?? "#64748b",
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <CategoryIcon name={r.categories?.icon} size={17} />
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
                        {r.description}
                      </Text>
                      <Text
                        style={{
                          fontFamily: FONT.regular,
                          fontSize: 11.5,
                          color: colors.subtleText,
                        }}
                      >
                        {r.frequency} · Next: {formatDate(r.next_run_date)}
                      </Text>
                    </View>
                  </View>
                  <Text
                    style={{
                      fontFamily: FONT.bold,
                      fontSize: 14.5,
                      color:
                        r.type === "income" ? colors.income : colors.expense,
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {r.type === "income" ? "+" : "-"}
                    {formatCurrency(Number(r.amount), currency)}
                  </Text>
                </View>

                <View
                  style={{
                    flexDirection: "row",
                    justifyContent: "space-between",
                    alignItems: "center",
                    borderTopWidth: 1,
                    borderTopColor: colors.border,
                    paddingTop: 8,
                  }}
                >
                  <View style={{ flexDirection: "row", gap: 6 }}>
                    <Badge
                      label={
                        !r.is_active ? "Paused" : isDue ? "Due now" : "Active"
                      }
                      variant={
                        !r.is_active
                          ? "neutral"
                          : isDue
                            ? "warning"
                            : "income"
                      }
                    />
                    <Badge label={r.accounts?.name ?? "Account"} />
                  </View>
                  <View style={{ flexDirection: "row", gap: 12 }}>
                    <Pressable onPress={() => void toggleActive(r)} hitSlop={8}>
                      {r.is_active ? (
                        <Pause size={16} color={colors.mutedForeground} />
                      ) : (
                        <Play size={16} color={colors.income} />
                      )}
                    </Pressable>
                    <Pressable onPress={() => handleDelete(r.id)} hitSlop={8}>
                      <Trash2 size={16} color={colors.expense} />
                    </Pressable>
                  </View>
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
        title="New recurring rule"
      >
        <SegmentedToggle
          options={[
            { value: "expense", label: "Expense", activeColor: colors.expense },
            { value: "income", label: "Income", activeColor: colors.income },
          ]}
          value={type}
          onChange={(next) => {
            setType(next);
            setCategoryId("");
          }}
        />
        <InputField
          label="Description"
          value={description}
          onChangeText={setDescription}
          placeholder="e.g., Apartment Rent"
        />
        <InputField
          label={`Amount (${currency})`}
          value={amount}
          onChangeText={setAmount}
          keyboardType="decimal-pad"
          placeholder="0.00"
        />
        <View style={{ gap: 6 }}>
          <Text
            style={{
              fontFamily: FONT.semibold,
              fontSize: 12.5,
              color: colors.foreground,
            }}
          >
            Frequency
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {FREQUENCIES.map((f) => {
              const active = frequency === f.value;
              return (
                <Pressable
                  key={f.value}
                  onPress={() => setFrequency(f.value)}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 7,
                    borderRadius: RADII.full,
                    borderWidth: 1,
                    borderColor: active ? colors.primary : colors.border,
                    backgroundColor: active ? colors.primarySoft : colors.card,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: FONT.semibold,
                      fontSize: 12,
                      color: active ? colors.primarySoftFg : colors.foreground,
                    }}
                  >
                    {f.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        <InputField
          label="Next run date (YYYY-MM-DD)"
          value={nextRunDate}
          onChangeText={setNextRunDate}
        />
        <View style={{ gap: 6 }}>
          <Text
            style={{
              fontFamily: FONT.semibold,
              fontSize: 12.5,
              color: colors.foreground,
            }}
          >
            Account
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {accounts.map((a) => {
              const active = accountId === a.id;
              return (
                <Pressable
                  key={a.id}
                  onPress={() => setAccountId(a.id)}
                  style={{
                    paddingHorizontal: 11,
                    paddingVertical: 7,
                    borderRadius: RADII.md,
                    borderWidth: 1,
                    borderColor: active ? colors.primary : colors.border,
                    backgroundColor: active ? colors.primarySoft : colors.card,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: FONT.semibold,
                      fontSize: 12,
                      color: active ? colors.primarySoftFg : colors.foreground,
                    }}
                  >
                    {a.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        <View style={{ gap: 6 }}>
          <Text
            style={{
              fontFamily: FONT.semibold,
              fontSize: 12.5,
              color: colors.foreground,
            }}
          >
            Category (optional)
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {filteredCats.map((c) => {
              const active = categoryId === c.id;
              return (
                <Pressable
                  key={c.id}
                  onPress={() => setCategoryId(active ? "" : c.id)}
                  style={{
                    paddingHorizontal: 10,
                    paddingVertical: 6,
                    borderRadius: RADII.full,
                    borderWidth: 1,
                    borderColor: active ? colors.primary : colors.border,
                    backgroundColor: active ? colors.primarySoft : colors.card,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: FONT.semibold,
                      fontSize: 12,
                      color: active ? colors.primarySoftFg : colors.foreground,
                    }}
                  >
                    {c.name}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Button
            title="Cancel"
            variant="outline"
            style={{ flex: 1 }}
            onPress={() => setModalOpen(false)}
          />
          <Button
            title="Save rule"
            loading={saving}
            style={{ flex: 1 }}
            onPress={() => void handleSave()}
          />
        </View>
      </ModalSheet>
    </View>
  );
}

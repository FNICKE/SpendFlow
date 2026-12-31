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
  ArrowRight,
  ArrowRightLeft,
  Banknote,
  CreditCard,
  Landmark,
  Pencil,
  Plus,
  Smartphone,
  Trash2,
  Wallet,
} from "lucide-react-native";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/auth-provider";
import { ACCOUNT_TYPES } from "@/constants/spendflow";
import {
  formatCurrency,
  formatDate,
  getLocalTodayString,
} from "@/lib/format";
import type {
  Account,
  AccountType,
  TransferWithRelations,
} from "@/types";
import { FONT, RADII } from "@/constants/theme";
import {
  Badge,
  Button,
  Card,
  CenteredColumn,
  EmptyState,
  HeroCard,
  InputField,
  ModalSheet,
} from "@/components/primitives";

const ACCOUNT_ICON: Record<AccountType, typeof Landmark> = {
  bank: Landmark,
  cash: Banknote,
  credit_card: CreditCard,
  wallet: Smartphone,
};

export default function AccountsScreen() {
  const {
    user,
    profile,
    accounts,
    balanceMap,
    totalBalance,
    colors,
    refreshData,
  } = useAuth();
  const currency = profile?.currency ?? "INR";

  const [transfers, setTransfers] = useState<TransferWithRelations[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  // Account modal
  const [accModalOpen, setAccModalOpen] = useState(false);
  const [editing, setEditing] = useState<Account | null>(null);
  const [accName, setAccName] = useState("");
  const [accType, setAccType] = useState<AccountType>("bank");
  const [openingBalance, setOpeningBalance] = useState("0");
  const [savingAcc, setSavingAcc] = useState(false);

  // Transfer modal
  const [trModalOpen, setTrModalOpen] = useState(false);
  const [fromId, setFromId] = useState("");
  const [toId, setToId] = useState("");
  const [trAmount, setTrAmount] = useState("");
  const [trDate, setTrDate] = useState(getLocalTodayString());
  const [trNote, setTrNote] = useState("");
  const [savingTr, setSavingTr] = useState(false);

  const loadTransfers = useCallback(async () => {
    if (!user) return;
    const { data } = await supabase
      .from("transfers")
      .select(
        "*, from_account:accounts!transfers_from_account_id_fkey(id, name, type), to_account:accounts!transfers_to_account_id_fkey(id, name, type)"
      )
      .eq("user_id", user.id)
      .order("transfer_date", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(20);
    setTransfers((data ?? []) as unknown as TransferWithRelations[]);
  }, [user]);

  useEffect(() => {
    void loadTransfers();
  }, [loadTransfers]);

  const onRefresh = async () => {
    setRefreshing(true);
    await Promise.all([refreshData(), loadTransfers()]);
    setRefreshing(false);
  };

  const openCreateAccount = () => {
    setEditing(null);
    setAccName("");
    setAccType("bank");
    setOpeningBalance("0");
    setAccModalOpen(true);
  };

  const openEditAccount = (acc: Account) => {
    setEditing(acc);
    setAccName(acc.name);
    setAccType(acc.type);
    setOpeningBalance(String(acc.opening_balance));
    setAccModalOpen(true);
  };

  const saveAccount = async () => {
    if (!user) return;
    const bal = Number(openingBalance);
    if (!accName.trim() || !Number.isFinite(bal)) {
      Alert.alert("Invalid details", "Enter a valid name and opening balance.");
      return;
    }
    setSavingAcc(true);
    try {
      const payload = {
        name: accName.trim(),
        type: accType,
        opening_balance: bal,
      };
      const { error } = editing
        ? await supabase
            .from("accounts")
            .update(payload)
            .eq("id", editing.id)
            .eq("user_id", user.id)
        : await supabase
            .from("accounts")
            .insert({ ...payload, user_id: user.id });
      if (error) {
        Alert.alert("Error", error.message);
        return;
      }
      setAccModalOpen(false);
      await refreshData();
    } finally {
      setSavingAcc(false);
    }
  };

  const deleteAccount = (acc: Account) => {
    Alert.alert("Delete account?", `Delete "${acc.name}"?`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          void (async () => {
            if (!user) return;
            const { error } = await supabase
              .from("accounts")
              .delete()
              .eq("id", acc.id)
              .eq("user_id", user.id);
            if (error) {
              Alert.alert(
                "Cannot delete",
                error.code === "23503"
                  ? "This account is linked to existing transactions, transfers, or recurring rules."
                  : error.message
              );
              return;
            }
            await refreshData();
          })();
        },
      },
    ]);
  };

  const openTransfer = () => {
    setFromId(accounts[0]?.id ?? "");
    setToId(accounts[1]?.id ?? "");
    setTrAmount("");
    setTrDate(getLocalTodayString());
    setTrNote("");
    setTrModalOpen(true);
  };

  const saveTransfer = async () => {
    if (!user) return;
    const amt = Number(trAmount);
    if (!fromId || !toId || fromId === toId) {
      Alert.alert(
        "Invalid accounts",
        "Choose two different accounts for the transfer."
      );
      return;
    }
    if (!Number.isFinite(amt) || amt <= 0) {
      Alert.alert("Invalid amount", "Enter an amount greater than 0.");
      return;
    }
    setSavingTr(true);
    try {
      const { error } = await supabase.from("transfers").insert({
        user_id: user.id,
        from_account_id: fromId,
        to_account_id: toId,
        amount: amt,
        transfer_date: trDate.trim(),
        description: trNote.trim() || null,
      });
      if (error) {
        Alert.alert("Error", error.message);
        return;
      }
      setTrModalOpen(false);
      await Promise.all([refreshData(), loadTransfers()]);
    } finally {
      setSavingTr(false);
    }
  };

  const deleteTransfer = (id: string) => {
    Alert.alert("Delete transfer?", "Remove this internal transfer?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () => {
          void (async () => {
            if (!user) return;
            await supabase
              .from("transfers")
              .delete()
              .eq("id", id)
              .eq("user_id", user.id);
            await Promise.all([refreshData(), loadTransfers()]);
          })();
        },
      },
    ]);
  };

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
        <CenteredColumn style={{ gap: 14 }}>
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
            Total Across All Accounts
          </Text>
          <Text
            selectable
            style={{
              fontFamily: FONT.extrabold,
              fontSize: 30,
              letterSpacing: -0.9,
              color: "#ffffff",
              fontVariant: ["tabular-nums"],
            }}
          >
            {formatCurrency(totalBalance, currency)}
          </Text>
          <Text
            style={{
              fontFamily: FONT.medium,
              fontSize: 12,
              color: colors.heroSubText,
            }}
          >
            Opening balances + income − expenses + internal transfers
          </Text>
        </HeroCard>

        <View style={{ flexDirection: "row", gap: 8 }}>
          {accounts.length >= 2 ? (
            <Button
              title="Transfer funds"
              variant="outline"
              icon={<ArrowRightLeft size={15} color={colors.foreground} />}
              style={{ flex: 1 }}
              onPress={openTransfer}
            />
          ) : null}
          <Button
            title="Add account"
            icon={<Plus size={15} color="#ffffff" />}
            style={{ flex: 1 }}
            onPress={openCreateAccount}
          />
        </View>

        {accounts.length === 0 ? (
          <EmptyState
            icon={<Wallet size={22} color={colors.primarySoftFg} />}
            title="No accounts yet"
            description="Create a bank account, cash wallet, or credit card."
          />
        ) : (
          accounts.map((acc) => {
            const Icon = ACCOUNT_ICON[acc.type] ?? Wallet;
            const stat = balanceMap.get(acc.id);
            const currentBal =
              stat?.current_balance ?? Number(acc.opening_balance);
            const txCount = stat?.tx_count ?? 0;
            const typeLabel =
              ACCOUNT_TYPES.find((t) => t.value === acc.type)?.label ??
              acc.type;
            return (
              <Card key={acc.id} style={{ gap: 12 }}>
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
                        width: 40,
                        height: 40,
                        borderRadius: RADII.md,
                        backgroundColor: colors.primarySoft,
                        alignItems: "center",
                        justifyContent: "center",
                      }}
                    >
                      <Icon size={19} color={colors.primarySoftFg} />
                    </View>
                    <View style={{ gap: 3, flex: 1 }}>
                      <Text
                        numberOfLines={1}
                        style={{
                          fontFamily: FONT.bold,
                          fontSize: 15,
                          letterSpacing: -0.2,
                          color: colors.foreground,
                        }}
                      >
                        {acc.name}
                      </Text>
                      <Badge label={typeLabel} />
                    </View>
                  </View>
                  <View style={{ flexDirection: "row", gap: 10 }}>
                    <Pressable onPress={() => openEditAccount(acc)} hitSlop={8}>
                      <Pencil size={16} color={colors.mutedForeground} />
                    </Pressable>
                    <Pressable onPress={() => deleteAccount(acc)} hitSlop={8}>
                      <Trash2 size={16} color={colors.expense} />
                    </Pressable>
                  </View>
                </View>

                <View>
                  <Text
                    style={{
                      fontFamily: FONT.medium,
                      fontSize: 11.5,
                      color: colors.mutedForeground,
                    }}
                  >
                    Current balance
                  </Text>
                  <Text
                    selectable
                    style={{
                      fontFamily: FONT.extrabold,
                      fontSize: 22,
                      letterSpacing: -0.5,
                      color:
                        currentBal >= 0 ? colors.foreground : colors.expense,
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {formatCurrency(currentBal, currency)}
                  </Text>
                  <Text
                    style={{
                      fontFamily: FONT.regular,
                      fontSize: 11.5,
                      color: colors.subtleText,
                      marginTop: 2,
                    }}
                  >
                    Opening:{" "}
                    {formatCurrency(Number(acc.opening_balance), currency)} ·{" "}
                    {txCount} {txCount === 1 ? "tx" : "txs"}
                  </Text>
                </View>
              </Card>
            );
          })
        )}

        {transfers.length > 0 ? (
          <Card style={{ gap: 12 }}>
            <View
              style={{
                flexDirection: "row",
                justifyContent: "space-between",
                alignItems: "center",
              }}
            >
              <Text
                style={{
                  fontFamily: FONT.bold,
                  fontSize: 15.5,
                  letterSpacing: -0.25,
                  color: colors.foreground,
                }}
              >
                Recent Transfers
              </Text>
              <Badge label={String(transfers.length)} />
            </View>
            {transfers.map((tr) => (
              <View
                key={tr.id}
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  borderTopWidth: 1,
                  borderTopColor: colors.border,
                  paddingTop: 10,
                }}
              >
                <View style={{ flex: 1, gap: 2 }}>
                  <View
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 6,
                    }}
                  >
                    <Text
                      style={{
                        fontFamily: FONT.semibold,
                        fontSize: 13,
                        color: colors.foreground,
                      }}
                    >
                      {tr.from_account?.name ?? "Account"}
                    </Text>
                    <ArrowRight size={13} color={colors.mutedForeground} />
                    <Text
                      style={{
                        fontFamily: FONT.semibold,
                        fontSize: 13,
                        color: colors.foreground,
                      }}
                    >
                      {tr.to_account?.name ?? "Account"}
                    </Text>
                  </View>
                  <Text
                    style={{
                      fontFamily: FONT.regular,
                      fontSize: 11.5,
                      color: colors.subtleText,
                    }}
                  >
                    {formatDate(tr.transfer_date)}
                    {tr.description ? ` · ${tr.description}` : ""}
                  </Text>
                </View>
                <View
                  style={{
                    flexDirection: "row",
                    alignItems: "center",
                    gap: 10,
                  }}
                >
                  <Text
                    style={{
                      fontFamily: FONT.bold,
                      fontSize: 13.5,
                      color: colors.primary,
                      fontVariant: ["tabular-nums"],
                    }}
                  >
                    {formatCurrency(Number(tr.amount), currency)}
                  </Text>
                  <Pressable onPress={() => deleteTransfer(tr.id)} hitSlop={8}>
                    <Trash2 size={15} color={colors.expense} />
                  </Pressable>
                </View>
              </View>
            ))}
          </Card>
        ) : null}
        </CenteredColumn>
      </ScrollView>

      {/* Add/Edit Account Modal */}
      <ModalSheet
        visible={accModalOpen}
        onClose={() => setAccModalOpen(false)}
        title={editing ? "Edit account" : "Add account"}
      >
        <InputField
          label="Account name"
          value={accName}
          onChangeText={setAccName}
          maxLength={60}
          placeholder="e.g., HDFC Savings"
        />
        <View style={{ gap: 6 }}>
          <Text
            style={{
              fontFamily: FONT.semibold,
              fontSize: 12.5,
              color: colors.foreground,
            }}
          >
            Account type
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {ACCOUNT_TYPES.map((t) => {
              const active = accType === t.value;
              return (
                <Pressable
                  key={t.value}
                  onPress={() => setAccType(t.value)}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 8,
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
                    {t.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
        <InputField
          label={`Opening balance (${currency})`}
          value={openingBalance}
          onChangeText={setOpeningBalance}
          keyboardType="decimal-pad"
        />
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Button
            title="Cancel"
            variant="outline"
            style={{ flex: 1 }}
            onPress={() => setAccModalOpen(false)}
          />
          <Button
            title={editing ? "Save" : "Create"}
            loading={savingAcc}
            style={{ flex: 1 }}
            onPress={() => void saveAccount()}
          />
        </View>
      </ModalSheet>

      {/* Transfer Modal */}
      <ModalSheet
        visible={trModalOpen}
        onClose={() => setTrModalOpen(false)}
        title="Transfer funds"
        description="Internal moves don't affect income or expense charts."
      >
        <View style={{ gap: 6 }}>
          <Text
            style={{
              fontFamily: FONT.semibold,
              fontSize: 12.5,
              color: colors.foreground,
            }}
          >
            From account
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {accounts.map((a) => {
              const active = fromId === a.id;
              return (
                <Pressable
                  key={a.id}
                  onPress={() => setFromId(a.id)}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 8,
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
            To account
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {accounts.map((a) => {
              const active = toId === a.id;
              return (
                <Pressable
                  key={a.id}
                  onPress={() => setToId(a.id)}
                  style={{
                    paddingHorizontal: 12,
                    paddingVertical: 8,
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

        <InputField
          label={`Amount (${currency})`}
          value={trAmount}
          onChangeText={setTrAmount}
          keyboardType="decimal-pad"
          placeholder="0.00"
        />
        <InputField
          label="Date (YYYY-MM-DD)"
          value={trDate}
          onChangeText={setTrDate}
        />
        <InputField
          label="Note (optional)"
          value={trNote}
          onChangeText={setTrNote}
          placeholder="e.g., ATM withdrawal"
        />
        <View style={{ flexDirection: "row", gap: 10 }}>
          <Button
            title="Cancel"
            variant="outline"
            style={{ flex: 1 }}
            onPress={() => setTrModalOpen(false)}
          />
          <Button
            title="Record transfer"
            loading={savingTr}
            style={{ flex: 1 }}
            onPress={() => void saveTransfer()}
          />
        </View>
      </ModalSheet>
    </View>
  );
}

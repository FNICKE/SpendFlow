import React, { useEffect, useState } from "react";
import { Alert, Pressable, Text, View } from "react-native";
import * as ImagePicker from "expo-image-picker";
import * as Haptics from "expo-haptics";
import { Paperclip, Trash2, UploadCloud } from "lucide-react-native";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/auth-provider";
import { getLocalTodayString } from "@/lib/format";
import type { TransactionType, TransactionWithRelations } from "@/types";
import { FONT, RADII } from "@/constants/theme";
import {
  Button,
  ErrorBanner,
  InputField,
  ModalSheet,
  SegmentedToggle,
} from "@/components/primitives";

function sanitizeFilename(name: string): string {
  return name.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80) || "receipt.jpg";
}

export function TransactionSheet({
  visible,
  onClose,
  onSaved,
  transaction,
}: {
  visible: boolean;
  onClose: () => void;
  onSaved: () => void;
  transaction?: TransactionWithRelations | null;
}) {
  const { user, profile, accounts, categories, colors, refreshData } =
    useAuth();
  const isEditing = Boolean(transaction);
  const currency = profile?.currency ?? "INR";

  const [type, setType] = useState<TransactionType>("expense");
  const [amount, setAmount] = useState("");
  const [accountId, setAccountId] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [date, setDate] = useState(getLocalTodayString());
  const [description, setDescription] = useState("");
  const [pickedUri, setPickedUri] = useState<string | null>(null);
  const [pickedName, setPickedName] = useState<string | null>(null);
  const [pickedMime, setPickedMime] = useState<string>("image/jpeg");
  const [removeReceipt, setRemoveReceipt] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!visible) return;
    setError(null);
    setPickedUri(null);
    setPickedName(null);
    setRemoveReceipt(false);
    if (transaction) {
      setType(transaction.type);
      setAmount(String(transaction.amount));
      setAccountId(transaction.account_id);
      setCategoryId(transaction.category_id ?? "");
      setDate(transaction.transaction_date);
      setDescription(transaction.description ?? "");
    } else {
      setType("expense");
      setAmount("");
      setAccountId(accounts[0]?.id ?? "");
      setCategoryId("");
      setDate(getLocalTodayString());
      setDescription("");
    }
  }, [visible, transaction, accounts]);

  const filteredCategories = categories.filter((c) => c.type === type);

  const handleTypeChange = (next: TransactionType) => {
    setType(next);
    const valid = categories.some(
      (c) => c.id === categoryId && c.type === next
    );
    if (!valid) setCategoryId("");
  };

  const pickReceipt = async () => {
    try {
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert(
          "Permission needed",
          "Allow photo access to attach a receipt image."
        );
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        quality: 0.75,
      });
      if (res.canceled || !res.assets[0]) return;
      const asset = res.assets[0];
      if (asset.fileSize && asset.fileSize > 5 * 1024 * 1024) {
        setError("Receipt image must be 5 MB or smaller.");
        return;
      }
      setPickedUri(asset.uri);
      setPickedName(asset.fileName ?? `receipt-${Date.now()}.jpg`);
      setPickedMime(asset.mimeType ?? "image/jpeg");
      setRemoveReceipt(false);
    } catch {
      setError("Could not pick receipt image.");
    }
  };

  const handleSave = async () => {
    setError(null);
    if (!user) return;
    const numericAmount = Number(amount);
    if (!Number.isFinite(numericAmount) || numericAmount <= 0) {
      setError("Enter a valid amount greater than 0.");
      return;
    }
    if (!accountId) {
      setError("Create an account first under Accounts.");
      return;
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(date.trim())) {
      setError("Use YYYY-MM-DD date format.");
      return;
    }

    setSaving(true);
    try {
      const payload = {
        type,
        amount: numericAmount,
        account_id: accountId,
        category_id: categoryId || null,
        transaction_date: date.trim(),
        description: description.trim() || null,
      };

      let txId = transaction?.id ?? "";
      const oldReceiptPath = transaction?.receipt_path ?? null;

      if (isEditing && transaction) {
        const { error: updErr } = await supabase
          .from("transactions")
          .update(payload)
          .eq("id", transaction.id)
          .eq("user_id", user.id);
        if (updErr) {
          setError(updErr.message);
          return;
        }
      } else {
        const { data: inserted, error: insErr } = await supabase
          .from("transactions")
          .insert({ ...payload, user_id: user.id })
          .select("id")
          .single();
        if (insErr || !inserted) {
          setError(insErr?.message ?? "Failed to save transaction.");
          return;
        }
        txId = inserted.id;
      }

      // Upload new receipt if chosen
      if (pickedUri && txId) {
        const resp = await fetch(pickedUri);
        const arrayBuf = await resp.arrayBuffer();
        const storagePath = `${user.id}/${txId}/${Date.now()}-${sanitizeFilename(pickedName ?? "receipt.jpg")}`;
        const { error: upErr } = await supabase.storage
          .from("receipts")
          .upload(storagePath, arrayBuf, {
            contentType: pickedMime,
            upsert: false,
          });
        if (!upErr) {
          await supabase
            .from("transactions")
            .update({ receipt_path: storagePath })
            .eq("id", txId)
            .eq("user_id", user.id);
          if (oldReceiptPath) {
            await supabase.storage.from("receipts").remove([oldReceiptPath]);
          }
        } else {
          Alert.alert(
            "Saved without receipt",
            `Transaction saved, but receipt upload failed: ${upErr.message}`
          );
        }
      } else if (isEditing && removeReceipt && oldReceiptPath) {
        await supabase
          .from("transactions")
          .update({ receipt_path: null })
          .eq("id", txId)
          .eq("user_id", user.id);
        await supabase.storage.from("receipts").remove([oldReceiptPath]);
      }

      if (process.env.EXPO_OS === "ios") {
        void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      }
      await refreshData();
      onSaved();
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save transaction."
      );
    } finally {
      setSaving(false);
    }
  };

  return (
    <ModalSheet
      visible={visible}
      onClose={onClose}
      title={isEditing ? "Edit transaction" : "Add transaction"}
      description={
        isEditing
          ? "Update details or replace the receipt."
          : "Log a new income or expense entry."
      }
    >
      {error ? <ErrorBanner message={error} /> : null}

      <SegmentedToggle
        options={[
          { value: "expense", label: "Expense", activeColor: colors.expense },
          { value: "income", label: "Income", activeColor: colors.income },
        ]}
        value={type}
        onChange={handleTypeChange}
      />

      <InputField
        label={`Amount (${currency})`}
        value={amount}
        onChangeText={setAmount}
        keyboardType="decimal-pad"
        placeholder="0.00"
        style={{ fontFamily: FONT.bold, fontSize: 18 }}
      />

      <InputField
        label="Date (YYYY-MM-DD)"
        value={date}
        onChangeText={setDate}
        placeholder="2026-12-31"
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
          {accounts.map((acc) => {
            const active = accountId === acc.id;
            return (
              <Pressable
                key={acc.id}
                onPress={() => setAccountId(acc.id)}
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
                  {acc.name}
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
          Category
        </Text>
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
          <Pressable
            onPress={() => setCategoryId("")}
            style={{
              paddingHorizontal: 11,
              paddingVertical: 7,
              borderRadius: RADII.full,
              borderWidth: 1,
              borderColor: !categoryId ? colors.primary : colors.border,
              backgroundColor: !categoryId ? colors.primarySoft : colors.card,
            }}
          >
            <Text
              style={{
                fontFamily: FONT.semibold,
                fontSize: 12,
                color: !categoryId ? colors.primarySoftFg : colors.foreground,
              }}
            >
              Uncategorized
            </Text>
          </Pressable>
          {filteredCategories.map((cat) => {
            const active = categoryId === cat.id;
            return (
              <Pressable
                key={cat.id}
                onPress={() => setCategoryId(cat.id)}
                style={{
                  flexDirection: "row",
                  alignItems: "center",
                  gap: 6,
                  paddingHorizontal: 11,
                  paddingVertical: 7,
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
        label="Note / Description"
        value={description}
        onChangeText={setDescription}
        maxLength={240}
        placeholder={
          type === "expense"
            ? "e.g., Groceries at market"
            : "e.g., Monthly salary"
        }
      />

      <View style={{ gap: 6 }}>
        <Text
          style={{
            fontFamily: FONT.semibold,
            fontSize: 12.5,
            color: colors.foreground,
          }}
        >
          Receipt (optional, max 5 MB)
        </Text>
        {isEditing &&
        transaction?.receipt_path &&
        !removeReceipt &&
        !pickedUri ? (
          <View
            style={{
              flexDirection: "row",
              justifyContent: "space-between",
              alignItems: "center",
              padding: 10,
              borderRadius: RADII.md,
              backgroundColor: colors.muted,
            }}
          >
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
            >
              <Paperclip size={14} color={colors.foreground} />
              <Text
                style={{
                  fontFamily: FONT.regular,
                  fontSize: 12,
                  color: colors.foreground,
                }}
              >
                Current receipt attached
              </Text>
            </View>
            <Pressable
              onPress={() => setRemoveReceipt(true)}
              style={{ flexDirection: "row", alignItems: "center", gap: 4 }}
            >
              <Trash2 size={14} color={colors.expense} />
              <Text
                style={{
                  fontFamily: FONT.semibold,
                  fontSize: 12,
                  color: colors.expense,
                }}
              >
                Remove
              </Text>
            </Pressable>
          </View>
        ) : null}

        <Pressable
          onPress={() => void pickReceipt()}
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            borderWidth: 1,
            borderStyle: "dashed",
            borderColor: colors.borderStrong,
            backgroundColor: colors.muted,
            borderRadius: RADII.md,
            paddingVertical: 14,
            paddingHorizontal: 12,
          }}
        >
          <UploadCloud size={18} color={colors.mutedForeground} />
          <Text
            style={{
              fontFamily: FONT.semibold,
              fontSize: 12,
              color: colors.foreground,
            }}
            numberOfLines={1}
          >
            {pickedName ?? "Tap to attach receipt image"}
          </Text>
        </Pressable>
      </View>

      <View style={{ flexDirection: "row", gap: 10, marginTop: 4 }}>
        <Button
          title="Cancel"
          variant="outline"
          style={{ flex: 1 }}
          onPress={onClose}
        />
        <Button
          title={isEditing ? "Save changes" : "Add transaction"}
          loading={saving}
          style={{ flex: 1.5 }}
          onPress={() => void handleSave()}
        />
      </View>
    </ModalSheet>
  );
}

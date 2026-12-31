import React, { useCallback, useEffect, useState } from "react";
import { Alert, Pressable, ScrollView, Text, View } from "react-native";
import { useRouter } from "expo-router";
import Constants from "expo-constants";
import * as Clipboard from "expo-clipboard";
import * as Updates from "expo-updates";
import {
  ArrowRightLeft,
  Copy,
  KeyRound,
  LogOut,
  RefreshCw,
  Save,
  ShieldCheck,
  ShieldPlus,
  Trash2,
} from "lucide-react-native";
import { secureStorageAdapter, supabase } from "@/lib/supabase";
import { fetchExchangeRate, type ExchangeRateResult } from "@/lib/exchange-rates";
import { formatCurrency, formatDateTime } from "@/lib/format";
import { useAuth, type ThemeMode } from "@/providers/auth-provider";
import { useLanguage } from "@/providers/language-provider";
import { LANGUAGES } from "@/lib/i18n";
import { CURRENCIES } from "@/constants/spendflow";
import type { CurrencyCode } from "@/types";
import { FONT, RADII } from "@/constants/theme";
import {
  Badge,
  Button,
  Card,
  CenteredColumn,
  Divider,
  InputField,
  SegmentedToggle,
} from "@/components/primitives";

const LAST_CHECKED_KEY = "spendflow-ota-last-checked";

interface FactorRow {
  id: string;
  friendly_name?: string;
  status: string;
}

export default function SettingsScreen() {
  const {
    user,
    profile,
    themeMode,
    setThemeMode,
    colors,
    refreshData,
    signOut,
  } = useAuth();
  const { language, setLanguage, t } = useLanguage();
  const router = useRouter();

  const [fullName, setFullName] = useState(profile?.full_name ?? "");
  const [currency, setCurrency] = useState<CurrencyCode>(
    profile?.currency ?? "INR"
  );
  const [monthStartDay, setMonthStartDay] = useState(
    String(profile?.month_start_day ?? 1)
  );
  const [savingProfile, setSavingProfile] = useState(false);
  const [convertAmounts, setConvertAmounts] = useState(true);
  const [fxPreview, setFxPreview] = useState<ExchangeRateResult | null>(null);
  const [loadingRate, setLoadingRate] = useState(false);

  const savedCurrency = (profile?.currency ?? "INR") as CurrencyCode;
  const currencyChanged = currency !== savedCurrency;
  const activeFxPreview =
    currencyChanged &&
    fxPreview?.from === savedCurrency &&
    fxPreview?.to === currency
      ? fxPreview
      : null;

  useEffect(() => {
    if (!currencyChanged) return;
    let active = true;
    void fetchExchangeRate(savedCurrency, currency)
      .then((res) => {
        if (active) setFxPreview(res);
      })
      .finally(() => {
        if (active) setLoadingRate(false);
      });
    return () => {
      active = false;
    };
  }, [currencyChanged, savedCurrency, currency]);

  // MFA state
  const [factors, setFactors] = useState<FactorRow[]>([]);
  const [enrolling, setEnrolling] = useState<{
    factorId: string;
    secret: string;
  } | null>(null);
  const [verifyCode, setVerifyCode] = useState("");
  const [mfaBusy, setMfaBusy] = useState(false);

  // App & OTA update status state
  const [lastCheckedIso, setLastCheckedIso] = useState<string | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [updateStatus, setUpdateStatus] = useState<
    "idle" | "up_to_date" | "available" | "dev" | "error"
  >(__DEV__ || !Updates.isEnabled ? "dev" : "idle");

  useEffect(() => {
    let active = true;
    void secureStorageAdapter.getItem(LAST_CHECKED_KEY).then((val) => {
      if (active && val) setLastCheckedIso(val);
    });
    return () => {
      active = false;
    };
  }, []);

  const handleCheckForUpdates = async () => {
    const nowIso = new Date().toISOString();
    setLastCheckedIso(nowIso);
    void secureStorageAdapter.setItem(LAST_CHECKED_KEY, nowIso);

    if (__DEV__ || !Updates.isEnabled) {
      setUpdateStatus("dev");
      Alert.alert(
        "Development mode",
        "OTA update checks run automatically on installed APK builds."
      );
      return;
    }

    setCheckingUpdate(true);
    try {
      const check = await Updates.checkForUpdateAsync();
      if (!check.isAvailable) {
        setUpdateStatus("up_to_date");
        Alert.alert("Up to date", "You are running the latest SpendFlow update.");
        return;
      }
      setUpdateStatus("available");
      await Updates.fetchUpdateAsync();
      Alert.alert(
        "Update Ready",
        "The latest SpendFlow update has been downloaded. Restart now to apply it?",
        [
          { text: "Later", style: "cancel" },
          {
            text: "Restart now",
            onPress: () => void Updates.reloadAsync(),
          },
        ]
      );
    } catch (err) {
      setUpdateStatus("error");
      Alert.alert(
        "Check failed",
        err instanceof Error ? err.message : "Could not reach update server."
      );
    } finally {
      setCheckingUpdate(false);
    }
  };

  const appVersion = Constants.expoConfig?.version ?? "1.0.0";
  const updateChannel =
    Updates.channel || (__DEV__ ? "development" : "embedded");
  const updateShortId = Updates.updateId
    ? Updates.updateId.slice(0, 8)
    : "Embedded build";
  const lastUpdatedLabel = Updates.createdAt
    ? formatDateTime(Updates.createdAt.toISOString())
    : "Original APK build";
  const lastCheckedLabel = lastCheckedIso
    ? formatDateTime(lastCheckedIso)
    : "Not checked yet";
  const statusBadge =
    updateStatus === "up_to_date"
      ? { label: "Up to date", variant: "income" as const }
      : updateStatus === "available"
        ? { label: "Update ready", variant: "warning" as const }
        : updateStatus === "error"
          ? { label: "Check failed", variant: "expense" as const }
          : updateStatus === "dev"
            ? { label: "Dev preview", variant: "neutral" as const }
            : { label: "OTA enabled", variant: "primary" as const };

  const loadFactors = useCallback(async () => {
    const { data } = await supabase.auth.mfa.listFactors();
    setFactors(
      (data?.totp ?? []).map((f) => ({
        id: f.id,
        friendly_name: f.friendly_name,
        status: f.status,
      }))
    );
  }, []);

  useEffect(() => {
    void loadFactors();
  }, [loadFactors]);

  const executeSaveProfile = async (doConvert: boolean) => {
    if (!user) return;
    const day = Number.parseInt(monthStartDay, 10);
    setSavingProfile(true);
    try {
      let appliedRate = 1;
      if (doConvert && currencyChanged) {
        const fx =
          fxPreview &&
          fxPreview.from === savedCurrency &&
          fxPreview.to === currency
            ? fxPreview
            : await fetchExchangeRate(savedCurrency, currency);
        appliedRate = fx.rate;

        const { error: rpcErr } = await supabase.rpc("convert_user_currency", {
          p_new_currency: currency,
          p_rate: fx.rate,
        });
        if (rpcErr) {
          Alert.alert("Conversion failed", rpcErr.message);
          return;
        }
      }

      const { error } = await supabase
        .from("profiles")
        .update({
          full_name: fullName.trim(),
          currency,
          month_start_day: day,
        })
        .eq("id", user.id);
      if (error) {
        Alert.alert("Error", error.message);
        return;
      }
      await refreshData();
      Alert.alert(
        "Saved",
        doConvert && currencyChanged
          ? `Converted ${savedCurrency} → ${currency} (1 ${savedCurrency} = ${appliedRate} ${currency}).`
          : "Profile settings updated."
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleSaveProfile = () => {
    if (!user) return;
    const day = Number.parseInt(monthStartDay, 10);
    if (!fullName.trim() || !Number.isFinite(day) || day < 1 || day > 28) {
      Alert.alert(
        "Invalid settings",
        "Enter a display name and cycle start day between 1 and 28."
      );
      return;
    }

    if (currencyChanged && convertAmounts) {
      const rateText = fxPreview
        ? `1 ${savedCurrency} = ${fxPreview.rate} ${currency}\nExample: ${formatCurrency(1000, savedCurrency)} → ${formatCurrency(1000 * fxPreview.rate, currency)}`
        : `Using live exchange rate from ${savedCurrency} to ${currency}.`;
      Alert.alert(
        `Convert ${savedCurrency} to ${currency}?`,
        `This converts all your account balances, transactions, budgets, recurring rules, and transfers.\n\n${rateText}`,
        [
          { text: "Cancel", style: "cancel" },
          {
            text: `Convert & Save`,
            onPress: () => void executeSaveProfile(true),
          },
        ]
      );
      return;
    }

    void executeSaveProfile(false);
  };

  const startEnroll = async () => {
    setMfaBusy(true);
    try {
      const { data: existing } = await supabase.auth.mfa.listFactors();
      for (const stale of (existing?.totp ?? []).filter(
        (f) => f.status !== "verified"
      )) {
        await supabase.auth.mfa.unenroll({ factorId: stale.id });
      }
      const { data, error } = await supabase.auth.mfa.enroll({
        factorType: "totp",
        friendlyName: "SpendFlow Authenticator",
      });
      if (error || !data) {
        Alert.alert("Error", error?.message ?? "Could not start 2FA setup.");
        return;
      }
      setEnrolling({ factorId: data.id, secret: data.totp.secret });
      setVerifyCode("");
    } finally {
      setMfaBusy(false);
    }
  };

  const confirmEnroll = async () => {
    if (!enrolling) return;
    const cleaned = verifyCode.replace(/\s+/g, "");
    if (!/^\d{6}$/.test(cleaned)) {
      Alert.alert("Invalid code", "Enter the 6-digit code from your app.");
      return;
    }
    setMfaBusy(true);
    try {
      const { data: ch, error: chErr } = await supabase.auth.mfa.challenge({
        factorId: enrolling.factorId,
      });
      if (chErr) {
        Alert.alert("Error", chErr.message);
        return;
      }
      const { error: vErr } = await supabase.auth.mfa.verify({
        factorId: enrolling.factorId,
        challengeId: ch.id,
        code: cleaned,
      });
      if (vErr) {
        Alert.alert("Verification failed", "Invalid 6-digit code.");
        return;
      }
      setEnrolling(null);
      setVerifyCode("");
      await loadFactors();
      Alert.alert("2FA enabled", "Two-factor authentication is now active.");
    } finally {
      setMfaBusy(false);
    }
  };

  const removeFactor = (id: string) => {
    Alert.alert("Disable 2FA?", "Remove this authenticator app?", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Remove",
        style: "destructive",
        onPress: () => {
          void (async () => {
            setMfaBusy(true);
            try {
              const { error } = await supabase.auth.mfa.unenroll({
                factorId: id,
              });
              if (error) {
                Alert.alert("Error", error.message);
                return;
              }
              await loadFactors();
            } finally {
              setMfaBusy(false);
            }
          })();
        },
      },
    ]);
  };

  const verifiedFactors = factors.filter((f) => f.status === "verified");

  return (
    <ScrollView
      contentInsetAdjustmentBehavior="automatic"
      keyboardShouldPersistTaps="handled"
      style={{ flex: 1, backgroundColor: colors.background }}
      contentContainerStyle={{ padding: 16, paddingBottom: 40 }}
    >
      <CenteredColumn style={{ gap: 14 }}>
      {/* Language */}
      <Card style={{ gap: 10 }}>
        <Text
          style={{
            fontFamily: FONT.bold,
            fontSize: 15.5,
            letterSpacing: -0.25,
            color: colors.foreground,
          }}
        >
          {t("language")}
        </Text>
        <Text
          style={{
            fontFamily: FONT.regular,
            fontSize: 12.5,
            color: colors.mutedForeground,
          }}
        >
          {t("languageDesc")}
        </Text>
        <View style={{ flexDirection: "row", gap: 8 }}>
          {LANGUAGES.map((lang) => {
            const active = language === lang.code;
            return (
              <Pressable
                key={lang.code}
                onPress={() => setLanguage(lang.code)}
                style={{
                  flex: 1,
                  paddingVertical: 10,
                  borderRadius: RADII.md,
                  borderWidth: 1,
                  borderColor: active ? colors.primary : colors.border,
                  backgroundColor: active ? colors.primarySoft : colors.card,
                  alignItems: "center",
                }}
              >
                <Text
                  style={{
                    fontFamily: active ? FONT.bold : FONT.semibold,
                    fontSize: 13,
                    color: active ? colors.primarySoftFg : colors.foreground,
                  }}
                >
                  {lang.nativeLabel}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </Card>

      {/* Appearance */}
      <Card style={{ gap: 10 }}>
        <Text
          style={{
            fontFamily: FONT.bold,
            fontSize: 15.5,
            letterSpacing: -0.25,
            color: colors.foreground,
          }}
        >
          Appearance
        </Text>
        <SegmentedToggle<ThemeMode>
          options={[
            { value: "system", label: "System" },
            { value: "light", label: "Light" },
            { value: "dark", label: "Dark" },
          ]}
          value={themeMode}
          onChange={setThemeMode}
        />
      </Card>

      {/* Profile */}
      <Card style={{ gap: 14 }}>
        <Text
          style={{
            fontFamily: FONT.bold,
            fontSize: 15.5,
            letterSpacing: -0.25,
            color: colors.foreground,
          }}
        >
          Profile &amp; Preferences
        </Text>

        <InputField
          label="Email address"
          value={user?.email ?? ""}
          editable={false}
        />
        <InputField
          label="Display name"
          value={fullName}
          onChangeText={setFullName}
          maxLength={80}
        />

        <View style={{ gap: 6 }}>
          <Text
            style={{
              fontFamily: FONT.semibold,
              fontSize: 12.5,
              color: colors.foreground,
            }}
          >
            Default currency
          </Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
            {CURRENCIES.map((c) => {
              const active = currency === c.code;
              return (
                <Pressable
                  key={c.code}
                  onPress={() => {
                    setCurrency(c.code);
                    setLoadingRate(c.code !== savedCurrency);
                  }}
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
                    {c.symbol} {c.code}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {currencyChanged ? (
          <View
            style={{
              borderRadius: RADII.md,
              borderWidth: 1,
              borderColor: colors.primary,
              backgroundColor: colors.primarySoft,
              padding: 12,
              gap: 8,
            }}
          >
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
              }}
            >
              <View
                style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
              >
                <ArrowRightLeft size={14} color={colors.primarySoftFg} />
                <Text
                  style={{
                    fontFamily: FONT.bold,
                    fontSize: 13,
                    color: colors.foreground,
                  }}
                >
                  {savedCurrency} → {currency}
                </Text>
              </View>
              {activeFxPreview ? (
                <Badge
                  label={activeFxPreview.source === "live" ? "Live rate" : "Estimated"}
                  variant={activeFxPreview.source === "live" ? "income" : "warning"}
                />
              ) : null}
            </View>

            {loadingRate && !activeFxPreview ? (
              <Text
                style={{
                  fontFamily: FONT.regular,
                  fontSize: 12,
                  color: colors.mutedForeground,
                }}
              >
                Fetching live exchange rate...
              </Text>
            ) : activeFxPreview ? (
              <View style={{ gap: 2 }}>
                <Text
                  style={{
                    fontFamily: FONT.semibold,
                    fontSize: 12.5,
                    color: colors.foreground,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  1 {activeFxPreview.from} = {activeFxPreview.rate} {activeFxPreview.to}
                </Text>
                <Text
                  style={{
                    fontFamily: FONT.regular,
                    fontSize: 12,
                    color: colors.mutedForeground,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  Example: {formatCurrency(1000, activeFxPreview.from)} →{" "}
                  {formatCurrency(1000 * activeFxPreview.rate, activeFxPreview.to)}
                </Text>
              </View>
            ) : null}

            <Pressable
              onPress={() => setConvertAmounts((prev) => !prev)}
              style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
            >
              <View
                style={{
                  width: 18,
                  height: 18,
                  borderRadius: 5,
                  borderWidth: 1.5,
                  borderColor: colors.primary,
                  backgroundColor: convertAmounts
                    ? colors.primary
                    : "transparent",
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                {convertAmounts ? (
                  <Text
                    style={{
                      fontFamily: FONT.bold,
                      fontSize: 11,
                      color: "#ffffff",
                    }}
                  >
                    ✓
                  </Text>
                ) : null}
              </View>
              <Text
                style={{
                  flexShrink: 1,
                  fontFamily: FONT.medium,
                  fontSize: 12,
                  color: colors.foreground,
                }}
              >
                Convert all balances, transactions &amp; budgets at live rate
              </Text>
            </Pressable>
          </View>
        ) : null}

        <InputField
          label="Budget cycle start day (1–28)"
          value={monthStartDay}
          onChangeText={(t) => setMonthStartDay(t.replace(/\D/g, "").slice(0, 2))}
          keyboardType="number-pad"
        />

        <Button
          title={
            currencyChanged && convertAmounts
              ? `Convert to ${currency} & save`
              : "Save changes"
          }
          loading={savingProfile}
          icon={<Save size={16} color="#ffffff" />}
          onPress={handleSaveProfile}
        />
      </Card>

      {/* Password */}
      <Card style={{ gap: 10 }}>
        <Text
          style={{
            fontFamily: FONT.bold,
            fontSize: 15.5,
            letterSpacing: -0.25,
            color: colors.foreground,
          }}
        >
          Password
        </Text>
        <Text
          style={{
            fontFamily: FONT.regular,
            fontSize: 12.5,
            color: colors.mutedForeground,
          }}
        >
          Update your SpendFlow login password anytime.
        </Text>
        <Button
          title="Change password"
          variant="outline"
          icon={<KeyRound size={16} color={colors.foreground} />}
          onPress={() => router.push("/(auth)/reset-password")}
        />
      </Card>

      {/* TOTP 2FA */}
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
              flex: 1,
            }}
          >
            Two-Factor Authentication
          </Text>
          <Badge
            label={verifiedFactors.length > 0 ? "Enabled" : "Not enabled"}
            variant={verifiedFactors.length > 0 ? "income" : "neutral"}
          />
        </View>
        <Text
          style={{
            fontFamily: FONT.regular,
            fontSize: 12.5,
            lineHeight: 18,
            color: colors.mutedForeground,
          }}
        >
          Add a 6-digit authenticator code from Google Authenticator, Authy, or
          1Password.
        </Text>

        {verifiedFactors.map((f) => (
          <View
            key={f.id}
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              padding: 12,
              borderRadius: RADII.md,
              backgroundColor: colors.muted,
            }}
          >
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 8 }}
            >
              <ShieldCheck size={18} color={colors.income} />
              <Text
                style={{
                  fontFamily: FONT.semibold,
                  fontSize: 13,
                  color: colors.foreground,
                }}
              >
                {f.friendly_name || "Authenticator App"}
              </Text>
            </View>
            <Pressable onPress={() => removeFactor(f.id)} hitSlop={8}>
              <Trash2 size={16} color={colors.expense} />
            </Pressable>
          </View>
        ))}

        {!enrolling && verifiedFactors.length === 0 ? (
          <Button
            title="Set up authenticator"
            loading={mfaBusy}
            icon={<ShieldPlus size={16} color="#ffffff" />}
            onPress={() => void startEnroll()}
          />
        ) : null}

        {enrolling ? (
          <View style={{ gap: 10 }}>
            <Text
              style={{
                fontFamily: FONT.medium,
                fontSize: 12.5,
                color: colors.foreground,
              }}
            >
              1. Copy this secret key into your authenticator app:
            </Text>
            <View
              style={{
                flexDirection: "row",
                alignItems: "center",
                gap: 8,
                backgroundColor: colors.muted,
                borderRadius: RADII.md,
                padding: 10,
              }}
            >
              <Text
                selectable
                style={{
                  flex: 1,
                  fontFamily: FONT.semibold,
                  fontSize: 12,
                  color: colors.foreground,
                }}
              >
                {enrolling.secret}
              </Text>
              <Pressable
                onPress={() => {
                  void Clipboard.setStringAsync(enrolling.secret);
                  Alert.alert("Copied", "Secret key copied to clipboard.");
                }}
                hitSlop={8}
              >
                <Copy size={16} color={colors.primary} />
              </Pressable>
            </View>
            <InputField
              label="2. Enter the 6-digit verification code"
              value={verifyCode}
              onChangeText={(t) =>
                setVerifyCode(t.replace(/\D/g, "").slice(0, 6))
              }
              keyboardType="number-pad"
              maxLength={6}
              placeholder="000000"
            />
            <View style={{ flexDirection: "row", gap: 8 }}>
              <Button
                title="Cancel"
                variant="outline"
                style={{ flex: 1 }}
                onPress={() => setEnrolling(null)}
              />
              <Button
                title="Verify & enable"
                loading={mfaBusy}
                style={{ flex: 1.5 }}
                onPress={() => void confirmEnroll()}
              />
            </View>
          </View>
        ) : null}
      </Card>

      {/* App & OTA Update Status */}
      <Card style={{ gap: 12 }}>
        <View
          style={{
            flexDirection: "row",
            justifyContent: "space-between",
            alignItems: "center",
            gap: 8,
          }}
        >
          <Text
            style={{
              fontFamily: FONT.bold,
              fontSize: 15.5,
              letterSpacing: -0.25,
              color: colors.foreground,
              flex: 1,
            }}
          >
            App &amp; Update Status
          </Text>
          <Badge label={statusBadge.label} variant={statusBadge.variant} />
        </View>

        <View
          style={{
            borderRadius: RADII.md,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.background,
          }}
        >
          {[
            { label: "App Version", value: `v${appVersion}` },
            { label: "Update Channel", value: updateChannel },
            { label: "Active Update ID", value: updateShortId },
            { label: "Last Updated", value: lastUpdatedLabel },
            { label: "Last Checked", value: lastCheckedLabel },
          ].map((row, idx) => (
            <View key={row.label}>
              {idx > 0 ? <Divider /> : null}
              <View
                style={{
                  flexDirection: "row",
                  justifyContent: "space-between",
                  alignItems: "center",
                  paddingHorizontal: 12,
                  paddingVertical: 10,
                  gap: 12,
                }}
              >
                <Text
                  style={{
                    fontFamily: FONT.medium,
                    fontSize: 12.5,
                    color: colors.mutedForeground,
                  }}
                >
                  {row.label}
                </Text>
                <Text
                  selectable
                  style={{
                    fontFamily: FONT.semibold,
                    fontSize: 12.5,
                    color: colors.foreground,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {row.value}
                </Text>
              </View>
            </View>
          ))}
        </View>

        <Button
          title="Check for updates"
          variant="outline"
          loading={checkingUpdate}
          icon={<RefreshCw size={15} color={colors.foreground} />}
          onPress={() => void handleCheckForUpdates()}
        />
      </Card>

      <Button
        title="Sign out"
        variant="outline"
        icon={<LogOut size={16} color={colors.expense} />}
        onPress={() => void signOut()}
      />
      </CenteredColumn>
    </ScrollView>
  );
}

import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Link, useRouter } from "expo-router";
import { CheckCircle2, Eye, EyeOff, Wallet } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { supabase } from "@/lib/supabase";
import { validateEmailFormat } from "@/lib/email";
import { CURRENCIES } from "@/constants/spendflow";
import type { CurrencyCode } from "@/types";
import { useAuth } from "@/providers/auth-provider";
import { FONT, MAX_AUTH_WIDTH, RADII } from "@/constants/theme";
import {
  Button,
  Card,
  CenteredColumn,
  ErrorBanner,
  InputField,
} from "@/components/primitives";

export default function SignupScreen() {
  const { colors, refreshSessionState } = useAuth();
  const insets = useSafeAreaInsets();
  const router = useRouter();

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [currency, setCurrency] = useState<CurrencyCode>("INR");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [needsConfirm, setNeedsConfirm] = useState(false);

  const handleSignUp = async () => {
    setError(null);
    if (fullName.trim().length < 2) {
      setError("Enter your full name.");
      return;
    }
    const emailErr = validateEmailFormat(email);
    if (emailErr) {
      setError(emailErr);
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }

    setSubmitting(true);
    try {
      const { data, error: signUpErr } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: "spendflow://auth/callback",
          data: {
            full_name: fullName.trim(),
            currency,
          },
        },
      });
      if (signUpErr) {
        setError(signUpErr.message);
        return;
      }
      if (!data.session) {
        setNeedsConfirm(true);
        return;
      }
      await refreshSessionState();
    } catch {
      setError("Unable to create account right now.");
    } finally {
      setSubmitting(false);
    }
  };

  if (needsConfirm) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.background,
          justifyContent: "center",
          padding: 20,
        }}
      >
        <CenteredColumn maxWidth={MAX_AUTH_WIDTH}>
          <Card
            style={{
              alignItems: "center",
              padding: 28,
              gap: 12,
              borderRadius: RADII.xl,
            }}
          >
            <View
              style={{
                width: 52,
                height: 52,
                borderRadius: 26,
                backgroundColor: colors.incomeSoft,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <CheckCircle2 size={26} color={colors.income} />
            </View>
            <Text
              style={{
                fontFamily: FONT.bold,
                fontSize: 20,
                letterSpacing: -0.4,
                color: colors.foreground,
              }}
            >
              Verify your email
            </Text>
            <Text
              style={{
                fontFamily: FONT.regular,
                fontSize: 13.5,
                color: colors.mutedForeground,
                textAlign: "center",
                lineHeight: 20,
              }}
            >
              We sent a verification link to your inbox. Confirm your email
              address, then come back and sign in.
            </Text>
            <Button
              title="Back to sign in"
              size="lg"
              style={{ marginTop: 6, width: "100%" }}
              onPress={() => router.replace("/(auth)/login")}
            />
          </Card>
        </CenteredColumn>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          flexGrow: 1,
          paddingTop: insets.top + 20,
          paddingBottom: insets.bottom + 24,
          paddingHorizontal: 20,
          justifyContent: "center",
        }}
      >
        <CenteredColumn maxWidth={MAX_AUTH_WIDTH} style={{ gap: 20 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <View
              style={{
                width: 36,
                height: 36,
                borderRadius: 11,
                borderCurve: "continuous",
                backgroundColor: colors.primary,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <Wallet size={18} color="#ffffff" strokeWidth={2.2} />
            </View>
            <Text
              style={{
                fontFamily: FONT.extrabold,
                fontSize: 18,
                letterSpacing: -0.4,
                color: colors.foreground,
              }}
            >
              SpendFlow
            </Text>
          </View>

          <Card style={{ padding: 24, gap: 16, borderRadius: RADII.xl }}>
            <View style={{ gap: 4 }}>
              <Text
                style={{
                  fontFamily: FONT.bold,
                  fontSize: 23,
                  letterSpacing: -0.5,
                  color: colors.foreground,
                }}
              >
                Create your account
              </Text>
              <Text
                style={{
                  fontFamily: FONT.regular,
                  fontSize: 13.5,
                  color: colors.mutedForeground,
                }}
              >
                Use a real email address — disposable emails are blocked.
              </Text>
            </View>

            {error ? <ErrorBanner message={error} /> : null}

            <InputField
              label="Full name"
              value={fullName}
              onChangeText={setFullName}
              placeholder="Alex Sharma"
            />

            <InputField
              label="Email address"
              value={email}
              onChangeText={setEmail}
              placeholder="you@gmail.com"
              autoCapitalize="none"
              keyboardType="email-address"
              autoComplete="email"
            />

            <InputField
              label="Password"
              value={password}
              onChangeText={setPassword}
              placeholder="At least 8 characters"
              secureTextEntry={!showPassword}
              autoCapitalize="none"
              rightAccessory={
                <Pressable
                  onPress={() => setShowPassword((prev) => !prev)}
                  hitSlop={8}
                >
                  {showPassword ? (
                    <EyeOff size={17} color={colors.subtleText} />
                  ) : (
                    <Eye size={17} color={colors.subtleText} />
                  )}
                </Pressable>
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
                Default currency
              </Text>
              <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 7 }}>
                {CURRENCIES.map((c) => {
                  const active = currency === c.code;
                  return (
                    <Pressable
                      key={c.code}
                      onPress={() => setCurrency(c.code)}
                      style={{
                        paddingHorizontal: 11,
                        paddingVertical: 7,
                        borderRadius: RADII.sm,
                        borderWidth: 1,
                        borderColor: active ? colors.primary : colors.border,
                        backgroundColor: active
                          ? colors.primarySoft
                          : colors.card,
                      }}
                    >
                      <Text
                        style={{
                          fontFamily: FONT.semibold,
                          fontSize: 12,
                          color: active
                            ? colors.primarySoftFg
                            : colors.foreground,
                        }}
                      >
                        {c.symbol} {c.code}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            <Button
              title="Create account"
              size="lg"
              loading={submitting}
              onPress={() => void handleSignUp()}
            />

            <View
              style={{ flexDirection: "row", justifyContent: "center", gap: 5 }}
            >
              <Text
                style={{
                  fontFamily: FONT.regular,
                  fontSize: 13,
                  color: colors.mutedForeground,
                }}
              >
                Already have an account?
              </Text>
              <Link href="/(auth)/login" asChild>
                <Pressable hitSlop={8}>
                  <Text
                    style={{
                      fontFamily: FONT.semibold,
                      fontSize: 13,
                      color: colors.primary,
                    }}
                  >
                    Sign in
                  </Text>
                </Pressable>
              </Link>
            </View>
          </Card>
        </CenteredColumn>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

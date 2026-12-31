import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from "react-native";
import { Link } from "expo-router";
import {
  Eye,
  EyeOff,
  Lock,
  Moon,
  Sun,
  Wallet,
} from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/auth-provider";
import { FONT, MAX_AUTH_WIDTH, RADII } from "@/constants/theme";
import {
  Button,
  Card,
  CenteredColumn,
  ErrorBanner,
  InputField,
} from "@/components/primitives";

export default function LoginScreen() {
  const { colors, isDark, setThemeMode, refreshSessionState } = useAuth();
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSignIn = async () => {
    setError(null);
    const trimmedEmail = email.trim();
    if (!trimmedEmail || !password) {
      setError("Enter both your email and password.");
      return;
    }
    setSubmitting(true);
    try {
      const { error: signInErr } = await supabase.auth.signInWithPassword({
        email: trimmedEmail,
        password,
      });
      if (signInErr) {
        setError(signInErr.message);
        return;
      }
      await refreshSessionState();
    } catch {
      setError("Unable to sign in right now. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <ScrollView
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          flexGrow: 1,
          paddingTop: insets.top + 16,
          paddingBottom: insets.bottom + 24,
          paddingHorizontal: 20,
          justifyContent: "center",
        }}
      >
        <CenteredColumn maxWidth={MAX_AUTH_WIDTH} style={{ gap: 24 }}>
          {/* Minimal header bar */}
          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
            }}
          >
            <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
              <View
                style={{
                  width: 38,
                  height: 38,
                  borderRadius: 11,
                  borderCurve: "continuous",
                  backgroundColor: colors.primary,
                  alignItems: "center",
                  justifyContent: "center",
                  boxShadow: "0 6px 16px rgba(51, 92, 255, 0.28)",
                }}
              >
                <Wallet size={19} color="#ffffff" strokeWidth={2.2} />
              </View>
              <Text
                style={{
                  fontFamily: FONT.extrabold,
                  fontSize: 19,
                  letterSpacing: -0.5,
                  color: colors.foreground,
                }}
              >
                SpendFlow
              </Text>
            </View>
            <Pressable
              onPress={() => setThemeMode(isDark ? "light" : "dark")}
              accessibilityLabel="Toggle theme"
              style={({ pressed }) => ({
                width: 36,
                height: 36,
                borderRadius: RADII.full,
                backgroundColor: colors.card,
                borderColor: colors.border,
                borderWidth: 1,
                alignItems: "center",
                justifyContent: "center",
                opacity: pressed ? 0.65 : 1,
              })}
            >
              {isDark ? (
                <Sun size={16} color={colors.foreground} />
              ) : (
                <Moon size={16} color={colors.foreground} />
              )}
            </Pressable>
          </View>

          {/* Refined Auth Card */}
          <Card style={{ padding: 24, gap: 18, borderRadius: RADII.xl }}>
            <View style={{ gap: 4 }}>
              <Text
                style={{
                  fontFamily: FONT.bold,
                  fontSize: 24,
                  letterSpacing: -0.6,
                  color: colors.foreground,
                }}
              >
                Welcome back
              </Text>
              <Text
                style={{
                  fontFamily: FONT.regular,
                  fontSize: 13.5,
                  color: colors.mutedForeground,
                  lineHeight: 19,
                }}
              >
                Sign in to manage your balances, budgets, and daily spending.
              </Text>
            </View>

            {error ? <ErrorBanner message={error} /> : null}

            <View style={{ gap: 14 }}>
              <InputField
                label="Email address"
                value={email}
                onChangeText={setEmail}
                placeholder="you@gmail.com"
                autoCapitalize="none"
                autoComplete="email"
                keyboardType="email-address"
              />

              <View style={{ gap: 6 }}>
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
                      fontSize: 12.5,
                      color: colors.foreground,
                    }}
                  >
                    Password
                  </Text>
                  <Link href="/(auth)/forgot-password" asChild>
                    <Pressable hitSlop={8}>
                      <Text
                        style={{
                          fontFamily: FONT.semibold,
                          fontSize: 12,
                          color: colors.primary,
                        }}
                      >
                        Forgot password?
                      </Text>
                    </Pressable>
                  </Link>
                </View>
                <InputField
                  value={password}
                  onChangeText={setPassword}
                  placeholder="Enter your password"
                  secureTextEntry={!showPassword}
                  autoCapitalize="none"
                  autoComplete="password"
                  rightAccessory={
                    <Pressable
                      onPress={() => setShowPassword((prev) => !prev)}
                      hitSlop={8}
                      accessibilityLabel={
                        showPassword ? "Hide password" : "Show password"
                      }
                    >
                      {showPassword ? (
                        <EyeOff size={17} color={colors.subtleText} />
                      ) : (
                        <Eye size={17} color={colors.subtleText} />
                      )}
                    </Pressable>
                  }
                />
              </View>
            </View>

            <Button
              title="Sign in"
              size="lg"
              loading={submitting}
              onPress={() => void handleSignIn()}
            />

            <View
              style={{
                flexDirection: "row",
                justifyContent: "center",
                alignItems: "center",
                gap: 5,
                paddingTop: 2,
              }}
            >
              <Text
                style={{
                  fontFamily: FONT.regular,
                  fontSize: 13,
                  color: colors.mutedForeground,
                }}
              >
                New to SpendFlow?
              </Text>
              <Link href="/(auth)/signup" asChild>
                <Pressable hitSlop={8}>
                  <Text
                    style={{
                      fontFamily: FONT.semibold,
                      fontSize: 13,
                      color: colors.primary,
                    }}
                  >
                    Create an account
                  </Text>
                </Pressable>
              </Link>
            </View>
          </Card>

          <View
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "center",
              gap: 6,
            }}
          >
            <Lock size={12} color={colors.subtleText} />
            <Text
              style={{
                fontFamily: FONT.medium,
                fontSize: 11.5,
                color: colors.subtleText,
              }}
            >
              Private account data protected with RLS &amp; 2FA
            </Text>
          </View>
        </CenteredColumn>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

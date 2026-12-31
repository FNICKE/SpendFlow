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
import { CheckCircle2 } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/auth-provider";
import { FONT, MAX_AUTH_WIDTH, RADII } from "@/constants/theme";
import { Button, Card, CenteredColumn, ErrorBanner, InputField } from "@/components/primitives";

export default function ForgotPasswordScreen() {
  const { colors } = useAuth();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async () => {
    setError(null);
    if (!email.trim().includes("@")) {
      setError("Enter a valid email address.");
      return;
    }
    setSubmitting(true);
    try {
      const { error: resetErr } = await supabase.auth.resetPasswordForEmail(
        email.trim(),
        { redirectTo: "spendflow://auth/callback" }
      );
      if (resetErr && resetErr.message.toLowerCase().includes("rate limit")) {
        setError(resetErr.message);
        return;
      }
      setSent(true);
    } catch {
      setError("Could not send reset link right now.");
    } finally {
      setSubmitting(false);
    }
  };

  if (sent) {
    return (
      <View
        style={{
          flex: 1,
          backgroundColor: colors.background,
          justifyContent: "center",
          padding: 20,
        }}
      >
        <Card style={{ alignItems: "center", padding: 28, gap: 12 }}>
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
              fontFamily: FONT.extrabold,
              fontSize: 21,
              letterSpacing: -0.45,
              color: colors.foreground,
            }}
          >
            Check your email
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
            If an account exists for that email address, we sent a password
            reset link.
          </Text>
          <Button
            title="Back to sign in"
            style={{ marginTop: 6, width: "100%" }}
            onPress={() => router.replace("/(auth)/login")}
          />
        </Card>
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
        <CenteredColumn maxWidth={MAX_AUTH_WIDTH}>
        <Card style={{ padding: 24, gap: 16, borderRadius: RADII.xl }}>
          <View>
            <Text
              style={{
                fontFamily: FONT.bold,
                fontSize: 23,
                letterSpacing: -0.5,
                color: colors.foreground,
              }}
            >
              Forgot password?
            </Text>
            <Text
              style={{
                fontFamily: FONT.regular,
                fontSize: 13.5,
                color: colors.mutedForeground,
                marginTop: 4,
              }}
            >
              Enter your email and we&apos;ll send a link to reset your
              password.
            </Text>
          </View>

          {error ? <ErrorBanner message={error} /> : null}

          <InputField
            label="Email"
            value={email}
            onChangeText={setEmail}
            placeholder="you@gmail.com"
            autoCapitalize="none"
            keyboardType="email-address"
          />

          <Button
            title="Send reset link"
            size="lg"
            loading={submitting}
            onPress={() => void handleSubmit()}
          />

          <View
            style={{ flexDirection: "row", justifyContent: "center", gap: 4 }}
          >
            <Text
              style={{
                fontFamily: FONT.regular,
                fontSize: 13,
                color: colors.mutedForeground,
              }}
            >
              Remember your password?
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

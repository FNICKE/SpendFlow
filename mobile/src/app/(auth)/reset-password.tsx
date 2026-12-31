import React, { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
} from "react-native";
import { useRouter } from "expo-router";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/auth-provider";
import { FONT, MAX_AUTH_WIDTH, RADII } from "@/constants/theme";
import { Button, Card, CenteredColumn, ErrorBanner, InputField } from "@/components/primitives";

export default function ResetPasswordScreen() {
  const { colors, session, needsMfa } = useAuth();
  const insets = useSafeAreaInsets();
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleUpdate = async () => {
    setError(null);
    if (!session) {
      setError("Your reset link has expired. Please request a new one.");
      return;
    }
    if (password.length < 8) {
      setError("Password must be at least 8 characters.");
      return;
    }
    if (password !== confirm) {
      setError("Passwords do not match.");
      return;
    }
    setSubmitting(true);
    try {
      const { error: updateErr } = await supabase.auth.updateUser({ password });
      if (updateErr) {
        setError(updateErr.message);
        return;
      }
      Alert.alert("Password updated", "Your new password is active.");
      router.replace(needsMfa ? "/(auth)/mfa-verify" : "/(tabs)");
    } catch {
      setError("Unable to update password right now.");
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
              Set a new password
            </Text>
            <Text
              style={{
                fontFamily: FONT.regular,
                fontSize: 13.5,
                color: colors.mutedForeground,
                marginTop: 4,
              }}
            >
              Choose a strong password with at least 8 characters.
            </Text>
          </View>

          {error ? <ErrorBanner message={error} /> : null}

          <InputField
            label="New password"
            value={password}
            onChangeText={setPassword}
            secureTextEntry
            placeholder="At least 8 characters"
          />

          <InputField
            label="Confirm new password"
            value={confirm}
            onChangeText={setConfirm}
            secureTextEntry
            placeholder="Re-enter your new password"
          />

          <Button
            title="Update password"
            size="lg"
            loading={submitting}
            onPress={() => void handleUpdate()}
          />

          <Button
            title="Cancel"
            variant="ghost"
            onPress={() => router.back()}
          />
        </Card>
        </CenteredColumn>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

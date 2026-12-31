import React, { useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
} from "react-native";
import { ShieldCheck, LogOut } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { supabase } from "@/lib/supabase";
import { useAuth } from "@/providers/auth-provider";
import { FONT, MAX_AUTH_WIDTH, RADII } from "@/constants/theme";
import { Button, Card, CenteredColumn, ErrorBanner, InputField } from "@/components/primitives";

export default function MfaVerifyScreen() {
  const { colors, refreshSessionState, signOut } = useAuth();
  const insets = useSafeAreaInsets();
  const [code, setCode] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleVerify = async () => {
    setError(null);
    const cleaned = code.replace(/\s+/g, "");
    if (!/^\d{6}$/.test(cleaned)) {
      setError("Enter the 6-digit code from your authenticator app.");
      return;
    }

    setLoading(true);
    try {
      const { data: factorsData, error: listErr } =
        await supabase.auth.mfa.listFactors();
      if (listErr) {
        setError(listErr.message);
        return;
      }
      const verifiedTotp = factorsData.totp.find(
        (f) => f.status === "verified"
      );
      if (!verifiedTotp) {
        await refreshSessionState();
        return;
      }

      const { data: challenge, error: chErr } =
        await supabase.auth.mfa.challenge({ factorId: verifiedTotp.id });
      if (chErr) {
        setError(chErr.message);
        return;
      }

      const { error: verifyErr } = await supabase.auth.mfa.verify({
        factorId: verifiedTotp.id,
        challengeId: challenge.id,
        code: cleaned,
      });
      if (verifyErr) {
        setError("Invalid authenticator code. Please try again.");
        return;
      }

      await refreshSessionState();
    } catch {
      setError("Verification failed. Please try again.");
    } finally {
      setLoading(false);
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
          <View style={{ alignItems: "center", gap: 10 }}>
            <View
              style={{
                width: 52,
                height: 52,
                borderRadius: 16,
                backgroundColor: colors.primarySoft,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <ShieldCheck size={26} color={colors.primarySoftFg} />
            </View>
            <Text
              style={{
                fontFamily: FONT.bold,
                fontSize: 22,
                letterSpacing: -0.45,
                color: colors.foreground,
                textAlign: "center",
              }}
            >
              Two-factor verification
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
              Enter the 6-digit code from Google Authenticator, Authy, or
              1Password to unlock your account.
            </Text>
          </View>

          {error ? <ErrorBanner message={error} /> : null}

          <InputField
            label="6-digit authenticator code"
            value={code}
            onChangeText={(t) => setCode(t.replace(/\D/g, "").slice(0, 6))}
            keyboardType="number-pad"
            maxLength={6}
            placeholder="000000"
            style={{
              textAlign: "center",
              fontFamily: FONT.bold,
              fontSize: 22,
              letterSpacing: 8,
            }}
          />

          <Button
            title="Verify & continue"
            size="lg"
            loading={loading}
            onPress={() => void handleVerify()}
          />

          <Button
            title="Sign out"
            variant="ghost"
            icon={<LogOut size={16} color={colors.mutedForeground} />}
            onPress={() => void signOut()}
          />
        </Card>
        </CenteredColumn>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

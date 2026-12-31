import React from "react";
import { KeyboardAvoidingView, Platform, View } from "react-native";
import { AssistantPanel } from "@/components/floating-assistant";
import { MAX_APP_WIDTH } from "@/constants/theme";
import { useAuth } from "@/providers/auth-provider";

export default function AssistantScreen() {
  const { colors } = useAuth();
  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={90}
      style={{ flex: 1, backgroundColor: colors.background }}
    >
      <View
        style={{
          flex: 1,
          width: "100%",
          maxWidth: MAX_APP_WIDTH + 32,
          alignSelf: "center",
        }}
      >
        <AssistantPanel />
      </View>
    </KeyboardAvoidingView>
  );
}

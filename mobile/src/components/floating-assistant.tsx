import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import Svg, { Circle, Path } from "react-native-svg";
import { LinearGradient } from "expo-linear-gradient";
import * as Clipboard from "expo-clipboard";
import * as Haptics from "expo-haptics";
import { Copy, Send, Trash2, X } from "lucide-react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  API_BASE_URL,
  secureStorageAdapter,
  supabase,
} from "@/lib/supabase";
import { getLocalTodayString } from "@/lib/format";
import { useAuth } from "@/providers/auth-provider";
import { useNav } from "@/providers/nav-provider";
import { FONT, MAX_APP_WIDTH, RADII } from "@/constants/theme";

interface ChatMsg {
  id: string;
  role: "user" | "assistant";
  content: string;
}

const QUICK_PROMPTS = [
  "How am I doing financially this month?",
  "Which budget is close to the limit?",
  "Where am I spending the most?",
  "Show my account balances",
];

function makeId(prefix: string) {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
}

/**
 * Custom crisp SVG assistant icon — clean rounded chat bubble with
 * friendly eyes and a small corner spark (no generic stock icon).
 */
export function SpendFlowBotIcon({
  size = 24,
  color = "#ffffff",
  sparkColor = "#c5d6ff",
}: {
  size?: number;
  color?: string;
  sparkColor?: string;
}) {
  return (
    <Svg width={size} height={size} viewBox="0 0 28 28" fill="none">
      {/* Main rounded chat bubble */}
      <Path
        d="M14 4.2C8.48 4.2 4 8.05 4 12.8c0 2.02.82 3.88 2.2 5.34-.16 1.48-.8 3.07-1.45 4.02a.55.55 0 0 0 .54.85c1.98-.28 3.82-1.08 5.05-1.82 1.15.27 2.38.41 3.66.41 5.52 0 10-3.85 10-8.6 0-4.75-4.48-8.8-10-8.8Z"
        stroke={color}
        strokeWidth="2.1"
        strokeLinejoin="round"
      />
      {/* Friendly balanced AI eyes */}
      <Circle cx="10.6" cy="12.7" r="1.45" fill={color} />
      <Circle cx="17.4" cy="12.7" r="1.45" fill={color} />
      {/* Subtle 4-point accent spark top-right */}
      <Path
        d="M23.5 1.8c.2 1.45.85 2.1 2.3 2.3-1.45.2-2.1.85-2.3 2.3-.2-1.45-.85-2.1-2.3-2.3 1.45-.2 2.1-.85 2.3-2.3Z"
        fill={sparkColor}
      />
    </Svg>
  );
}

/**
 * Safe inline markdown renderer for headings, **bold**, `code`,
 * numbered/bullet lists, and compact table rows (no raw HTML or ugly pipes).
 */
function renderInlineTokens(
  text: string,
  strongColor: string,
  codeBg: string,
  keyPrefix: string
) {
  const parts = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return parts.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <Text
          key={`${keyPrefix}-b-${idx}`}
          style={{ fontFamily: FONT.semibold, color: strongColor }}
        >
          {part.slice(2, -2)}
        </Text>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <Text
          key={`${keyPrefix}-c-${idx}`}
          style={{
            fontFamily: FONT.medium,
            backgroundColor: codeBg,
            color: strongColor,
          }}
        >
          {` ${part.slice(1, -1)} `}
        </Text>
      );
    }
    return <React.Fragment key={`${keyPrefix}-t-${idx}`}>{part}</React.Fragment>;
  });
}

function FormattedReply({
  content,
  textColor,
  strongColor,
  codeBg,
  borderColor,
}: {
  content: string;
  textColor: string;
  strongColor: string;
  codeBg: string;
  borderColor: string;
}) {
  const cleanedContent = content.replace(/<think>[\s\S]*?<\/think>/gi, "").trim();
  const lines = cleanedContent.split("\n");

  return (
    <View style={{ gap: 6, width: "100%" }}>
      {lines.map((rawLine, lineIdx) => {
        const trimmed = rawLine.trim();
        if (!trimmed) return <View key={lineIdx} style={{ height: 4 }} />;

        // Skip markdown table divider rows like | --- | --- |
        if (/^\|?[\s:-]+\|[\s|:-]+\|?$/.test(trimmed)) return null;

        // Render compact table row cleanly with full horizontal width
        if (trimmed.startsWith("|") && trimmed.endsWith("|")) {
          const cells = trimmed
            .slice(1, -1)
            .split("|")
            .map((c) => c.trim())
            .filter(Boolean);
          if (cells.length === 0) return null;
          return (
            <View
              key={lineIdx}
              style={{
                flexDirection: "row",
                alignItems: "flex-start",
                justifyContent: "space-between",
                width: "100%",
                gap: 10,
                paddingVertical: 6,
                borderBottomWidth: StyleSheet.hairlineWidth,
                borderBottomColor: borderColor,
              }}
            >
              {cells.map((cell, cIdx) => (
                <Text
                  key={cIdx}
                  selectable
                  style={{
                    flexShrink: 1,
                    flexGrow: cIdx === 0 ? 1 : 0,
                    textAlign:
                      cIdx === cells.length - 1 && cells.length > 1
                        ? "right"
                        : "left",
                    fontFamily: cIdx === 0 ? FONT.medium : FONT.semibold,
                    fontSize: 12.5,
                    lineHeight: 18,
                    color: textColor,
                    fontVariant: ["tabular-nums"],
                  }}
                >
                  {renderInlineTokens(cell, strongColor, codeBg, `tb-${lineIdx}-${cIdx}`)}
                </Text>
              ))}
            </View>
          );
        }

        // Clean heading line
        if (/^#{1,3}\s+/.test(trimmed)) {
          const headingText = trimmed.replace(/^#{1,3}\s+/, "");
          return (
            <Text
              key={lineIdx}
              selectable
              style={{
                fontFamily: FONT.bold,
                fontSize: 14,
                lineHeight: 20,
                color: strongColor,
                marginTop: lineIdx > 0 ? 4 : 0,
              }}
            >
              {renderInlineTokens(headingText, strongColor, codeBg, `h-${lineIdx}`)}
            </Text>
          );
        }

        // Bullet or numbered list item
        const numberedMatch = trimmed.match(/^(\d+\.)\s+(.*)$/);
        const isBullet = /^[-*•]\s+/.test(trimmed);
        if (numberedMatch || isBullet) {
          const marker = numberedMatch ? numberedMatch[1] : "•";
          const bodyText = numberedMatch
            ? numberedMatch[2]
            : trimmed.replace(/^[-*•]\s+/, "");
          return (
            <View
              key={lineIdx}
              style={{
                flexDirection: "row",
                alignItems: "flex-start",
                width: "100%",
                gap: 7,
                paddingLeft: 2,
              }}
            >
              <Text
                style={{
                  fontFamily: FONT.bold,
                  fontSize: 13.5,
                  lineHeight: 20.5,
                  color: strongColor,
                  minWidth: numberedMatch ? 18 : 8,
                }}
              >
                {marker}
              </Text>
              <Text
                selectable
                style={{
                  flexShrink: 1,
                  flexGrow: 1,
                  fontFamily: FONT.regular,
                  fontSize: 13.5,
                  lineHeight: 20.5,
                  color: textColor,
                }}
              >
                {renderInlineTokens(bodyText, strongColor, codeBg, `l-${lineIdx}`)}
              </Text>
            </View>
          );
        }

        // Normal paragraph line — no flex-row wrapper so Android Yoga wraps naturally
        return (
          <Text
            key={lineIdx}
            selectable
            style={{
              fontFamily: FONT.regular,
              fontSize: 13.5,
              lineHeight: 20.5,
              color: textColor,
            }}
          >
            {renderInlineTokens(trimmed, strongColor, codeBg, `p-${lineIdx}`)}
          </Text>
        );
      })}
    </View>
  );
}

export function AssistantPanel({
  showHeader = false,
  onClose,
}: {
  showHeader?: boolean;
  onClose?: () => void;
}) {
  const { session, user, profile, colors } = useAuth();
  const insets = useSafeAreaInsets();
  const scrollRef = useRef<React.ComponentRef<typeof ScrollView> | null>(null);
  const storageKey = user
    ? `spendflow-assistant-history:${user.id}`
    : "spendflow-assistant-anon";

  const [messages, setMessages] = useState<ChatMsg[]>([]);
  const [input, setInput] = useState("");
  const [sending, setSending] = useState(false);

  useEffect(() => {
    let active = true;
    void secureStorageAdapter.getItem(storageKey).then((raw) => {
      if (!active || !raw) return;
      try {
        const parsed = JSON.parse(raw) as ChatMsg[];
        if (Array.isArray(parsed)) setMessages(parsed.slice(-20));
      } catch {
        // ignore corrupt cache
      }
    });
    return () => {
      active = false;
    };
  }, [storageKey]);

  useEffect(() => {
    if (messages.length > 0) {
      void secureStorageAdapter.setItem(
        storageKey,
        JSON.stringify(messages.slice(-20))
      );
      setTimeout(() => scrollRef.current?.scrollToEnd({ animated: true }), 80);
    }
  }, [messages, storageKey]);

  const clearChat = async () => {
    setMessages([]);
    await secureStorageAdapter.removeItem(storageKey);
  };

  const sendMessage = async (override?: string) => {
    const text = (override ?? input).trim();
    if (!text || sending) return;

    if (!API_BASE_URL) {
      Alert.alert(
        "API URL missing",
        "Set EXPO_PUBLIC_API_URL in mobile/.env to your SpendFlow server URL."
      );
      return;
    }

    const userMsg: ChatMsg = { id: makeId("u"), role: "user", content: text };
    const assistantId = makeId("a");
    const history = [...messages, userMsg];

    setInput("");
    setMessages([
      ...history,
      { id: assistantId, role: "assistant", content: "" },
    ]);
    setSending(true);

    try {
      const postChat = async (accessToken: string | undefined) => {
        return fetch(`${API_BASE_URL}/api/chat`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            Accept: "application/json, text/plain",
            ...(accessToken
              ? { Authorization: `Bearer ${accessToken}` }
              : {}),
          },
          body: JSON.stringify({
            stream: false,
            clientDate: getLocalTodayString(),
            messages: history.slice(-20).map((m) => ({
              role: m.role,
              content: m.content,
            })),
          }),
        });
      };

      // Always grab a fresh access token (not a potentially stale React context token)
      const { data: sessionData } = await supabase.auth.getSession();
      let token = sessionData.session?.access_token ?? session?.access_token;
      let response = await postChat(token);

      // Retry once after refreshing the Supabase session if token expired
      if (response.status === 401) {
        const { data: refreshed } = await supabase.auth.refreshSession();
        if (refreshed.session?.access_token) {
          token = refreshed.session.access_token;
          response = await postChat(token);
        }
      }

      if (!response.ok) {
        let errText = `Request failed (${response.status}). Please try again.`;
        try {
          const json = (await response.json()) as { error?: string };
          if (json.error) errText = `${json.error} (${response.status})`;
        } catch {
          const raw = await response.text().catch(() => "");
          if (raw.trim()) errText = `${raw.trim().slice(0, 180)} (${response.status})`;
        }
        if (response.status === 401) {
          errText =
            "Your login session expired (401). Please sign out and sign back in, then try again.";
        }
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, content: errText } : m
          )
        );
        return;
      }

      const contentType = response.headers.get("content-type") ?? "";
      let replyText = "";
      if (contentType.includes("application/json")) {
        const json = (await response.json()) as { reply?: string };
        replyText = json.reply?.trim() ?? "";
      } else {
        replyText = (await response.text()).trim();
      }

      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                content:
                  replyText || "I didn't receive a reply. Please try again.",
              }
            : m
        )
      );
    } catch (err) {
      const detail = err instanceof Error ? err.message : String(err);
      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantId
            ? {
                ...m,
                content: `Connection error reaching ${API_BASE_URL}/api/chat — ${detail}`,
              }
            : m
        )
      );
    } finally {
      setSending(false);
    }
  };

  const firstName =
    (profile?.full_name || user?.email?.split("@")[0] || "there").split(" ")[0];

  return (
    <View style={{ flex: 1, backgroundColor: colors.background }}>
      {showHeader ? (
        <View
          style={{
            flexDirection: "row",
            alignItems: "center",
            justifyContent: "space-between",
            paddingHorizontal: 16,
            paddingVertical: 13,
            backgroundColor: colors.sidebar,
            borderBottomWidth: StyleSheet.hairlineWidth,
            borderBottomColor: colors.border,
          }}
        >
          <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
            <LinearGradient
              colors={colors.heroGradient}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 1 }}
              style={{
                width: 36,
                height: 36,
                borderRadius: 11,
                alignItems: "center",
                justifyContent: "center",
              }}
            >
              <SpendFlowBotIcon size={21} color="#ffffff" sparkColor="#dbe7ff" />
            </LinearGradient>
            <View>
              <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
                <Text
                  style={{
                    fontFamily: FONT.bold,
                    fontSize: 15,
                    letterSpacing: -0.25,
                    color: colors.foreground,
                  }}
                >
                  SpendFlow AI
                </Text>
                <View
                  style={{
                    width: 7,
                    height: 7,
                    borderRadius: 3.5,
                    backgroundColor: colors.chartIncome,
                  }}
                />
              </View>
              <Text
                style={{
                  fontFamily: FONT.medium,
                  fontSize: 11,
                  color: colors.subtleText,
                }}
              >
                Private · Your account only
              </Text>
            </View>
          </View>

          <View style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
            {messages.length > 0 ? (
              <Pressable
                onPress={() => void clearChat()}
                hitSlop={8}
                accessibilityLabel="Clear conversation"
                style={({ pressed }) => ({
                  width: 32,
                  height: 32,
                  borderRadius: RADII.full,
                  backgroundColor: colors.muted,
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: pressed ? 0.6 : 1,
                })}
              >
                <Trash2 size={15} color={colors.mutedForeground} />
              </Pressable>
            ) : null}
            {onClose ? (
              <Pressable
                onPress={onClose}
                hitSlop={8}
                accessibilityLabel="Close chat"
                style={({ pressed }) => ({
                  width: 32,
                  height: 32,
                  borderRadius: RADII.full,
                  backgroundColor: colors.muted,
                  alignItems: "center",
                  justifyContent: "center",
                  opacity: pressed ? 0.6 : 1,
                })}
              >
                <X size={16} color={colors.foreground} />
              </Pressable>
            ) : null}
          </View>
        </View>
      ) : null}

      <ScrollView
        ref={scrollRef}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={{
          padding: 16,
          gap: 12,
          paddingBottom: 20,
        }}
      >
        {messages.length === 0 ? (
          <View style={{ gap: 12 }}>
            <View
              style={{
                backgroundColor: colors.card,
                borderWidth: 1,
                borderColor: colors.border,
                borderRadius: RADII.lg,
                padding: 16,
                gap: 5,
              }}
            >
              <Text
                style={{
                  fontFamily: FONT.bold,
                  fontSize: 15,
                  color: colors.foreground,
                }}
              >
                Hi {firstName}!
              </Text>
              <Text
                style={{
                  fontFamily: FONT.regular,
                  fontSize: 13,
                  color: colors.mutedForeground,
                  lineHeight: 19,
                }}
              >
                Ask me about your balances, monthly spending, budget alerts, or
                how to use any SpendFlow feature.
              </Text>
            </View>
            <View style={{ gap: 8 }}>
              <Text
                style={{
                  fontFamily: FONT.semibold,
                  fontSize: 11,
                  letterSpacing: 0.6,
                  textTransform: "uppercase",
                  color: colors.subtleText,
                  paddingLeft: 2,
                }}
              >
                Quick Questions
              </Text>
              {QUICK_PROMPTS.map((prompt) => (
                <Pressable
                  key={prompt}
                  onPress={() => void sendMessage(prompt)}
                  style={({ pressed }) => ({
                    paddingVertical: 12,
                    paddingHorizontal: 14,
                    borderRadius: RADII.md,
                    borderWidth: 1,
                    borderColor: colors.border,
                    backgroundColor: pressed ? colors.primarySoft : colors.card,
                  })}
                >
                  <Text
                    style={{
                      fontFamily: FONT.medium,
                      fontSize: 13,
                      color: colors.foreground,
                    }}
                  >
                    {prompt}
                  </Text>
                </Pressable>
              ))}
            </View>
          </View>
        ) : (
          messages.map((msg) => {
            const isUser = msg.role === "user";
            return (
              <View
                key={msg.id}
                style={{
                  alignItems: isUser ? "flex-end" : "flex-start",
                  gap: 4,
                }}
              >
                <View
                  style={{
                    width:
                      !isUser &&
                      (msg.content.includes("\n") ||
                        msg.content.includes("|") ||
                        msg.content.length > 36)
                        ? "92%"
                        : undefined,
                    maxWidth: "92%",
                    backgroundColor: isUser ? colors.primary : colors.card,
                    borderWidth: isUser ? 0 : 1,
                    borderColor: colors.border,
                    borderRadius: RADII.lg,
                    borderBottomRightRadius: isUser ? 5 : RADII.lg,
                    borderBottomLeftRadius: isUser ? RADII.lg : 5,
                    paddingHorizontal: 14,
                    paddingVertical: 10,
                    boxShadow: isUser ? undefined : colors.cardShadow,
                  }}
                >
                  {isUser ? (
                    <Text
                      selectable
                      style={{
                        fontFamily: FONT.medium,
                        fontSize: 13.5,
                        lineHeight: 20,
                        color: "#ffffff",
                      }}
                    >
                      {msg.content}
                    </Text>
                  ) : msg.content ? (
                    <FormattedReply
                      content={msg.content}
                      textColor={colors.foreground}
                      strongColor={colors.foreground}
                      codeBg={colors.muted}
                      borderColor={colors.border}
                    />
                  ) : (
                    <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
                      <ActivityIndicator size="small" color={colors.primary} />
                      <Text
                        style={{
                          fontFamily: FONT.medium,
                          fontSize: 13,
                          color: colors.subtleText,
                        }}
                      >
                        Thinking...
                      </Text>
                    </View>
                  )}
                </View>

                {!isUser && msg.content ? (
                  <Pressable
                    onPress={() => {
                      void Clipboard.setStringAsync(msg.content);
                      Alert.alert("Copied", "Reply copied to clipboard.");
                    }}
                    style={{
                      flexDirection: "row",
                      alignItems: "center",
                      gap: 4,
                      paddingHorizontal: 4,
                    }}
                  >
                    <Copy size={11} color={colors.subtleText} />
                    <Text
                      style={{
                        fontFamily: FONT.medium,
                        fontSize: 11,
                        color: colors.subtleText,
                      }}
                    >
                      Copy
                    </Text>
                  </Pressable>
                ) : null}
              </View>
            );
          })
        )}
      </ScrollView>

      <View
        style={{
          flexDirection: "row",
          alignItems: "flex-end",
          gap: 8,
          paddingHorizontal: 12,
          paddingTop: 10,
          paddingBottom: Math.max(12, insets.bottom),
          backgroundColor: colors.card,
          borderTopWidth: StyleSheet.hairlineWidth,
          borderTopColor: colors.border,
        }}
      >
        <TextInput
          value={input}
          onChangeText={setInput}
          placeholder="Ask about your finances..."
          placeholderTextColor={colors.subtleText}
          multiline
          maxLength={2000}
          style={{
            flex: 1,
            maxHeight: 110,
            minHeight: 42,
            borderRadius: RADII.md,
            borderWidth: 1,
            borderColor: colors.border,
            backgroundColor: colors.background,
            color: colors.foreground,
            fontFamily: FONT.medium,
            paddingHorizontal: 12,
            paddingVertical: 10,
            fontSize: 13.5,
          }}
        />
        <Pressable
          onPress={() => void sendMessage()}
          disabled={!input.trim() || sending}
          accessibilityLabel="Send message"
          style={({ pressed }) => ({
            width: 42,
            height: 42,
            borderRadius: RADII.md,
            backgroundColor: colors.primary,
            alignItems: "center",
            justifyContent: "center",
            opacity: !input.trim() || sending ? 0.42 : pressed ? 0.8 : 1,
          })}
        >
          <Send size={17} color="#ffffff" />
        </Pressable>
      </View>
    </View>
  );
}

/**
 * Global floating AI button + popup modal mounted across ALL signed-in pages.
 */
export function FloatingAssistant({ inTabs }: { inTabs: boolean }) {
  const { colors } = useAuth();
  const { isWideLayout } = useNav();
  const insets = useSafeAreaInsets();
  const [open, setOpen] = useState(false);

  const bottomOffset = isWideLayout
    ? 24
    : inTabs
      ? Math.max(insets.bottom, 12) + 84
      : Math.max(insets.bottom, 16) + 12;

  const handleOpen = () => {
    if (process.env.EXPO_OS === "ios") {
      void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
    }
    setOpen(true);
  };

  return (
    <>
      {!open ? (
        <Pressable
          onPress={handleOpen}
          accessibilityRole="button"
          accessibilityLabel="Open SpendFlow AI chat"
          style={({ pressed }) => ({
            position: "absolute",
            right: 18,
            bottom: bottomOffset,
            zIndex: 50,
            transform: [{ scale: pressed ? 0.92 : 1 }],
            boxShadow: "0 10px 26px rgba(45, 83, 245, 0.42)",
            borderRadius: 28,
          })}
        >
          <LinearGradient
            colors={colors.heroGradient}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 1 }}
            style={{
              width: 54,
              height: 54,
              borderRadius: 27,
              alignItems: "center",
              justifyContent: "center",
              borderWidth: 1.5,
              borderColor: "rgba(255, 255, 255, 0.28)",
            }}
          >
            <SpendFlowBotIcon size={26} color="#ffffff" sparkColor="#dbe7ff" />
          </LinearGradient>
        </Pressable>
      ) : null}

      <Modal
        visible={open}
        transparent
        animationType="slide"
        onRequestClose={() => setOpen(false)}
      >
        <KeyboardAvoidingView
          behavior={Platform.OS === "ios" ? "padding" : "height"}
          style={styles.backdrop}
        >
          <Pressable
            style={[styles.scrim, { backgroundColor: colors.overlay }]}
            onPress={() => setOpen(false)}
          />
          <View
            style={{
              height: "80%",
              maxHeight: 680,
              width: "100%",
              maxWidth: MAX_APP_WIDTH + 20,
              alignSelf: "center",
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              overflow: "hidden",
              borderWidth: 1,
              borderBottomWidth: 0,
              borderColor: colors.border,
              backgroundColor: colors.background,
            }}
          >
            <AssistantPanel showHeader onClose={() => setOpen(false)} />
          </View>
        </KeyboardAvoidingView>
      </Modal>
    </>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
  },
  scrim: {
    ...StyleSheet.absoluteFill,
  },
});

"use client";

import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import {
  Check,
  Copy,
  Maximize2,
  Minimize2,
  Send,
  Sparkles,
  Square,
  Trash2,
  X,
} from "lucide-react";
import { cn, getLocalTodayString } from "@/lib/utils";
import { Button } from "@/components/ui/primitives";

interface ChatMessage {
  id: string;
  role: "user" | "assistant";
  content: string;
}

const LEGACY_STORAGE_KEY = "spendflow-assistant-history";

export function assistantStorageKey(userId: string) {
  return `spendflow-assistant-history:${userId}`;
}

const QUICK_PROMPTS = [
  "How am I doing financially this month?",
  "Which budget is close to the limit?",
  "Where am I spending the most?",
  "Show my account balances",
  "How do recurring rules & transfers work?",
];

function renderInline(text: string): React.ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`)/g);
  return tokens.map((part, idx) => {
    if (part.startsWith("**") && part.endsWith("**") && part.length > 4) {
      return (
        <strong key={idx} className="font-semibold text-foreground">
          {part.slice(2, -2)}
        </strong>
      );
    }
    if (part.startsWith("`") && part.endsWith("`") && part.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-muted px-1 py-0.5 font-mono text-[0.6875rem] text-foreground"
        >
          {part.slice(1, -1)}
        </code>
      );
    }
    return <span key={idx}>{part}</span>;
  });
}

function SafeMarkdown({ content }: { content: string }) {
  const lines = content.split("\n");
  const elements: React.ReactNode[] = [];
  let listItems: { ordered: boolean; text: string }[] = [];

  const flushList = (keyPrefix: number) => {
    if (listItems.length === 0) return;
    const ordered = listItems[0].ordered;
    const Tag = ordered ? "ol" : "ul";
    elements.push(
      <Tag
        key={`list-${keyPrefix}`}
        className={cn(
          "my-1.5 space-y-1 pl-4",
          ordered ? "list-decimal" : "list-disc"
        )}
      >
        {listItems.map((item, idx) => (
          <li key={idx} className="leading-relaxed">
            {renderInline(item.text)}
          </li>
        ))}
      </Tag>
    );
    listItems = [];
  };

  lines.forEach((rawLine, idx) => {
    const line = rawLine.trim();
    if (!line) {
      flushList(idx);
      return;
    }

    const bulletMatch = line.match(/^[-*•]\s+(.*)$/);
    const orderedMatch = line.match(/^\d+\.\s+(.*)$/);
    if (bulletMatch) {
      if (listItems.length > 0 && listItems[0].ordered) flushList(idx);
      listItems.push({ ordered: false, text: bulletMatch[1] });
      return;
    }
    if (orderedMatch) {
      if (listItems.length > 0 && !listItems[0].ordered) flushList(idx);
      listItems.push({ ordered: true, text: orderedMatch[1] });
      return;
    }

    flushList(idx);

    const headingMatch = line.match(/^#{1,3}\s+(.*)$/);
    if (headingMatch) {
      elements.push(
        <p key={`h-${idx}`} className="mt-2 font-bold text-foreground first:mt-0">
          {renderInline(headingMatch[1])}
        </p>
      );
      return;
    }

    elements.push(
      <p key={`p-${idx}`} className="my-1 leading-relaxed first:mt-0 last:mb-0">
        {renderInline(line)}
      </p>
    );
  });

  flushList(lines.length);
  return <div className="space-y-0.5 text-[0.8125rem]">{elements}</div>;
}

export function SpendFlowAssistant({
  userId,
  firstName,
}: {
  userId: string;
  firstName: string;
}) {
  const storageKey = assistantStorageKey(userId);
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState("");
  const [isStreaming, setIsStreaming] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const hydratedRef = useRef(false);

  const openAssistant = () => {
    if (!hydratedRef.current) {
      hydratedRef.current = true;
      try {
        // Drop legacy shared key so previous users' chats never leak across accounts
        sessionStorage.removeItem(LEGACY_STORAGE_KEY);
        const saved = sessionStorage.getItem(storageKey);
        if (saved) {
          const parsed = JSON.parse(saved) as ChatMessage[];
          if (Array.isArray(parsed)) {
            const seen = new Set<string>();
            const deduped = parsed.slice(-20).map((msg) => {
              if (!msg.id || seen.has(msg.id)) {
                return { ...msg, id: `${msg.role === "user" ? "u" : "a"}-${crypto.randomUUID()}` };
              }
              seen.add(msg.id);
              return msg;
            });
            setMessages(deduped);
          }
        }
      } catch {
        // ignore session storage errors
      }
    }
    setOpen(true);
  };

  // Persist conversation during current browser session (scoped to userId)
  useEffect(() => {
    if (!hydratedRef.current) return;
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(messages.slice(-20)));
    } catch {
      // ignore
    }
  }, [messages, storageKey]);

  // Auto-scroll to newest message
  useEffect(() => {
    if (open) {
      endRef.current?.scrollIntoView({ behavior: "smooth" });
    }
  }, [messages, open, isStreaming]);

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 60);
    }
  }, [open]);

  const stopStreaming = () => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
  };

  const clearChat = () => {
    stopStreaming();
    setMessages([]);
    try {
      sessionStorage.removeItem(storageKey);
    } catch {
      // ignore
    }
  };

  const copyMessage = async (msg: ChatMessage) => {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedId(msg.id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      toast.error("Could not copy message.");
    }
  };

  const sendMessage = async (overrideText?: string) => {
    const text = (overrideText ?? input).trim();
    if (!text || isStreaming) return;

    const userMsg: ChatMessage = {
      id: `u-${crypto.randomUUID()}`,
      role: "user",
      content: text,
    };
    const assistantId = `a-${crypto.randomUUID()}`;
    const nextHistory = [...messages, userMsg];

    setInput("");
    setMessages([
      ...nextHistory,
      { id: assistantId, role: "assistant", content: "" },
    ]);
    setIsStreaming(true);

    const controller = new AbortController();
    abortRef.current = controller;

    try {
      const response = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          clientDate: getLocalTodayString(),
          messages: nextHistory.slice(-20).map((m) => ({
            role: m.role,
            content: m.content,
          })),
        }),
      });

      if (!response.ok || !response.body) {
        let errMsg = "Assistant could not respond right now.";
        try {
          const data = (await response.json()) as { error?: string };
          if (data.error) errMsg = data.error;
        } catch {
          // ignore parse error
        }
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, content: `⚠️ ${errMsg}` } : m
          )
        );
        return;
      }

      const reader = response.body.getReader();
      const decoder = new TextDecoder();
      let accumulated = "";

      while (true) {
        const { value, done } = await reader.read();
        if (done) break;
        accumulated += decoder.decode(value, { stream: true });
        const snapshot = accumulated;
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId ? { ...m, content: snapshot } : m
          )
        );
      }

      if (!accumulated.trim()) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  content: "I didn't receive a reply. Please try asking again.",
                }
              : m
          )
        );
      }
    } catch (err) {
      if ((err as Error)?.name === "AbortError") {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId && !m.content
              ? { ...m, content: "Response stopped." }
              : m
          )
        );
      } else {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantId
              ? {
                  ...m,
                  content: "⚠️ Network error. Please check your connection and retry.",
                }
              : m
          )
        );
      }
    } finally {
      abortRef.current = null;
      setIsStreaming(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      void sendMessage();
    }
  };

  return (
    <>
      {/* Floating launcher button */}
      {!open && (
        <button
          type="button"
          onClick={openAssistant}
          aria-label="Open SpendFlow AI Assistant"
          className="fixed bottom-4 right-4 z-40 inline-flex h-12 items-center gap-2 rounded-full bg-primary px-4 text-sm font-semibold text-primary-foreground shadow-lg transition hover:bg-primary-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 sm:bottom-6 sm:right-6 cursor-pointer"
        >
          <Sparkles className="h-4.5 w-4.5" />
          <span className="hidden min-[24rem]:inline">Ask AI</span>
        </button>
      )}

      {/* Assistant Drawer */}
      {open && (
        <section
          aria-label="SpendFlow AI Assistant"
          className={cn(
            "fixed bottom-3 right-3 z-50 flex flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-2xl transition-all sm:bottom-5 sm:right-5",
            expanded
              ? "h-[min(44rem,calc(100dvh-2.5rem))] w-[min(34rem,calc(100vw-1.5rem))]"
              : "h-[min(36rem,calc(100dvh-2.5rem))] w-[min(24.5rem,calc(100vw-1.5rem))]"
          )}
        >
          {/* Header */}
          <header className="flex items-center justify-between gap-2 border-b border-border bg-sidebar px-4 py-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-primary text-primary-foreground">
                <Sparkles className="h-4 w-4" />
              </span>
              <div className="min-w-0">
                <h2 className="truncate text-sm font-bold text-foreground">
                  SpendFlow AI
                </h2>
                <p className="truncate text-[0.6875rem] text-muted-foreground">
                  Private assistant for your finances
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-0.5">
              {messages.length > 0 && (
                <Button
                  variant="ghost"
                  size="icon"
                  className="h-8 w-8"
                  onClick={clearChat}
                  aria-label="Clear conversation"
                  title="New chat"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </Button>
              )}
              <Button
                variant="ghost"
                size="icon"
                className="hidden h-8 w-8 sm:inline-flex"
                onClick={() => setExpanded((prev) => !prev)}
                aria-label={expanded ? "Shrink chat" : "Expand chat"}
                title={expanded ? "Compact" : "Expand"}
              >
                {expanded ? (
                  <Minimize2 className="h-3.5 w-3.5" />
                ) : (
                  <Maximize2 className="h-3.5 w-3.5" />
                )}
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={() => setOpen(false)}
                aria-label="Close AI Assistant"
              >
                <X className="h-4 w-4" />
              </Button>
            </div>
          </header>

          {/* Messages */}
          <div className="flex-1 overflow-y-auto px-4 py-4 space-y-3 bg-background/60">
            {messages.length === 0 ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-border bg-card p-4">
                  <p className="text-sm font-bold text-foreground">
                    Hi {firstName}! 👋
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
                    Ask me anything about your own spending, budgets, account
                    balances, savings rate, or how to use any SpendFlow feature.
                  </p>
                </div>

                <div>
                  <p className="mb-2 text-[0.6875rem] font-semibold uppercase tracking-[0.06em] text-muted-foreground">
                    Try asking
                  </p>
                  <div className="flex flex-col gap-1.5">
                    {QUICK_PROMPTS.map((prompt) => (
                      <button
                        key={prompt}
                        type="button"
                        onClick={() => void sendMessage(prompt)}
                        className="rounded-xl border border-border bg-card px-3 py-2 text-left text-xs font-medium text-foreground transition hover:border-primary/40 hover:bg-primary-soft/50 cursor-pointer"
                      >
                        {prompt}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === "user";
                return (
                  <div
                    key={msg.id}
                    className={cn(
                      "flex flex-col",
                      isUser ? "items-end" : "items-start"
                    )}
                  >
                    <div
                      className={cn(
                        "max-w-[90%] rounded-2xl px-3.5 py-2.5",
                        isUser
                          ? "bg-primary text-primary-foreground text-[0.8125rem] leading-relaxed"
                          : "border border-border bg-card text-foreground shadow-xs"
                      )}
                    >
                      {isUser ? (
                        <p className="whitespace-pre-wrap break-words">
                          {msg.content}
                        </p>
                      ) : msg.content ? (
                        <SafeMarkdown content={msg.content} />
                      ) : (
                        <div className="flex items-center gap-1.5 py-1 text-xs text-muted-foreground">
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary" />
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary [animation-delay:150ms]" />
                          <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-primary [animation-delay:300ms]" />
                        </div>
                      )}
                    </div>

                    {!isUser && msg.content && !isStreaming && (
                      <button
                        type="button"
                        onClick={() => void copyMessage(msg)}
                        className="mt-1 inline-flex items-center gap-1 px-1 text-[0.6875rem] text-muted-foreground hover:text-foreground cursor-pointer"
                      >
                        {copiedId === msg.id ? (
                          <>
                            <Check className="h-3 w-3 text-income" />
                            Copied
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            Copy
                          </>
                        )}
                      </button>
                    )}
                  </div>
                );
              })
            )}
            <div ref={endRef} />
          </div>

          {/* Input composer */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void sendMessage();
            }}
            className="border-t border-border bg-card p-3"
          >
            <div className="flex items-end gap-2">
              <textarea
                ref={inputRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                maxLength={2000}
                placeholder="Ask about your spending or SpendFlow..."
                className="max-h-28 min-h-10 flex-1 resize-none rounded-xl border border-border bg-background px-3 py-2.5 text-sm text-foreground placeholder:text-muted-foreground focus:border-primary focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
              {isStreaming ? (
                <Button
                  type="button"
                  variant="outline"
                  size="icon"
                  className="h-10 w-10 shrink-0"
                  onClick={stopStreaming}
                  aria-label="Stop response"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                </Button>
              ) : (
                <Button
                  type="submit"
                  size="icon"
                  className="h-10 w-10 shrink-0"
                  disabled={!input.trim()}
                  aria-label="Send message"
                >
                  <Send className="h-4 w-4" />
                </Button>
              )}
            </div>
            <p className="mt-1.5 text-center text-[0.625rem] text-muted-foreground">
              Private to your account only · Verify major financial decisions independently
            </p>
          </form>
        </section>
      )}
    </>
  );
}

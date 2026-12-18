import { useEffect, useRef, useState } from "react";
import * as Icons from "lucide-react";
import { useAiStore } from "@/stores/aiStore";
import { ToolBridge } from "./ToolBridge";
import { useVoice } from "./useVoice";
import type { MessageRecord } from "@/services/ai";

// A stable reference for "no messages yet" — returning a fresh `[]`
// literal from a zustand selector gives every call a new array
// identity, which the store treats as a changed value and triggers an
// infinite re-render loop ("Maximum update depth exceeded").
const EMPTY_MESSAGES: MessageRecord[] = [];

function MessageBubble({ message }: { message: MessageRecord }) {
  const isUser = message.role === "user";
  return (
    <div className={`flex items-end gap-2 ${isUser ? "justify-end" : "justify-start"} mb-3 animate-fade-in-up`}>
      {!isUser && (
        <div
          className="w-7 h-7 rounded-full flex items-center justify-center shrink-0 text-xs font-semibold felix-heading"
          style={{
            background: "linear-gradient(135deg, var(--felix-accent) 0%, var(--felix-primary) 100%)",
            color: "white",
          }}
          aria-hidden
        >
          F
        </div>
      )}
      <div
        className="max-w-[75%] rounded-2xl px-4 py-2.5 text-sm whitespace-pre-wrap break-words"
        style={{
          background: isUser
            ? "linear-gradient(135deg, var(--felix-accent) 0%, var(--felix-primary-hover) 100%)"
            : "var(--felix-surface-alt)",
          color: isUser ? "white" : "var(--felix-text-primary)",
          border: isUser ? "none" : "1px solid var(--felix-border)",
          boxShadow: "var(--felix-shadow-soft)",
        }}
      >
        {message.content || (message.status === "streaming" ? "…" : "")}
        {message.status === "error" && (
          <div className="mt-1 text-xs" style={{ color: "var(--felix-danger, #e0556f)" }}>
            {message.errorMessage ?? "Something went wrong."}
          </div>
        )}
        {message.status === "cancelled" && (
          <div className="mt-1 text-xs italic opacity-70">Cancelled.</div>
        )}
      </div>
    </div>
  );
}

function ConversationList() {
  const conversations = useAiStore((s) => s.conversations);
  const activeId = useAiStore((s) => s.activeConversationId);
  const selectConversation = useAiStore((s) => s.selectConversation);
  const newConversation = useAiStore((s) => s.newConversation);
  const togglePinned = useAiStore((s) => s.togglePinned);
  const toggleArchived = useAiStore((s) => s.toggleArchived);
  const removeConversation = useAiStore((s) => s.removeConversation);

  return (
    <div
      className="w-56 shrink-0 h-full flex flex-col border-r"
      style={{ borderColor: "var(--felix-border)" }}
    >
      <div className="p-3">
        <button
          onClick={() => newConversation()}
          className="felix-focus-ring w-full flex items-center justify-center gap-1.5 text-sm py-2 rounded-lg transition-all hover:-translate-y-0.5"
          style={{
            background: "linear-gradient(135deg, var(--felix-accent) 0%, var(--felix-primary-hover) 100%)",
            color: "white",
            boxShadow: "var(--felix-shadow-soft)",
          }}
        >
          <Icons.Plus size={14} /> New chat
        </button>
      </div>
      <div className="flex-1 overflow-y-auto px-2 pb-2">
        {conversations.length === 0 && (
          <div className="felix-empty-state">
            <div className="felix-empty-state__icon">
              <Icons.Sparkles size={22} color="var(--felix-accent)" />
            </div>
            <p className="text-xs" style={{ color: "var(--felix-text-muted)" }}>
              No conversations yet — say hi to Felix.
            </p>
          </div>
        )}
        {conversations.map((c) => (
          <div
            key={c.id}
            onClick={() => selectConversation(c.id)}
            className="group flex items-center gap-1.5 px-2.5 py-2 rounded-lg cursor-pointer mb-1"
            style={{
              background: c.id === activeId ? "var(--felix-surface-alt)" : "transparent",
            }}
          >
            {c.pinned && <Icons.Pin size={12} style={{ color: "var(--felix-accent)" }} />}
            <span
              className="flex-1 text-sm truncate"
              style={{ color: "var(--felix-text-primary)" }}
              title={c.title}
            >
              {c.title}
            </span>
            <button
              onClick={(e) => {
                e.stopPropagation();
                togglePinned(c.id);
              }}
              className="opacity-0 group-hover:opacity-70 hover:opacity-100"
              title={c.pinned ? "Unpin" : "Pin"}
            >
              <Icons.Pin size={12} style={{ color: "var(--felix-text-muted)" }} />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                toggleArchived(c.id);
              }}
              className="opacity-0 group-hover:opacity-70 hover:opacity-100"
              title="Archive"
            >
              <Icons.Archive size={12} style={{ color: "var(--felix-text-muted)" }} />
            </button>
            <button
              onClick={(e) => {
                e.stopPropagation();
                if (confirm(`Delete "${c.title}"? This can't be undone.`)) {
                  removeConversation(c.id);
                }
              }}
              className="opacity-0 group-hover:opacity-70 hover:opacity-100"
              title="Delete"
            >
              <Icons.Trash2 size={12} style={{ color: "var(--felix-text-muted)" }} />
            </button>
          </div>
        ))}
      </div>
    </div>
  );
}

function NoProviderNotice() {
  return (
    <div className="h-full flex flex-col items-center justify-center text-center px-8 gap-3">
      <Icons.KeyRound size={28} style={{ color: "var(--felix-accent)" }} />
      <h3 className="text-sm font-semibold" style={{ color: "var(--felix-text-primary)" }}>
        No AI provider configured yet
      </h3>
      <p className="text-xs max-w-xs" style={{ color: "var(--felix-text-secondary)" }}>
        Add an OpenAI- or Anthropic-compatible provider and API key in Settings → FELIX AI before
        chatting with Felix. The key is stored securely on your device, never in this app's
        database.
      </p>
    </div>
  );
}

export function FelixAiModule() {
  const activeId = useAiStore((s) => s.activeConversationId);
  const messages = useAiStore((s) => (activeId ? s.messagesByConversation[activeId] ?? EMPTY_MESSAGES : EMPTY_MESSAGES));
  const sending = useAiStore((s) => s.sending);
  const streamingMessageId = useAiStore((s) => s.streamingMessageId);
  const error = useAiStore((s) => s.error);
  const clearError = useAiStore((s) => s.clearError);
  const hydrate = useAiStore((s) => s.hydrate);
  const refreshProviderStatus = useAiStore((s) => s.refreshProviderStatus);
  const hasProvider = useAiStore((s) => s.hasActiveProvider);
  const sendMessage = useAiStore((s) => s.sendMessage);
  const cancelStreaming = useAiStore((s) => s.cancelStreaming);

  const [input, setInput] = useState("");
  const scrollRef = useRef<HTMLDivElement>(null);
  const voice = useVoice();

  useEffect(() => {
    // Re-check on every mount (not just once ever) since this window can be
    // reopened after the user adds/activates a provider in Settings while
    // this component stayed mounted in the background.
    refreshProviderStatus();
    hydrate();
  }, [hydrate, refreshProviderStatus]);

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: "smooth" });
  }, [messages]);

  useEffect(() => {
    // Speak the assistant's reply aloud once it finishes streaming, if TTS
    // is enabled — never mid-stream (that would read partial fragments).
    if (!streamingMessageId && voice.ttsEnabled) {
      const last = messages[messages.length - 1];
      if (last && last.role === "assistant" && last.status === "complete") {
        voice.speak(last.content);
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [streamingMessageId]);

  const handleSend = () => {
    if (!input.trim() || sending) return;
    const text = input;
    setInput("");
    sendMessage(text);
  };

  return (
    <div className="h-full flex" style={{ background: "var(--felix-surface)" }}>
      <ToolBridge />
      <ConversationList />
      <div className="flex-1 flex flex-col min-w-0">
        {hasProvider === false ? (
          <NoProviderNotice />
        ) : (
          <>
            <div ref={scrollRef} className="flex-1 overflow-y-auto p-5">
              {messages.length === 0 && (
                <p className="text-sm text-center mt-10" style={{ color: "var(--felix-text-muted)" }}>
                  Say something to Felix to get started.
                </p>
              )}
              {messages.map((m) => (
                <MessageBubble key={m.id} message={m} />
              ))}
            </div>
            {error && (
              <div
                className="mx-5 mb-2 text-xs px-3 py-2 rounded-lg flex items-center justify-between"
                style={{ background: "rgba(224, 85, 111, 0.12)", color: "var(--felix-text-primary)" }}
              >
                <span>{error}</span>
                <button onClick={clearError} className="ml-2 opacity-60 hover:opacity-100">
                  <Icons.X size={12} />
                </button>
              </div>
            )}
            <div className="p-4 border-t flex items-end gap-2" style={{ borderColor: "var(--felix-border)" }}>
              <textarea
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    handleSend();
                  }
                }}
                placeholder="Message Felix…"
                rows={1}
                className="flex-1 resize-none text-sm rounded-xl px-3 py-2.5 outline-none"
                style={{
                  background: "var(--felix-surface-alt)",
                  color: "var(--felix-text-primary)",
                  border: "1px solid var(--felix-border)",
                  maxHeight: 120,
                }}
              />
              {voice.supported && (
                <button
                  onClick={voice.listening ? voice.stopListening : () => voice.startListening(setInput)}
                  title={voice.supported ? "Voice input" : "Voice input not supported in this webview"}
                  className="h-10 w-10 shrink-0 rounded-xl flex items-center justify-center"
                  style={{
                    background: voice.listening ? "var(--felix-accent)" : "var(--felix-surface-alt)",
                    border: "1px solid var(--felix-border)",
                  }}
                >
                  <Icons.Mic size={16} color={voice.listening ? "white" : "var(--felix-text-secondary)"} />
                </button>
              )}
              {streamingMessageId ? (
                <button
                  onClick={cancelStreaming}
                  className="h-10 px-4 shrink-0 rounded-xl text-sm"
                  style={{ background: "var(--felix-surface-alt)", color: "var(--felix-text-primary)" }}
                >
                  Stop
                </button>
              ) : (
                <button
                  onClick={handleSend}
                  disabled={sending || !input.trim()}
                  className="h-10 w-10 shrink-0 rounded-xl flex items-center justify-center disabled:opacity-40"
                  style={{ background: "var(--felix-accent)" }}
                >
                  <Icons.Send size={16} color="white" />
                </button>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

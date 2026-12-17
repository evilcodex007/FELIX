import { create } from "zustand";
import {
  cancelAiMessage,
  createAiConversation,
  deleteAiConversation,
  describeAiError,
  getProviderConfigs,
  listAiConversations,
  listAiMessages,
  onAiStream,
  renameAiConversation,
  sendAiMessage,
  setAiConversationArchived,
  setAiConversationPinned,
  type ConversationRecord,
  type MessageRecord,
} from "@/services/ai";
import { emitCompanionReaction } from "@/services/companionBridge";

let unlistenStream: (() => void) | null = null;

function nowIso() {
  return new Date().toISOString();
}

interface AiState {
  conversations: ConversationRecord[];
  activeConversationId: string | null;
  messagesByConversation: Record<string, MessageRecord[]>;
  streamingMessageId: string | null;
  sending: boolean;
  error: string | null;
  hydrated: boolean;
  hasActiveProvider: boolean | null;

  hydrate: () => Promise<void>;
  refreshProviderStatus: () => Promise<void>;
  selectConversation: (id: string) => Promise<void>;
  newConversation: () => Promise<string>;
  sendMessage: (content: string) => Promise<void>;
  cancelStreaming: () => Promise<void>;
  renameConversation: (id: string, title: string) => Promise<void>;
  togglePinned: (id: string) => Promise<void>;
  toggleArchived: (id: string) => Promise<void>;
  removeConversation: (id: string) => Promise<void>;
  clearError: () => void;
}

export const useAiStore = create<AiState>((set, get) => ({
  conversations: [],
  activeConversationId: null,
  messagesByConversation: {},
  streamingMessageId: null,
  sending: false,
  error: null,
  hydrated: false,
  hasActiveProvider: null,

  refreshProviderStatus: async () => {
    try {
      const configs = await getProviderConfigs();
      set({ hasActiveProvider: configs.some((c) => c.isActive && c.hasCredential) });
    } catch (err) {
      console.error("Failed to load AI provider configs", err);
      set({ hasActiveProvider: false });
    }
  },

  hydrate: async () => {
    get().refreshProviderStatus();
    if (get().hydrated) return;
    try {
      const conversations = await listAiConversations(false);
      set({ conversations, hydrated: true });
      if (conversations.length > 0) {
        await get().selectConversation(conversations[0].id);
      }
    } catch (err) {
      console.error("Failed to load AI conversations", err);
      set({ error: describeAiError(err), hydrated: true });
    }

    if (!unlistenStream) {
      const unlisten = await onAiStream((chunk) => {
        set((state) => {
          const convId = state.activeConversationId;
          if (!convId) return state;
          const existing = state.messagesByConversation[convId] ?? [];
          const idx = existing.findIndex((m) => m.id === chunk.messageId);
          let next: MessageRecord[];
          if (idx === -1) {
            // First chunk for this message — create the optimistic row.
            const placeholder: MessageRecord = {
              id: chunk.messageId,
              conversationId: convId,
              role: "assistant",
              content: chunk.delta,
              status: chunk.done ? (chunk.error ? "error" : "complete") : "streaming",
              errorMessage: chunk.error,
              providerId: null,
              model: null,
              createdAt: nowIso(),
            };
            next = [...existing, placeholder];
          } else {
            next = existing.slice();
            const current = next[idx];
            next[idx] = {
              ...current,
              content: current.content + chunk.delta,
              status: chunk.done ? (chunk.error ? "error" : "complete") : "streaming",
              errorMessage: chunk.error ?? current.errorMessage,
            };
          }
          return {
            messagesByConversation: { ...state.messagesByConversation, [convId]: next },
            streamingMessageId: chunk.done ? null : chunk.messageId,
          };
        });
        if (chunk.done) {
          emitCompanionReaction(chunk.error ? "idle" : "talking").catch(() => {});
          // Re-sync with the authoritative persisted rows once streaming
          // finishes (covers tool-result turns, trimmed whitespace, etc).
          const convId = get().activeConversationId;
          if (convId) {
            listAiMessages(convId)
              .then((messages) => {
                set((state) => ({
                  messagesByConversation: { ...state.messagesByConversation, [convId]: messages },
                }));
              })
              .catch((err) => console.error("Failed to refresh messages after streaming", err));
          }
        } else {
          emitCompanionReaction("talking").catch(() => {});
        }
      });
      unlistenStream = unlisten;
    }
  },

  selectConversation: async (id: string) => {
    set({ activeConversationId: id });
    try {
      const messages = await listAiMessages(id);
      set((state) => ({
        messagesByConversation: { ...state.messagesByConversation, [id]: messages },
      }));
    } catch (err) {
      console.error("Failed to load messages", err);
      set({ error: describeAiError(err) });
    }
  },

  newConversation: async () => {
    const conv = await createAiConversation("New conversation");
    set((state) => ({
      conversations: [conv, ...state.conversations],
      activeConversationId: conv.id,
      messagesByConversation: { ...state.messagesByConversation, [conv.id]: [] },
    }));
    return conv.id;
  },

  sendMessage: async (content: string) => {
    const trimmed = content.trim();
    if (!trimmed) return;
    let conversationId = get().activeConversationId;
    if (!conversationId) {
      conversationId = await get().newConversation();
    }
    const optimisticUser: MessageRecord = {
      id: `pending_${Date.now()}`,
      conversationId,
      role: "user",
      content: trimmed,
      status: "complete",
      errorMessage: null,
      providerId: null,
      model: null,
      createdAt: nowIso(),
    };
    set((state) => ({
      messagesByConversation: {
        ...state.messagesByConversation,
        [conversationId!]: [...(state.messagesByConversation[conversationId!] ?? []), optimisticUser],
      },
      sending: true,
      error: null,
    }));
    emitCompanionReaction("thinking").catch(() => {});
    try {
      await sendAiMessage(conversationId, trimmed);
      // Replace the optimistic user bubble with the persisted conversation
      // state (it will now include the real user + assistant rows).
      const messages = await listAiMessages(conversationId);
      set((state) => ({
        messagesByConversation: { ...state.messagesByConversation, [conversationId!]: messages },
      }));
      const conversations = await listAiConversations(false);
      set({ conversations });
    } catch (err) {
      console.error("Failed to send AI message", err);
      set((state) => ({
        error: describeAiError(err),
        // The failed send was never persisted on the backend (the check
        // for a configured provider/key happens before anything is
        // written) — drop the optimistic bubble rather than leave a
        // message that doesn't actually exist.
        messagesByConversation: {
          ...state.messagesByConversation,
          [conversationId!]: (state.messagesByConversation[conversationId!] ?? []).filter(
            (m) => m.id !== optimisticUser.id
          ),
        },
      }));
      emitCompanionReaction("idle").catch(() => {});
    } finally {
      set({ sending: false });
    }
  },

  cancelStreaming: async () => {
    const id = get().streamingMessageId;
    if (!id) return;
    try {
      await cancelAiMessage(id);
    } catch (err) {
      console.error("Failed to cancel AI message", err);
    }
  },

  renameConversation: async (id, title) => {
    await renameAiConversation(id, title);
    set((state) => ({
      conversations: state.conversations.map((c) => (c.id === id ? { ...c, title } : c)),
    }));
  },

  togglePinned: async (id) => {
    const conv = get().conversations.find((c) => c.id === id);
    if (!conv) return;
    await setAiConversationPinned(id, !conv.pinned);
    set((state) => ({
      conversations: state.conversations.map((c) => (c.id === id ? { ...c, pinned: !c.pinned } : c)),
    }));
  },

  toggleArchived: async (id) => {
    const conv = get().conversations.find((c) => c.id === id);
    if (!conv) return;
    await setAiConversationArchived(id, !conv.archived);
    set((state) => ({
      conversations: state.conversations.filter((c) => c.id !== id),
      activeConversationId: state.activeConversationId === id ? null : state.activeConversationId,
    }));
  },

  removeConversation: async (id) => {
    await deleteAiConversation(id);
    set((state) => {
      const conversations = state.conversations.filter((c) => c.id !== id);
      const wasActive = state.activeConversationId === id;
      return {
        conversations,
        activeConversationId: wasActive ? conversations[0]?.id ?? null : state.activeConversationId,
      };
    });
    if (get().activeConversationId) {
      await get().selectConversation(get().activeConversationId!);
    }
  },

  clearError: () => set({ error: null }),
}));

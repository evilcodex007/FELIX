import { invoke } from "@tauri-apps/api/core";
import { emit, listen, type UnlistenFn } from "@tauri-apps/api/event";

/**
 * Thin, typed wrapper around every FELIX AI Tauri command and event —
 * mirrors src-tauri/src/commands/ai.rs. Nothing outside this file (and
 * the aiStore that owns the in-memory conversation state) should call
 * `invoke`/`emit`/`listen` for AI concerns directly.
 */

// ---------------------------------------------------------------------
// Shared types (mirror src-tauri/src/ai/types.rs and friends)
// ---------------------------------------------------------------------

export type ProviderKind = "openai-compatible" | "anthropic-compatible";

export interface ProviderConfig {
  id: string;
  kind: ProviderKind;
  label: string;
  endpoint: string | null;
  model: string;
  temperature: number;
  maxTokens: number;
  streaming: boolean;
  hasCredential: boolean;
  isActive: boolean;
}

export interface ProviderConfigInput {
  id: string;
  kind: ProviderKind;
  label: string;
  endpoint: string | null;
  model: string;
  temperature: number;
  maxTokens: number;
  streaming: boolean;
  /** Only present when the user is setting/changing the key; an empty
   * string clears it. Omitted (undefined) leaves the stored key as-is. */
  apiKey?: string;
}

export type AiErrorKind =
  | { kind: "noApiKey" }
  | { kind: "invalidApiKey" }
  | { kind: "rateLimited" }
  | { kind: "timeout" }
  | { kind: "networkUnavailable"; detail: string }
  | { kind: "providerUnavailable"; status: number; detail: string }
  | { kind: "malformedResponse"; detail: string }
  | { kind: "cancelled" }
  | { kind: "other"; detail: string };

export interface PersonalityProfile {
  id: string;
  name: string;
  stylePreset: string;
  warmth: number;
  humor: number;
  playfulness: number;
  emotionalSensitivity: number;
  directness: number;
  creativity: number;
  formality: number;
  verbosity: number;
  preferredName: string | null;
  isActive: boolean;
}

export interface ConversationRecord {
  id: string;
  title: string;
  personaId: string | null;
  pinned: boolean;
  archived: boolean;
  personalityProfileId: string | null;
  summary: string | null;
  createdAt: string;
  updatedAt: string;
}

export type MessageStatus = "streaming" | "complete" | "error" | "cancelled";

export interface MessageRecord {
  id: string;
  conversationId: string;
  role: "user" | "assistant" | "system";
  content: string;
  status: MessageStatus;
  errorMessage: string | null;
  providerId: string | null;
  model: string | null;
  createdAt: string;
}

export interface ToolPermission {
  toolId: string;
  enabled: boolean;
  requiresConfirmation: boolean;
}

export interface ToolCatalogEntry {
  id: string;
  description: string;
}

export interface MemoryRecord {
  id: string;
  category: string;
  content: string;
  source: string | null;
  userApproved: boolean;
  createdAt: string;
  lastAccessedAt: string | null;
  confidence: number;
  pinned: boolean;
  sensitive: boolean;
}

export interface VoicePreferences {
  sttEnabled: boolean;
  ttsEnabled: boolean;
  voiceName: string | null;
  speechRate: number;
  pushToTalk: boolean;
}

export interface StreamChunk {
  messageId: string;
  delta: string;
  done: boolean;
  error: string | null;
}

export interface ToolConfirmRequest {
  executionId: string;
  tool: string;
  arguments: Record<string, unknown>;
}

export interface ToolActionRequest {
  executionId: string;
  tool: string;
  arguments: Record<string, unknown>;
}

// ---------------------------------------------------------------------
// Providers
// ---------------------------------------------------------------------

export const getProviderConfigs = () => invoke<ProviderConfig[]>("get_provider_configs");
export const saveProviderConfig = (input: ProviderConfigInput) =>
  invoke<ProviderConfig>("save_provider_config", { input });
export const deleteProviderConfig = (id: string) => invoke<void>("delete_provider_config", { id });
export const setActiveProvider = (id: string) => invoke<void>("set_active_provider", { id });
export const testProviderConnection = (id: string) => invoke<string>("test_provider_connection", { id });

// ---------------------------------------------------------------------
// Personality
// ---------------------------------------------------------------------

export const getPersonalityProfiles = () => invoke<PersonalityProfile[]>("get_personality_profiles");
export const getStylePresets = () => invoke<[string, string][]>("get_style_presets");
export const savePersonalityProfile = (profile: PersonalityProfile) =>
  invoke<PersonalityProfile>("save_personality_profile", { profile });
export const setActivePersonality = (id: string) => invoke<void>("set_active_personality", { id });
export const deletePersonalityProfile = (id: string) => invoke<void>("delete_personality_profile", { id });

// ---------------------------------------------------------------------
// Conversations & messages
// ---------------------------------------------------------------------

export const listAiConversations = (includeArchived: boolean) =>
  invoke<ConversationRecord[]>("list_ai_conversations", { includeArchived });
export const searchAiConversations = (query: string) =>
  invoke<ConversationRecord[]>("search_ai_conversations", { query });
export const createAiConversation = (title: string) =>
  invoke<ConversationRecord>("create_ai_conversation", { title });
export const renameAiConversation = (id: string, title: string) =>
  invoke<void>("rename_ai_conversation", { id, title });
export const setAiConversationPinned = (id: string, pinned: boolean) =>
  invoke<void>("set_ai_conversation_pinned", { id, pinned });
export const setAiConversationArchived = (id: string, archived: boolean) =>
  invoke<void>("set_ai_conversation_archived", { id, archived });
export const deleteAiConversation = (id: string) => invoke<void>("delete_ai_conversation", { id });
export const listAiMessages = (conversationId: string) =>
  invoke<MessageRecord[]>("list_ai_messages", { conversationId });
export const deleteAiMessage = (id: string) => invoke<void>("delete_ai_message", { id });

export const sendAiMessage = (conversationId: string, content: string) =>
  invoke<MessageRecord>("send_ai_message", { conversationId, content });
export const cancelAiMessage = (messageId: string) => invoke<void>("cancel_ai_message", { messageId });

export const EVT_AI_STREAM = "felix://ai-stream";
export function onAiStream(cb: (chunk: StreamChunk) => void): Promise<UnlistenFn> {
  return listen<StreamChunk>(EVT_AI_STREAM, (e) => cb(e.payload));
}

// ---------------------------------------------------------------------
// Tool permissions & execution
// ---------------------------------------------------------------------

export const getToolPermissions = () => invoke<ToolPermission[]>("get_tool_permissions");
export const setToolPermission = (toolId: string, enabled: boolean, requiresConfirmation: boolean) =>
  invoke<void>("set_tool_permission", { toolId, enabled, requiresConfirmation });
export const getToolCatalog = () => invoke<ToolCatalogEntry[]>("get_tool_catalog");
export const confirmToolExecution = (executionId: string, approved: boolean) =>
  invoke<void>("confirm_tool_execution", { executionId, approved });
export const reportToolActionResult = (executionId: string, result: unknown) =>
  invoke<void>("report_tool_action_result", { executionId, result });

export const EVT_AI_TOOL_CONFIRM = "felix://ai-tool-confirm";
export function onAiToolConfirm(cb: (req: ToolConfirmRequest) => void): Promise<UnlistenFn> {
  return listen<ToolConfirmRequest>(EVT_AI_TOOL_CONFIRM, (e) => cb(e.payload));
}

export const EVT_AI_TOOL_ACTION = "felix://ai-tool-action";
export function onAiToolAction(cb: (req: ToolActionRequest) => void): Promise<UnlistenFn> {
  return listen<ToolActionRequest>(EVT_AI_TOOL_ACTION, (e) => cb(e.payload));
}

/** Only used by tests / manual event simulation — the backend emits these for real. */
export async function emitAiToolAction(req: ToolActionRequest): Promise<void> {
  await emit(EVT_AI_TOOL_ACTION, req);
}

// ---------------------------------------------------------------------
// Memory
// ---------------------------------------------------------------------

export const listAiMemories = (category?: string) => invoke<MemoryRecord[]>("list_ai_memories", { category });
export const searchAiMemories = (query: string) => invoke<MemoryRecord[]>("search_ai_memories", { query });
export const getMemoryCategories = () => invoke<string[]>("get_memory_categories");
export const createAiMemory = (
  category: string,
  content: string,
  source: string | null,
  userApproved: boolean
) => invoke<MemoryRecord>("create_ai_memory", { category, content, source, userApproved });
export const updateAiMemory = (
  id: string,
  content?: string,
  pinned?: boolean,
  userApproved?: boolean
) => invoke<void>("update_ai_memory", { id, content, pinned, userApproved });
export const deleteAiMemory = (id: string) => invoke<void>("delete_ai_memory", { id });
export const deleteAiMemoryCategory = (category: string) =>
  invoke<number>("delete_ai_memory_category", { category });

// ---------------------------------------------------------------------
// Voice
// ---------------------------------------------------------------------

export const getVoicePreferences = () => invoke<VoicePreferences>("get_voice_preferences");
export const saveVoicePreferences = (prefs: VoicePreferences) =>
  invoke<void>("save_voice_preferences", { prefs });

/** A short, human-readable message for any AiErrorKind-shaped error that
 * reaches the frontend as a rejected invoke() — covers both the typed
 * `AiError` JSON (from `test_provider_connection`) and the plain string
 * message other commands reject with. Never fabricates success. */
export function describeAiError(err: unknown): string {
  if (typeof err === "string") return err;
  if (err && typeof err === "object" && "kind" in err) {
    const e = err as AiErrorKind;
    switch (e.kind) {
      case "noApiKey":
        return "No API key is configured for this provider. Add one in AI Settings.";
      case "invalidApiKey":
        return "The provider rejected this API key as invalid.";
      case "rateLimited":
        return "Rate limit exceeded — try again shortly.";
      case "timeout":
        return "The request timed out.";
      case "networkUnavailable":
        return `Network unavailable: ${e.detail}`;
      case "providerUnavailable":
        return `Provider returned ${e.status}: ${e.detail}`;
      case "malformedResponse":
        return `Received a malformed response: ${e.detail}`;
      case "cancelled":
        return "Request cancelled.";
      case "other":
        return e.detail;
    }
  }
  return "Something went wrong talking to the AI provider.";
}

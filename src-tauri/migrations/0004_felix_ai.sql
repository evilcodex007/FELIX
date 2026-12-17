-- FELIX AI (Phase 3): provider configuration, personality, richer
-- conversation/memory fields, tool permissions/executions, voice
-- preferences and attachment metadata.
--
-- Secrets (API keys) are NEVER stored in this database — only a
-- non-secret reference (provider id, model, endpoint, a boolean "has a
-- key configured") lives here. The key itself lives in the OS secure
-- credential store (or an encrypted-at-rest fallback file outside the
-- database) via src-tauri/src/ai/credentials.rs.

CREATE TABLE IF NOT EXISTS ai_provider_configs (
    id TEXT PRIMARY KEY,               -- e.g. 'openai', 'anthropic', or a user-named custom id
    kind TEXT NOT NULL,                -- 'openai-compatible' | 'anthropic-compatible'
    label TEXT NOT NULL,               -- user-facing name, e.g. "OpenAI (GPT-4o)"
    endpoint TEXT,                     -- NULL = provider's documented default endpoint
    model TEXT NOT NULL,
    temperature REAL NOT NULL DEFAULT 0.8,
    max_tokens INTEGER NOT NULL DEFAULT 1024,
    streaming INTEGER NOT NULL DEFAULT 1,
    has_credential INTEGER NOT NULL DEFAULT 0, -- whether a key is saved in secure storage
    is_active INTEGER NOT NULL DEFAULT 0,      -- at most one row should be 1
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS ai_personality_profiles (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,                -- e.g. "Best friend", a user-renamed custom profile
    style_preset TEXT NOT NULL,        -- 'best-friend' | 'study-partner' | 'creative-partner' |
                                        -- 'productivity-coach' | 'calm-companion' | 'technical-assistant' | 'custom'
    warmth REAL NOT NULL DEFAULT 0.7,
    humor REAL NOT NULL DEFAULT 0.5,
    playfulness REAL NOT NULL DEFAULT 0.5,
    emotional_sensitivity REAL NOT NULL DEFAULT 0.7,
    directness REAL NOT NULL DEFAULT 0.5,
    creativity REAL NOT NULL DEFAULT 0.6,
    formality REAL NOT NULL DEFAULT 0.2,
    verbosity REAL NOT NULL DEFAULT 0.5,
    preferred_name TEXT,               -- what Felix calls the user, if customized
    is_active INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

-- Phase 1/2's ai_conversations/ai_messages/ai_memories (from
-- 0002_future_modules.sql) are extended rather than replaced.
ALTER TABLE ai_conversations ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0;
ALTER TABLE ai_conversations ADD COLUMN archived INTEGER NOT NULL DEFAULT 0;
ALTER TABLE ai_conversations ADD COLUMN personality_profile_id TEXT;
ALTER TABLE ai_conversations ADD COLUMN summary TEXT; -- rolling summary of older turns, for context management

ALTER TABLE ai_messages ADD COLUMN status TEXT NOT NULL DEFAULT 'complete'; -- 'streaming' | 'complete' | 'error' | 'cancelled'
ALTER TABLE ai_messages ADD COLUMN error_message TEXT;
ALTER TABLE ai_messages ADD COLUMN provider_id TEXT;
ALTER TABLE ai_messages ADD COLUMN model TEXT;

ALTER TABLE ai_memories ADD COLUMN last_accessed_at TEXT;
ALTER TABLE ai_memories ADD COLUMN confidence REAL NOT NULL DEFAULT 0.7;
ALTER TABLE ai_memories ADD COLUMN pinned INTEGER NOT NULL DEFAULT 0;
ALTER TABLE ai_memories ADD COLUMN sensitive INTEGER NOT NULL DEFAULT 0; -- requires explicit consent to store/use
ALTER TABLE ai_memories ADD COLUMN embedding TEXT; -- JSON float array, NULL until an embedding provider computes one

CREATE INDEX IF NOT EXISTS idx_ai_memories_category ON ai_memories (category);
CREATE INDEX IF NOT EXISTS idx_ai_conversations_pinned ON ai_conversations (pinned);
CREATE INDEX IF NOT EXISTS idx_ai_conversations_archived ON ai_conversations (archived);

CREATE TABLE IF NOT EXISTS ai_tool_permissions (
    tool_id TEXT PRIMARY KEY,          -- e.g. 'open_app', 'change_theme', 'create_task'
    enabled INTEGER NOT NULL DEFAULT 1,
    requires_confirmation INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS ai_tool_executions (
    id TEXT PRIMARY KEY,
    conversation_id TEXT REFERENCES ai_conversations (id) ON DELETE SET NULL,
    tool_id TEXT NOT NULL,
    arguments TEXT NOT NULL,           -- JSON
    result TEXT,                       -- JSON, NULL until it completes
    status TEXT NOT NULL DEFAULT 'pending', -- 'pending' | 'confirmed' | 'denied' | 'succeeded' | 'failed'
    error_message TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS ai_voice_preferences (
    id INTEGER PRIMARY KEY CHECK (id = 1), -- single-row table
    stt_enabled INTEGER NOT NULL DEFAULT 1,
    tts_enabled INTEGER NOT NULL DEFAULT 1,
    voice_name TEXT,                    -- selected SpeechSynthesisVoice name, if any
    speech_rate REAL NOT NULL DEFAULT 1.0,
    push_to_talk INTEGER NOT NULL DEFAULT 1,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS ai_attachments (
    id TEXT PRIMARY KEY,
    conversation_id TEXT NOT NULL REFERENCES ai_conversations (id) ON DELETE CASCADE,
    file_name TEXT NOT NULL,
    file_type TEXT NOT NULL,           -- extension/mime hint
    size_bytes INTEGER NOT NULL,
    extracted_text TEXT,               -- plain-text extraction, truncated to a context-safe limit
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

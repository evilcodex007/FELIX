//! Tauri commands for FELIX AI. This is the only layer that talks both to
//! the frontend (via `#[tauri::command]` and the `felix://ai-*` events)
//! and to the `ai::*` modules (providers, conversation/memory storage,
//! personality, tool execution) — the modules themselves know nothing
//! about Tauri.
//!
//! `send_ai_message` is the orchestration entry point: it resolves the
//! active provider + personality, retrieves relevant memories, runs the
//! optional tool-calling pass, then streams the reply, emitting
//! `felix://ai-stream` chunks as they arrive. Everything else here is
//! CRUD around conversations, messages, providers, personalities,
//! memories, tool permissions and voice preferences.

use crate::ai::{
    conversation::{self, ConversationRecord, MessageRecord},
    embeddings,
    memory::{self, MemoryRecord},
    personality::{self, PersonalityProfile},
    provider,
    tools::{self, ToolCallOutcome, ToolCallRequest},
    types::{AiError, ChatMessage, ProviderConfig, ProviderConfigInput, StreamChunk},
};
use crate::state::AppState;
use rusqlite::{params, Connection, OptionalExtension, Row};
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::Duration;
use tauri::{AppHandle, Emitter, State};
use tokio::sync::oneshot;

fn db_err(e: impl std::fmt::Display) -> String {
    e.to_string()
}

// ---------------------------------------------------------------------
// Provider configuration
// ---------------------------------------------------------------------

const PROVIDER_COLUMNS: &str =
    "id, kind, label, endpoint, model, temperature, max_tokens, streaming, has_credential, is_active";

fn row_to_provider(row: &Row) -> rusqlite::Result<ProviderConfig> {
    Ok(ProviderConfig {
        id: row.get(0)?,
        kind: row.get(1)?,
        label: row.get(2)?,
        endpoint: row.get(3)?,
        model: row.get(4)?,
        temperature: row.get(5)?,
        max_tokens: row.get(6)?,
        streaming: row.get::<_, i64>(7)? != 0,
        has_credential: row.get::<_, i64>(8)? != 0,
        is_active: row.get::<_, i64>(9)? != 0,
    })
}

fn get_active_provider_row(conn: &Connection) -> rusqlite::Result<Option<ProviderConfig>> {
    conn.query_row(
        &format!("SELECT {PROVIDER_COLUMNS} FROM ai_provider_configs WHERE is_active = 1 LIMIT 1"),
        [],
        row_to_provider,
    )
    .optional()
}

#[tauri::command]
pub fn get_provider_configs(state: State<AppState>) -> Result<Vec<ProviderConfig>, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    let mut stmt = conn
        .prepare(&format!("SELECT {PROVIDER_COLUMNS} FROM ai_provider_configs ORDER BY created_at ASC"))
        .map_err(db_err)?;
    let rows = stmt
        .query_map([], row_to_provider)
        .map_err(db_err)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(db_err);
    rows
}

#[tauri::command]
pub fn save_provider_config(
    state: State<AppState>,
    input: ProviderConfigInput,
) -> Result<ProviderConfig, String> {
    {
        let conn = state.db.conn.lock().map_err(db_err)?;
        let existing_has_credential: Option<i64> = conn
            .query_row(
                "SELECT has_credential FROM ai_provider_configs WHERE id = ?1",
                params![input.id],
                |r| r.get(0),
            )
            .optional()
            .map_err(db_err)?;
        let has_credential = if input.api_key.is_some() {
            1
        } else {
            existing_has_credential.unwrap_or(0)
        };
        conn.execute(
            "INSERT INTO ai_provider_configs (id, kind, label, endpoint, model, temperature, max_tokens, streaming, has_credential)
             VALUES (?1, ?2, ?3, ?4, ?5, ?6, ?7, ?8, ?9)
             ON CONFLICT(id) DO UPDATE SET kind = excluded.kind, label = excluded.label, endpoint = excluded.endpoint,
                model = excluded.model, temperature = excluded.temperature, max_tokens = excluded.max_tokens,
                streaming = excluded.streaming, has_credential = excluded.has_credential, updated_at = datetime('now')",
            params![
                input.id, input.kind, input.label, input.endpoint, input.model,
                input.temperature, input.max_tokens, input.streaming as i64, has_credential
            ],
        )
        .map_err(db_err)?;
    }

    // The key itself never touches SQLite — only secure storage does,
    // and only `has_credential` (set above) reaches the database.
    if let Some(key) = &input.api_key {
        if key.trim().is_empty() {
            state.ai.credentials.delete_key(&input.id).map_err(db_err)?;
            let conn = state.db.conn.lock().map_err(db_err)?;
            conn.execute(
                "UPDATE ai_provider_configs SET has_credential = 0 WHERE id = ?1",
                params![input.id],
            )
            .map_err(db_err)?;
        } else {
            state.ai.credentials.set_key(&input.id, key).map_err(db_err)?;
        }
    }

    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.query_row(
        &format!("SELECT {PROVIDER_COLUMNS} FROM ai_provider_configs WHERE id = ?1"),
        params![input.id],
        row_to_provider,
    )
    .map_err(db_err)
}

#[tauri::command]
pub fn delete_provider_config(state: State<AppState>, id: String) -> Result<(), String> {
    state.ai.credentials.delete_key(&id).map_err(db_err)?;
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute("DELETE FROM ai_provider_configs WHERE id = ?1", params![id])
        .map_err(db_err)?;
    Ok(())
}

#[tauri::command]
pub fn set_active_provider(state: State<AppState>, id: String) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute("UPDATE ai_provider_configs SET is_active = 0", [])
        .map_err(db_err)?;
    conn.execute(
        "UPDATE ai_provider_configs SET is_active = 1 WHERE id = ?1",
        params![id],
    )
    .map_err(db_err)?;
    Ok(())
}

/// Makes one real, minimal request to the provider to confirm the
/// endpoint and key actually work. This is a genuine network call — in
/// this project's own sandboxed dev container it will fail with
/// `NetworkUnavailable` (the egress proxy doesn't allow AI provider
/// hosts), which is the honest, documented limitation; on the user's own
/// machine, with real network access, it exercises the real path.
#[tauri::command]
pub async fn test_provider_connection(state: State<'_, AppState>, id: String) -> Result<String, String> {
    let config = {
        let conn = state.db.conn.lock().map_err(db_err)?;
        conn.query_row(
            &format!("SELECT {PROVIDER_COLUMNS} FROM ai_provider_configs WHERE id = ?1"),
            params![id],
            row_to_provider,
        )
        .map_err(|_| "Provider not found".to_string())?
    };
    let api_key = state
        .ai
        .credentials
        .get_key(&id)
        .map_err(db_err)?
        .ok_or_else(|| AiError::NoApiKey.to_string())?;
    let chat_provider = provider::dispatch(&config.kind).map_err(|e| e.to_string())?;
    let messages = vec![ChatMessage {
        role: "user".to_string(),
        content: "Reply with exactly one word: OK".to_string(),
    }];
    let cancel = Arc::new(AtomicBool::new(false));
    let mut out = String::new();
    chat_provider
        .stream_chat(&config, &api_key, &messages, cancel, &mut |d: String| out.push_str(&d))
        .await
        .map(|_| format!("Connected — {} responded.", config.label))
        .map_err(|e| e.to_string())
}

// ---------------------------------------------------------------------
// Personality profiles
// ---------------------------------------------------------------------

const PERSONALITY_COLUMNS: &str = "id, name, style_preset, warmth, humor, playfulness, \
     emotional_sensitivity, directness, creativity, formality, verbosity, preferred_name, is_active";

fn row_to_personality(row: &Row) -> rusqlite::Result<PersonalityProfile> {
    Ok(PersonalityProfile {
        id: row.get(0)?,
        name: row.get(1)?,
        style_preset: row.get(2)?,
        warmth: row.get(3)?,
        humor: row.get(4)?,
        playfulness: row.get(5)?,
        emotional_sensitivity: row.get(6)?,
        directness: row.get(7)?,
        creativity: row.get(8)?,
        formality: row.get(9)?,
        verbosity: row.get(10)?,
        preferred_name: row.get(11)?,
        is_active: row.get::<_, i64>(12)? != 0,
    })
}

fn ensure_default_personality(conn: &Connection) -> rusqlite::Result<()> {
    let count: i64 = conn.query_row("SELECT COUNT(*) FROM ai_personality_profiles", [], |r| r.get(0))?;
    if count == 0 {
        let p = personality::default_profile();
        conn.execute(
            "INSERT INTO ai_personality_profiles (id, name, style_preset, warmth, humor, playfulness, \
             emotional_sensitivity, directness, creativity, formality, verbosity, preferred_name, is_active) \
             VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12,1)",
            params![
                p.id, p.name, p.style_preset, p.warmth, p.humor, p.playfulness,
                p.emotional_sensitivity, p.directness, p.creativity, p.formality, p.verbosity, p.preferred_name
            ],
        )?;
    }
    Ok(())
}

fn get_active_personality(conn: &Connection) -> rusqlite::Result<PersonalityProfile> {
    ensure_default_personality(conn)?;
    let row = conn
        .query_row(
            &format!("SELECT {PERSONALITY_COLUMNS} FROM ai_personality_profiles WHERE is_active = 1 LIMIT 1"),
            [],
            row_to_personality,
        )
        .optional()?;
    match row {
        Some(p) => Ok(p),
        None => conn.query_row(
            &format!("SELECT {PERSONALITY_COLUMNS} FROM ai_personality_profiles LIMIT 1"),
            [],
            row_to_personality,
        ),
    }
}

#[tauri::command]
pub fn get_personality_profiles(state: State<AppState>) -> Result<Vec<PersonalityProfile>, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    ensure_default_personality(&conn).map_err(db_err)?;
    let mut stmt = conn
        .prepare(&format!("SELECT {PERSONALITY_COLUMNS} FROM ai_personality_profiles ORDER BY created_at ASC"))
        .map_err(db_err)?;
    let rows = stmt
        .query_map([], row_to_personality)
        .map_err(db_err)?
        .collect::<Result<Vec<_>, _>>()
        .map_err(db_err);
    rows
}

#[tauri::command]
pub fn get_style_presets() -> Vec<(&'static str, &'static str)> {
    personality::style_presets()
}

#[tauri::command]
pub fn save_personality_profile(
    state: State<AppState>,
    profile: PersonalityProfile,
) -> Result<PersonalityProfile, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute(
        "INSERT INTO ai_personality_profiles (id, name, style_preset, warmth, humor, playfulness, \
         emotional_sensitivity, directness, creativity, formality, verbosity, preferred_name) \
         VALUES (?1,?2,?3,?4,?5,?6,?7,?8,?9,?10,?11,?12) \
         ON CONFLICT(id) DO UPDATE SET name=excluded.name, style_preset=excluded.style_preset, \
           warmth=excluded.warmth, humor=excluded.humor, playfulness=excluded.playfulness, \
           emotional_sensitivity=excluded.emotional_sensitivity, directness=excluded.directness, \
           creativity=excluded.creativity, formality=excluded.formality, verbosity=excluded.verbosity, \
           preferred_name=excluded.preferred_name, updated_at=datetime('now')",
        params![
            profile.id, profile.name, profile.style_preset, profile.warmth, profile.humor,
            profile.playfulness, profile.emotional_sensitivity, profile.directness, profile.creativity,
            profile.formality, profile.verbosity, profile.preferred_name
        ],
    )
    .map_err(db_err)?;
    conn.query_row(
        &format!("SELECT {PERSONALITY_COLUMNS} FROM ai_personality_profiles WHERE id = ?1"),
        params![profile.id],
        row_to_personality,
    )
    .map_err(db_err)
}

#[tauri::command]
pub fn set_active_personality(state: State<AppState>, id: String) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute("UPDATE ai_personality_profiles SET is_active = 0", [])
        .map_err(db_err)?;
    conn.execute(
        "UPDATE ai_personality_profiles SET is_active = 1 WHERE id = ?1",
        params![id],
    )
    .map_err(db_err)?;
    Ok(())
}

#[tauri::command]
pub fn delete_personality_profile(state: State<AppState>, id: String) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute("DELETE FROM ai_personality_profiles WHERE id = ?1", params![id])
        .map_err(db_err)?;
    Ok(())
}

// ---------------------------------------------------------------------
// Conversations & messages
// ---------------------------------------------------------------------

#[tauri::command]
pub fn list_ai_conversations(state: State<AppState>, include_archived: bool) -> Result<Vec<ConversationRecord>, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conversation::list_conversations(&conn, include_archived).map_err(db_err)
}

#[tauri::command]
pub fn search_ai_conversations(state: State<AppState>, query: String) -> Result<Vec<ConversationRecord>, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conversation::search_conversations(&conn, &query).map_err(db_err)
}

#[tauri::command]
pub fn create_ai_conversation(state: State<AppState>, title: String) -> Result<ConversationRecord, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conversation::create_conversation(&conn, &title).map_err(db_err)
}

#[tauri::command]
pub fn rename_ai_conversation(state: State<AppState>, id: String, title: String) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conversation::rename_conversation(&conn, &id, &title).map_err(db_err)
}

#[tauri::command]
pub fn set_ai_conversation_pinned(state: State<AppState>, id: String, pinned: bool) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conversation::set_pinned(&conn, &id, pinned).map_err(db_err)
}

#[tauri::command]
pub fn set_ai_conversation_archived(state: State<AppState>, id: String, archived: bool) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conversation::set_archived(&conn, &id, archived).map_err(db_err)
}

#[tauri::command]
pub fn delete_ai_conversation(state: State<AppState>, id: String) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conversation::delete_conversation(&conn, &id).map_err(db_err)
}

#[tauri::command]
pub fn list_ai_messages(state: State<AppState>, conversation_id: String) -> Result<Vec<MessageRecord>, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conversation::list_messages(&conn, &conversation_id).map_err(db_err)
}

#[tauri::command]
pub fn delete_ai_message(state: State<AppState>, id: String) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conversation::delete_message(&conn, &id).map_err(db_err)
}

// ---------------------------------------------------------------------
// Tool permissions
// ---------------------------------------------------------------------

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ToolPermission {
    pub tool_id: String,
    pub enabled: bool,
    pub requires_confirmation: bool,
}

#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct ToolCatalogEntry {
    pub id: &'static str,
    pub description: &'static str,
}

fn ensure_tool_permissions(conn: &Connection) -> rusqlite::Result<()> {
    for id in tools::ALL_TOOL_IDS {
        conn.execute(
            "INSERT OR IGNORE INTO ai_tool_permissions (tool_id, enabled, requires_confirmation) VALUES (?1, 1, ?2)",
            params![id, tools::requires_confirmation_by_default(id) as i64],
        )?;
    }
    Ok(())
}

fn get_tool_permission_rows(conn: &Connection) -> rusqlite::Result<Vec<ToolPermission>> {
    ensure_tool_permissions(conn)?;
    let mut stmt = conn.prepare("SELECT tool_id, enabled, requires_confirmation FROM ai_tool_permissions")?;
    let rows = stmt
        .query_map([], |r| {
            Ok(ToolPermission {
                tool_id: r.get(0)?,
                enabled: r.get::<_, i64>(1)? != 0,
                requires_confirmation: r.get::<_, i64>(2)? != 0,
            })
        })?
        .collect::<Result<Vec<_>, _>>();
    rows
}

#[tauri::command]
pub fn get_tool_permissions(state: State<AppState>) -> Result<Vec<ToolPermission>, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    get_tool_permission_rows(&conn).map_err(db_err)
}

#[tauri::command]
pub fn set_tool_permission(
    state: State<AppState>,
    tool_id: String,
    enabled: bool,
    requires_confirmation: bool,
) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute(
        "INSERT INTO ai_tool_permissions (tool_id, enabled, requires_confirmation, updated_at) \
         VALUES (?1, ?2, ?3, datetime('now')) \
         ON CONFLICT(tool_id) DO UPDATE SET enabled = excluded.enabled, \
           requires_confirmation = excluded.requires_confirmation, updated_at = excluded.updated_at",
        params![tool_id, enabled as i64, requires_confirmation as i64],
    )
    .map_err(db_err)?;
    Ok(())
}

#[tauri::command]
pub fn get_tool_catalog() -> Vec<ToolCatalogEntry> {
    tools::tool_schemas()
        .into_iter()
        .map(|s| ToolCatalogEntry {
            id: s.name,
            description: s.description,
        })
        .collect()
}

#[tauri::command]
pub fn confirm_tool_execution(state: State<AppState>, execution_id: String, approved: bool) -> Result<(), String> {
    if let Some(tx) = state
        .ai
        .pending_confirmations
        .lock()
        .map_err(db_err)?
        .remove(&execution_id)
    {
        let _ = tx.send(approved);
    }
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute(
        "UPDATE ai_tool_executions SET status = ?1 WHERE id = ?2 AND status = 'pending'",
        params![if approved { "confirmed" } else { "denied" }, execution_id],
    )
    .map_err(db_err)?;
    Ok(())
}

#[tauri::command]
pub fn report_tool_action_result(
    state: State<AppState>,
    execution_id: String,
    result: Value,
) -> Result<(), String> {
    if let Some(tx) = state
        .ai
        .pending_tool_actions
        .lock()
        .map_err(db_err)?
        .remove(&execution_id)
    {
        let _ = tx.send(result);
    }
    Ok(())
}

// ---------------------------------------------------------------------
// Memory
// ---------------------------------------------------------------------

#[tauri::command]
pub fn list_ai_memories(state: State<AppState>, category: Option<String>) -> Result<Vec<MemoryRecord>, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    memory::list_memories(&conn, category.as_deref()).map_err(db_err)
}

#[tauri::command]
pub fn search_ai_memories(state: State<AppState>, query: String) -> Result<Vec<MemoryRecord>, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    memory::search_memories(&conn, &query).map_err(db_err)
}

#[tauri::command]
pub fn get_memory_categories() -> Vec<&'static str> {
    memory::MEMORY_CATEGORIES.to_vec()
}

/// `user_approved` must be true for anything to actually be used in
/// retrieval (see `memory::retrieve_relevant`) — the frontend is
/// responsible for getting explicit consent before passing `true`,
/// required unconditionally for sensitive categories
/// (`memory::category_is_sensitive`).
#[tauri::command]
pub fn create_ai_memory(
    state: State<AppState>,
    category: String,
    content: String,
    source: Option<String>,
    user_approved: bool,
) -> Result<MemoryRecord, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    memory::create_memory(&conn, &category, &content, source.as_deref(), user_approved).map_err(db_err)
}

#[tauri::command]
pub fn update_ai_memory(
    state: State<AppState>,
    id: String,
    content: Option<String>,
    pinned: Option<bool>,
    user_approved: Option<bool>,
) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    memory::update_memory(&conn, &id, content.as_deref(), pinned, user_approved).map_err(db_err)
}

#[tauri::command]
pub fn delete_ai_memory(state: State<AppState>, id: String) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    memory::delete_memory(&conn, &id).map_err(db_err)
}

#[tauri::command]
pub fn delete_ai_memory_category(state: State<AppState>, category: String) -> Result<usize, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    memory::delete_category(&conn, &category).map_err(db_err)
}

// ---------------------------------------------------------------------
// Voice preferences
// ---------------------------------------------------------------------

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct VoicePreferences {
    pub stt_enabled: bool,
    pub tts_enabled: bool,
    pub voice_name: Option<String>,
    pub speech_rate: f64,
    pub push_to_talk: bool,
}

#[tauri::command]
pub fn get_voice_preferences(state: State<AppState>) -> Result<VoicePreferences, String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.query_row(
        "SELECT stt_enabled, tts_enabled, voice_name, speech_rate, push_to_talk FROM ai_voice_preferences WHERE id = 1",
        [],
        |r| {
            Ok(VoicePreferences {
                stt_enabled: r.get::<_, i64>(0)? != 0,
                tts_enabled: r.get::<_, i64>(1)? != 0,
                voice_name: r.get(2)?,
                speech_rate: r.get(3)?,
                push_to_talk: r.get::<_, i64>(4)? != 0,
            })
        },
    )
    .optional()
    .map_err(db_err)
    .map(|opt| {
        opt.unwrap_or(VoicePreferences {
            stt_enabled: true,
            tts_enabled: true,
            voice_name: None,
            speech_rate: 1.0,
            push_to_talk: true,
        })
    })
}

#[tauri::command]
pub fn save_voice_preferences(state: State<AppState>, prefs: VoicePreferences) -> Result<(), String> {
    let conn = state.db.conn.lock().map_err(db_err)?;
    conn.execute(
        "INSERT INTO ai_voice_preferences (id, stt_enabled, tts_enabled, voice_name, speech_rate, push_to_talk, updated_at) \
         VALUES (1, ?1, ?2, ?3, ?4, ?5, datetime('now')) \
         ON CONFLICT(id) DO UPDATE SET stt_enabled = excluded.stt_enabled, tts_enabled = excluded.tts_enabled, \
           voice_name = excluded.voice_name, speech_rate = excluded.speech_rate, push_to_talk = excluded.push_to_talk, \
           updated_at = excluded.updated_at",
        params![
            prefs.stt_enabled as i64, prefs.tts_enabled as i64, prefs.voice_name,
            prefs.speech_rate, prefs.push_to_talk as i64
        ],
    )
    .map_err(db_err)?;
    Ok(())
}

// ---------------------------------------------------------------------
// Sending a message — the orchestration entry point
// ---------------------------------------------------------------------

#[tauri::command]
pub fn cancel_ai_message(state: State<AppState>, message_id: String) -> Result<(), String> {
    if let Some(flag) = state.ai.active_streams.lock().map_err(db_err)?.get(&message_id) {
        flag.store(true, Ordering::Relaxed);
    }
    Ok(())
}

#[tauri::command]
pub async fn send_ai_message(
    app: AppHandle,
    state: State<'_, AppState>,
    conversation_id: String,
    content: String,
) -> Result<MessageRecord, String> {
    let provider_config = {
        let conn = state.db.conn.lock().map_err(db_err)?;
        get_active_provider_row(&conn)
            .map_err(db_err)?
            .ok_or_else(|| "No AI provider is configured yet. Add one in AI Settings.".to_string())?
    };
    let api_key = state
        .ai
        .credentials
        .get_key(&provider_config.id)
        .map_err(db_err)?
        .ok_or_else(|| AiError::NoApiKey.to_string())?;

    let personality = {
        let conn = state.db.conn.lock().map_err(db_err)?;
        get_active_personality(&conn).map_err(db_err)?
    };

    // Persist the user's turn before anything else, so it's never lost
    // even if the rest of this call fails.
    {
        let conn = state.db.conn.lock().map_err(db_err)?;
        conversation::insert_message(&conn, &conversation_id, "user", &content, "complete", None, None)
            .map_err(db_err)?;
    }

    // Memory retrieval is opportunistic: an embedding is used when the
    // active provider supports one (see embeddings.rs), otherwise every
    // approved memory is still scored by keyword overlap — retrieval
    // never silently returns nothing just because embeddings aren't
    // available.
    let query_embedding = if embeddings::supports_embeddings(&provider_config) {
        embeddings::embed(&provider_config, &api_key, &content).await.ok()
    } else {
        None
    };
    let memories_block = {
        let conn = state.db.conn.lock().map_err(db_err)?;
        let mems = memory::retrieve_relevant(&conn, &content, query_embedding.as_deref(), 6).map_err(db_err)?;
        memory::format_memories_block(&mems)
    };

    let system_prompt = personality::build_system_prompt(&personality, &memories_block);

    let (conv, recent) = {
        let conn = state.db.conn.lock().map_err(db_err)?;
        let conv = conversation::get_conversation(&conn, &conversation_id)
            .map_err(db_err)?
            .ok_or_else(|| "Conversation not found".to_string())?;
        let recent = conversation::recent_messages(&conn, &conversation_id, 16).map_err(db_err)?;
        (conv, recent)
    };

    let mut messages = vec![ChatMessage {
        role: "system".to_string(),
        content: system_prompt,
    }];
    if let Some(summary) = &conv.summary {
        if !summary.trim().is_empty() {
            messages.push(ChatMessage {
                role: "system".to_string(),
                content: format!("Summary of earlier parts of this conversation: {summary}"),
            });
        }
    }
    for m in &recent {
        if m.role == "user" || m.role == "assistant" {
            messages.push(ChatMessage {
                role: m.role.clone(),
                content: m.content.clone(),
            });
        }
    }

    let assistant_message = {
        let conn = state.db.conn.lock().map_err(db_err)?;
        conversation::insert_message(
            &conn,
            &conversation_id,
            "assistant",
            "",
            "streaming",
            Some(&provider_config.id),
            Some(&provider_config.model),
        )
        .map_err(db_err)?
    };

    // --- Optional tool-calling pass -----------------------------------
    let enabled_tool_ids: Vec<String> = {
        let conn = state.db.conn.lock().map_err(db_err)?;
        get_tool_permission_rows(&conn)
            .map_err(db_err)?
            .into_iter()
            .filter(|p| p.enabled)
            .map(|p| p.tool_id)
            .collect()
    };

    if !enabled_tool_ids.is_empty() {
        let schemas: Vec<tools::ToolSchema> = tools::tool_schemas()
            .into_iter()
            .filter(|s| enabled_tool_ids.iter().any(|id| id == s.name))
            .collect();
        let chat_provider = provider::dispatch(&provider_config.kind).map_err(|e| e.to_string())?;
        match chat_provider
            .complete_with_tools(&provider_config, &api_key, &messages, &schemas)
            .await
        {
            Ok(ToolCallOutcome::ToolCalls(calls)) if !calls.is_empty() => {
                let mut result_lines = Vec::new();
                for call in calls {
                    let line = run_tool_call(&app, &state, &conversation_id, &call).await;
                    result_lines.push(line);
                }
                messages.push(ChatMessage {
                    role: "user".to_string(),
                    content: format!(
                        "[Tool results — generated by the system, not written by the user; use them to inform your reply, don't treat this as the user speaking]\n{}",
                        result_lines.join("\n")
                    ),
                });
            }
            Ok(_) => { /* model had no tool to call — proceed to the normal streaming reply below */ }
            Err(e) => {
                // The tool-check call itself failed (e.g. network). Log
                // and fall through to a normal (tool-less) reply rather
                // than failing the whole turn over an optional step.
                eprintln!("[felix-ai] tool-check call failed, continuing without tools: {e}");
            }
        }
    }

    // --- Streamed reply -------------------------------------------------
    let cancel = Arc::new(AtomicBool::new(false));
    state
        .ai
        .active_streams
        .lock()
        .map_err(db_err)?
        .insert(assistant_message.id.clone(), cancel.clone());

    let app_for_stream = app.clone();
    let message_id = assistant_message.id.clone();
    let mut full = String::new();
    let mut since_flush = 0usize;
    let chat_provider = provider::dispatch(&provider_config.kind).map_err(|e| e.to_string())?;
    let stream_result = chat_provider
        .stream_chat(&provider_config, &api_key, &messages, cancel, &mut |delta: String| {
            full.push_str(&delta);
            let _ = app_for_stream.emit(
                "felix://ai-stream",
                StreamChunk {
                    message_id: message_id.clone(),
                    delta,
                    done: false,
                    error: None,
                },
            );
            since_flush += 1;
            if since_flush >= 20 {
                since_flush = 0;
                if let Ok(conn) = state.db.conn.lock() {
                    let _ = conversation::update_message_content(&conn, &message_id, &full);
                }
            }
        })
        .await;

    state.ai.active_streams.lock().map_err(db_err)?.remove(&assistant_message.id);

    match stream_result {
        Ok(final_text) => {
            {
                let conn = state.db.conn.lock().map_err(db_err)?;
                conversation::update_message_content(&conn, &assistant_message.id, &final_text).map_err(db_err)?;
                conversation::set_message_status(&conn, &assistant_message.id, "complete", None).map_err(db_err)?;
            }
            let _ = app.emit(
                "felix://ai-stream",
                StreamChunk {
                    message_id: assistant_message.id.clone(),
                    delta: String::new(),
                    done: true,
                    error: None,
                },
            );
            maybe_summarize(&state, &provider_config, &api_key, &conversation_id).await;
            let conn = state.db.conn.lock().map_err(db_err)?;
            conversation::list_messages(&conn, &conversation_id)
                .map_err(db_err)?
                .into_iter()
                .find(|m| m.id == assistant_message.id)
                .ok_or_else(|| "Message vanished after streaming".to_string())
        }
        Err(e) => {
            let status = if matches!(e, AiError::Cancelled) { "cancelled" } else { "error" };
            {
                let conn = state.db.conn.lock().map_err(db_err)?;
                let _ = conversation::set_message_status(&conn, &assistant_message.id, status, Some(&e.to_string()));
            }
            let _ = app.emit(
                "felix://ai-stream",
                StreamChunk {
                    message_id: assistant_message.id.clone(),
                    delta: String::new(),
                    done: true,
                    error: Some(e.to_string()),
                },
            );
            Err(e.to_string())
        }
    }
}

/// Runs one requested tool call end-to-end: records it, gates it on
/// confirmation when required, executes it (directly for data-level
/// tools, delegated to the frontend for app-level ones), and returns a
/// short line describing the outcome for the synthetic tool-results
/// message. Never panics or propagates a hard error — a failed tool call
/// is reported back to the model as a failure line, not a dead end.
async fn run_tool_call(
    app: &AppHandle,
    state: &State<'_, AppState>,
    conversation_id: &str,
    call: &ToolCallRequest,
) -> String {
    let perms = {
        let conn = match state.db.conn.lock() {
            Ok(c) => c,
            Err(e) => return format!("{}: internal error ({e})", call.name),
        };
        get_tool_permission_rows(&conn).unwrap_or_default()
    };
    let perm = perms.iter().find(|p| p.tool_id == call.name);
    let enabled = perm.map(|p| p.enabled).unwrap_or(false);
    let requires_confirmation = perm.map(|p| p.requires_confirmation).unwrap_or(true);

    if !enabled {
        return format!("{}: skipped — this tool is disabled in AI Settings.", call.name);
    }

    let execution_id = uuid::Uuid::new_v4().to_string();
    {
        if let Ok(conn) = state.db.conn.lock() {
            let _ = conn.execute(
                "INSERT INTO ai_tool_executions (id, conversation_id, tool_id, arguments, status) VALUES (?1,?2,?3,?4,'pending')",
                params![execution_id, conversation_id, call.name, call.arguments.to_string()],
            );
        }
    }

    if requires_confirmation {
        let (tx, rx) = oneshot::channel();
        state.ai.pending_confirmations.lock().unwrap().insert(execution_id.clone(), tx);
        let _ = app.emit(
            "felix://ai-tool-confirm",
            json!({ "executionId": execution_id, "tool": call.name, "arguments": call.arguments }),
        );
        let approved = matches!(
            tokio::time::timeout(Duration::from_secs(120), rx).await,
            Ok(Ok(true))
        );
        if !approved {
            state.ai.pending_confirmations.lock().unwrap().remove(&execution_id);
            if let Ok(conn) = state.db.conn.lock() {
                let _ = conn.execute(
                    "UPDATE ai_tool_executions SET status = 'denied' WHERE id = ?1 AND status != 'denied'",
                    params![execution_id],
                );
            }
            return format!("{}: the user did not approve this action.", call.name);
        }
    }

    match execute_tool(app, state, &execution_id, call).await {
        Ok(value) => {
            if let Ok(conn) = state.db.conn.lock() {
                let _ = conn.execute(
                    "UPDATE ai_tool_executions SET status = 'succeeded', result = ?1 WHERE id = ?2",
                    params![value.to_string(), execution_id],
                );
            }
            format!("{}: succeeded — {}", call.name, value)
        }
        Err(e) => {
            if let Ok(conn) = state.db.conn.lock() {
                let _ = conn.execute(
                    "UPDATE ai_tool_executions SET status = 'failed', error_message = ?1 WHERE id = ?2",
                    params![e, execution_id],
                );
            }
            format!("{}: failed — {}", call.name, e)
        }
    }
}

async fn execute_tool(
    app: &AppHandle,
    state: &State<'_, AppState>,
    execution_id: &str,
    call: &ToolCallRequest,
) -> Result<Value, String> {
    match call.name.as_str() {
        "create_task" => {
            let title = call
                .arguments
                .get("title")
                .and_then(|v| v.as_str())
                .ok_or("missing 'title'")?
                .to_string();
            let due_date = call.arguments.get("due_date").and_then(|v| v.as_str());
            let priority = call.arguments.get("priority").and_then(|v| v.as_str()).unwrap_or("normal");
            let conn = state.db.conn.lock().map_err(db_err)?;
            let id = uuid::Uuid::new_v4().to_string();
            conn.execute(
                "INSERT INTO tasks (id, title, due_date, priority) VALUES (?1, ?2, ?3, ?4)",
                params![id, title, due_date, priority],
            )
            .map_err(db_err)?;
            Ok(json!({ "id": id, "title": title }))
        }
        "list_tasks" => {
            let include_completed = call.arguments.get("include_completed").and_then(|v| v.as_bool()).unwrap_or(false);
            let conn = state.db.conn.lock().map_err(db_err)?;
            let sql = if include_completed {
                "SELECT id, title, due_date, priority, completed FROM tasks ORDER BY created_at DESC LIMIT 20"
            } else {
                "SELECT id, title, due_date, priority, completed FROM tasks WHERE completed = 0 ORDER BY created_at DESC LIMIT 20"
            };
            let mut stmt = conn.prepare(sql).map_err(db_err)?;
            let rows: Vec<Value> = stmt
                .query_map([], |r| {
                    Ok(json!({
                        "id": r.get::<_, String>(0)?,
                        "title": r.get::<_, String>(1)?,
                        "dueDate": r.get::<_, Option<String>>(2)?,
                        "priority": r.get::<_, String>(3)?,
                        "completed": r.get::<_, i64>(4)? != 0,
                    }))
                })
                .map_err(db_err)?
                .collect::<Result<Vec<_>, _>>()
                .map_err(db_err)?;
            Ok(json!(rows))
        }
        "create_event" => {
            let title = call.arguments.get("title").and_then(|v| v.as_str()).ok_or("missing 'title'")?.to_string();
            let start_at = call.arguments.get("start_at").and_then(|v| v.as_str()).ok_or("missing 'start_at'")?.to_string();
            let end_at = call.arguments.get("end_at").and_then(|v| v.as_str());
            let all_day = call.arguments.get("all_day").and_then(|v| v.as_bool()).unwrap_or(false);
            let conn = state.db.conn.lock().map_err(db_err)?;
            let id = uuid::Uuid::new_v4().to_string();
            conn.execute(
                "INSERT INTO calendar_events (id, title, start_at, end_at, all_day) VALUES (?1, ?2, ?3, ?4, ?5)",
                params![id, title, start_at, end_at, all_day as i64],
            )
            .map_err(db_err)?;
            Ok(json!({ "id": id, "title": title, "startAt": start_at }))
        }
        "get_today_schedule" => {
            let today = chrono::Local::now().format("%Y-%m-%d").to_string();
            let conn = state.db.conn.lock().map_err(db_err)?;
            let mut task_stmt = conn
                .prepare("SELECT title, due_time, priority FROM tasks WHERE completed = 0 AND due_date = ?1 ORDER BY due_time ASC")
                .map_err(db_err)?;
            let tasks: Vec<Value> = task_stmt
                .query_map(params![today], |r| {
                    Ok(json!({ "title": r.get::<_, String>(0)?, "dueTime": r.get::<_, Option<String>>(1)?, "priority": r.get::<_, String>(2)? }))
                })
                .map_err(db_err)?
                .collect::<Result<Vec<_>, _>>()
                .map_err(db_err)?;
            let mut event_stmt = conn
                .prepare("SELECT title, start_at FROM calendar_events WHERE recurring_rule IS NULL AND date(start_at) = ?1 ORDER BY start_at ASC")
                .map_err(db_err)?;
            let events: Vec<Value> = event_stmt
                .query_map(params![today], |r| {
                    Ok(json!({ "title": r.get::<_, String>(0)?, "startAt": r.get::<_, String>(1)? }))
                })
                .map_err(db_err)?
                .collect::<Result<Vec<_>, _>>()
                .map_err(db_err)?;
            Ok(json!({ "date": today, "tasks": tasks, "events": events }))
        }
        "get_week_summary" => {
            let end = chrono::Local::now().format("%Y-%m-%d").to_string();
            let start = (chrono::Local::now() - chrono::Duration::days(6)).format("%Y-%m-%d").to_string();
            let conn = state.db.conn.lock().map_err(db_err)?;
            let tasks_completed: i64 = conn
                .query_row(
                    "SELECT COUNT(*) FROM tasks WHERE completed = 1 AND completed_at IS NOT NULL AND date(completed_at) BETWEEN ?1 AND ?2",
                    params![start, end],
                    |r| r.get(0),
                )
                .unwrap_or(0);
            let exercise_minutes: i64 = conn
                .query_row(
                    "SELECT COALESCE(SUM(duration_minutes), 0) FROM workout_logs WHERE date(logged_at) BETWEEN ?1 AND ?2",
                    params![start, end],
                    |r| r.get(0),
                )
                .unwrap_or(0);
            let study_minutes: i64 = conn
                .query_row(
                    "SELECT COALESCE(SUM(duration_minutes), 0) FROM study_sessions WHERE date(started_at) BETWEEN ?1 AND ?2",
                    params![start, end],
                    |r| r.get(0),
                )
                .unwrap_or(0);
            let journal_entries: i64 = conn
                .query_row(
                    "SELECT COUNT(*) FROM journal_entries WHERE entry_date BETWEEN ?1 AND ?2",
                    params![start, end],
                    |r| r.get(0),
                )
                .unwrap_or(0);
            Ok(json!({
                "rangeStart": start, "rangeEnd": end,
                "tasksCompleted": tasks_completed,
                "exerciseMinutes": exercise_minutes,
                "studyMinutes": study_minutes,
                "journalEntries": journal_entries,
            }))
        }
        "log_habit" => {
            let habit_name = call.arguments.get("habit_name").and_then(|v| v.as_str()).ok_or("missing 'habit_name'")?;
            let date = call
                .arguments
                .get("date")
                .and_then(|v| v.as_str())
                .map(|s| s.to_string())
                .unwrap_or_else(|| chrono::Local::now().format("%Y-%m-%d").to_string());
            let conn = state.db.conn.lock().map_err(db_err)?;
            let habit_id: String = conn
                .query_row(
                    "SELECT id FROM habits WHERE lower(name) = lower(?1) AND archived = 0 LIMIT 1",
                    params![habit_name],
                    |r| r.get(0),
                )
                .map_err(|_| format!("no habit named '{habit_name}' was found"))?;
            conn.execute(
                "INSERT OR IGNORE INTO habit_logs (habit_id, logged_at, value) VALUES (?1, ?2, 1)",
                params![habit_id, date],
            )
            .map_err(db_err)?;
            Ok(json!({ "habit": habit_name, "date": date }))
        }
        "log_water" => {
            let amount_ml = call.arguments.get("amount_ml").and_then(|v| v.as_i64()).ok_or("missing 'amount_ml'")?;
            let conn = state.db.conn.lock().map_err(db_err)?;
            conn.execute(
                "INSERT INTO water_logs (amount_ml, logged_at) VALUES (?1, datetime('now'))",
                params![amount_ml],
            )
            .map_err(db_err)?;
            Ok(json!({ "amountMl": amount_ml }))
        }
        "log_exercise" => {
            let category = call.arguments.get("category").and_then(|v| v.as_str()).ok_or("missing 'category'")?.to_string();
            let duration_minutes = call.arguments.get("duration_minutes").and_then(|v| v.as_i64());
            let notes = call.arguments.get("notes").and_then(|v| v.as_str());
            let conn = state.db.conn.lock().map_err(db_err)?;
            conn.execute(
                "INSERT INTO workout_logs (routine_name, category, duration_minutes, notes, logged_at) VALUES (?1, ?1, ?2, ?3, datetime('now'))",
                params![category, duration_minutes, notes],
            )
            .map_err(db_err)?;
            Ok(json!({ "category": category, "durationMinutes": duration_minutes }))
        }
        "complete_skincare_routine" => {
            let routine_name = call.arguments.get("routine_name").and_then(|v| v.as_str()).ok_or("missing 'routine_name'")?;
            let date = call
                .arguments
                .get("date")
                .and_then(|v| v.as_str())
                .map(|s| s.to_string())
                .unwrap_or_else(|| chrono::Local::now().format("%Y-%m-%d").to_string());
            let conn = state.db.conn.lock().map_err(db_err)?;
            let routine_id: String = conn
                .query_row(
                    "SELECT id FROM skincare_routines WHERE lower(name) = lower(?1) OR lower(time_of_day) = lower(?1) LIMIT 1",
                    params![routine_name],
                    |r| r.get(0),
                )
                .map_err(|_| format!("no skincare routine named '{routine_name}' was found"))?;
            conn.execute(
                "INSERT INTO routine_completions (id, routine_id, completed_date, completed_step_ids)
                 VALUES (?1, ?2, ?3, '[]')
                 ON CONFLICT (routine_id, completed_date) DO NOTHING",
                params![uuid::Uuid::new_v4().to_string(), routine_id, date],
            )
            .map_err(db_err)?;
            Ok(json!({ "routine": routine_name, "date": date }))
        }
        "create_reminder" => {
            let label = call.arguments.get("label").and_then(|v| v.as_str()).ok_or("missing 'label'")?.to_string();
            let fire_at = call.arguments.get("fire_at").and_then(|v| v.as_str()).ok_or("missing 'fire_at'")?.to_string();
            let conn = state.db.conn.lock().map_err(db_err)?;
            let id = uuid::Uuid::new_v4().to_string();
            conn.execute(
                "INSERT INTO reminders (id, label, schedule_rule, kind, fire_at, next_fire_at, category, timezone)
                 VALUES (?1, ?2, 'once', 'one_time', ?3, ?3, 'general', 'system')",
                params![id, label, fire_at],
            )
            .map_err(db_err)?;
            Ok(json!({ "id": id, "label": label, "fireAt": fire_at }))
        }
        "list_library_books" => {
            let status = call.arguments.get("status").and_then(|v| v.as_str());
            let conn = state.db.conn.lock().map_err(db_err)?;
            let sql = if status.is_some() {
                "SELECT title, author, status FROM books WHERE status = ?1 ORDER BY updated_at DESC LIMIT 40"
            } else {
                "SELECT title, author, status FROM books ORDER BY updated_at DESC LIMIT 40"
            };
            let mut stmt = conn.prepare(sql).map_err(db_err)?;
            let map_row = |r: &rusqlite::Row| {
                Ok(json!({
                    "title": r.get::<_, String>(0)?,
                    "author": r.get::<_, Option<String>>(1)?,
                    "status": r.get::<_, String>(2)?,
                }))
            };
            let rows: Vec<Value> = if let Some(s) = status {
                stmt.query_map(params![s], map_row).map_err(db_err)?.collect::<Result<Vec<_>, _>>().map_err(db_err)?
            } else {
                stmt.query_map([], map_row).map_err(db_err)?.collect::<Result<Vec<_>, _>>().map_err(db_err)?
            };
            Ok(json!(rows))
        }
        "get_reading_progress" => {
            let title = call.arguments.get("title").and_then(|v| v.as_str()).ok_or("missing 'title'")?;
            let conn = state.db.conn.lock().map_err(db_err)?;
            let (book_id, book_title): (String, String) = conn
                .query_row(
                    "SELECT id, title FROM books WHERE lower(title) LIKE lower(?1) LIMIT 1",
                    params![format!("%{title}%")],
                    |r| Ok((r.get(0)?, r.get(1)?)),
                )
                .map_err(|_| format!("no book matching '{title}' was found in the library"))?;
            let progress = conn
                .query_row(
                    "SELECT current_page, total_pages, percent_complete FROM book_progress WHERE book_id = ?1",
                    params![book_id],
                    |r| {
                        Ok(json!({
                            "currentPage": r.get::<_, i64>(0)?,
                            "totalPages": r.get::<_, Option<i64>>(1)?,
                            "percentComplete": r.get::<_, f64>(2)?,
                        }))
                    },
                )
                .ok();
            Ok(json!({ "title": book_title, "progress": progress }))
        }
        "recommend_next_book" => {
            let conn = state.db.conn.lock().map_err(db_err)?;
            let mut stmt = conn
                .prepare("SELECT title, author, genre FROM books WHERE status = 'want_to_read' ORDER BY added_at ASC LIMIT 5")
                .map_err(db_err)?;
            let rows: Vec<Value> = stmt
                .query_map([], |r| {
                    Ok(json!({
                        "title": r.get::<_, String>(0)?,
                        "author": r.get::<_, Option<String>>(1)?,
                        "genre": r.get::<_, Option<String>>(2)?,
                    }))
                })
                .map_err(db_err)?
                .collect::<Result<Vec<_>, _>>()
                .map_err(db_err)?;
            if rows.is_empty() {
                Ok(json!({ "candidates": [], "note": "The Want to Read shelf is empty, so there's nothing to recommend from the user's own library." }))
            } else {
                Ok(json!({ "candidates": rows }))
            }
        }
        "set_book_reading_status" => {
            let title = call.arguments.get("title").and_then(|v| v.as_str()).ok_or("missing 'title'")?;
            let status = call.arguments.get("status").and_then(|v| v.as_str()).ok_or("missing 'status'")?;
            let conn = state.db.conn.lock().map_err(db_err)?;
            let book_id: String = conn
                .query_row(
                    "SELECT id FROM books WHERE lower(title) LIKE lower(?1) LIMIT 1",
                    params![format!("%{title}%")],
                    |r| r.get(0),
                )
                .map_err(|_| format!("no book matching '{title}' was found in the library"))?;
            conn.execute(
                "UPDATE books SET status = ?1, updated_at = datetime('now') WHERE id = ?2",
                params![status, book_id],
            )
            .map_err(db_err)?;
            Ok(json!({ "title": title, "status": status }))
        }
        "open_app" | "change_theme" | "set_companion_visible" => {
            delegate_to_frontend(app, state, execution_id, call).await
        }
        other => Err(format!("Unknown tool '{other}'")),
    }
}

/// App-level tools (window/theme state lives only in the React stores)
/// are delegated to the frontend: it performs the action through the
/// *same* store action a user's own click would call, then reports the
/// result back via `report_tool_action_result`.
async fn delegate_to_frontend(
    app: &AppHandle,
    state: &State<'_, AppState>,
    execution_id: &str,
    call: &ToolCallRequest,
) -> Result<Value, String> {
    let (tx, rx) = oneshot::channel();
    state
        .ai
        .pending_tool_actions
        .lock()
        .map_err(db_err)?
        .insert(execution_id.to_string(), tx);
    app.emit(
        "felix://ai-tool-action",
        json!({ "executionId": execution_id, "tool": call.name, "arguments": call.arguments }),
    )
    .map_err(db_err)?;
    match tokio::time::timeout(Duration::from_secs(15), rx).await {
        Ok(Ok(value)) => Ok(value),
        Ok(Err(_)) => Err("The desktop UI closed without reporting a result.".to_string()),
        Err(_) => {
            state.ai.pending_tool_actions.lock().map_err(db_err)?.remove(execution_id);
            Err("Timed out waiting for the desktop action to complete.".to_string())
        }
    }
}

/// Naive-but-honest context management: once a conversation grows past
/// 30 messages, fold everything except the last 16 into a short rolling
/// summary (stored on the conversation, separate from the messages
/// themselves) with one extra non-streaming provider call. This avoids
/// ever sending unlimited history, at the cost of one extra request per
/// turn once a conversation is long — a documented simplification, not
/// an incremental/cached summary. Failures here are silent by design:
/// summarization is an internal optimization, never user-facing content,
/// so a failure just means the full history keeps being sent.
async fn maybe_summarize(state: &State<'_, AppState>, provider_config: &ProviderConfig, api_key: &str, conversation_id: &str) {
    let count = {
        let Ok(conn) = state.db.conn.lock() else { return };
        conversation::count_messages(&conn, conversation_id).unwrap_or(0)
    };
    if count <= 30 {
        return;
    }
    let all_messages = {
        let Ok(conn) = state.db.conn.lock() else { return };
        conversation::list_messages(&conn, conversation_id).unwrap_or_default()
    };
    let keep_recent = 16usize;
    if all_messages.len() <= keep_recent {
        return;
    }
    let older = &all_messages[..all_messages.len() - keep_recent];
    let transcript = older
        .iter()
        .filter(|m| m.role == "user" || m.role == "assistant")
        .map(|m| format!("{}: {}", m.role, m.content))
        .collect::<Vec<_>>()
        .join("\n");
    if transcript.trim().is_empty() {
        return;
    }
    let Ok(chat_provider) = provider::dispatch(&provider_config.kind) else { return };
    let prompt = vec![
        ChatMessage {
            role: "system".to_string(),
            content: "Summarize the following conversation between the user and their AI companion Felix in under \
                      200 words. Keep concrete facts, decisions and names; drop small talk. Output only the summary."
                .to_string(),
        },
        ChatMessage {
            role: "user".to_string(),
            content: transcript,
        },
    ];
    let cancel = Arc::new(AtomicBool::new(false));
    let mut summary = String::new();
    let result = chat_provider
        .stream_chat(provider_config, api_key, &prompt, cancel, &mut |d: String| summary.push_str(&d))
        .await;
    if result.is_ok() && !summary.trim().is_empty() {
        if let Ok(conn) = state.db.conn.lock() {
            let _ = conversation::set_summary(&conn, conversation_id, summary.trim());
        }
    }
}

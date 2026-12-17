pub mod conversation;
pub mod credentials;
pub mod embeddings;
pub mod memory;
pub mod personality;
pub mod provider;
pub mod provider_anthropic;
pub mod provider_openai;
pub mod sse;
pub mod tools;
pub mod types;

use std::collections::HashMap;
use std::sync::atomic::AtomicBool;
use std::sync::{Arc, Mutex};
use tokio::sync::oneshot;

/// In-memory coordination state for FELIX AI, held in `AppState` beside
/// the database. Nothing here is persisted — it only tracks requests
/// that are currently in flight within this process run.
pub struct AiRuntime {
    pub credentials: credentials::CredentialStore,
    /// message_id -> cancellation flag for an in-flight streaming request.
    pub active_streams: Mutex<HashMap<String, Arc<AtomicBool>>>,
    /// execution_id -> the oneshot a pending confirmation prompt is
    /// waiting on (resolved by `confirm_tool_execution`).
    pub pending_confirmations: Mutex<HashMap<String, oneshot::Sender<bool>>>,
    /// execution_id -> the oneshot a frontend-delegated tool action is
    /// waiting on (resolved by `report_tool_action_result`).
    pub pending_tool_actions: Mutex<HashMap<String, oneshot::Sender<serde_json::Value>>>,
}

impl AiRuntime {
    pub fn new(app_data_dir: &std::path::Path) -> Self {
        Self {
            credentials: credentials::CredentialStore::new(app_data_dir),
            active_streams: Mutex::new(HashMap::new()),
            pending_confirmations: Mutex::new(HashMap::new()),
            pending_tool_actions: Mutex::new(HashMap::new()),
        }
    }
}

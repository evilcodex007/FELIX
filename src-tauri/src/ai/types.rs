use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ChatMessage {
    pub role: String, // "system" | "user" | "assistant"
    pub content: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProviderConfig {
    pub id: String,
    pub kind: String, // "openai-compatible" | "anthropic-compatible"
    pub label: String,
    pub endpoint: Option<String>,
    pub model: String,
    pub temperature: f64,
    pub max_tokens: i64,
    pub streaming: bool,
    pub has_credential: bool,
    pub is_active: bool,
}

/// What the frontend sends to configure or test a provider. Deliberately
/// a separate type from `ProviderConfig`: this one *can* carry a raw key
/// (only in-memory, for the duration of one IPC call), the other never
/// does — it's what gets persisted/returned.
#[derive(Debug, Clone, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProviderConfigInput {
    pub id: String,
    pub kind: String,
    pub label: String,
    pub endpoint: Option<String>,
    pub model: String,
    pub temperature: f64,
    pub max_tokens: i64,
    pub streaming: bool,
    /// Present only when the user is setting/changing the key this call;
    /// omitted when just editing model/temperature/etc.
    pub api_key: Option<String>,
}

#[derive(Debug, Clone, Serialize)]
#[serde(tag = "kind", rename_all = "camelCase")]
pub enum AiError {
    NoApiKey,
    InvalidApiKey,
    RateLimited,
    Timeout,
    NetworkUnavailable { detail: String },
    ProviderUnavailable { status: u16, detail: String },
    MalformedResponse { detail: String },
    Cancelled,
    Other { detail: String },
}

impl std::fmt::Display for AiError {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        match self {
            AiError::NoApiKey => write!(f, "No API key configured for this provider."),
            AiError::InvalidApiKey => {
                write!(f, "The provider rejected this API key as invalid.")
            }
            AiError::RateLimited => write!(f, "Rate limit exceeded — try again shortly."),
            AiError::Timeout => write!(f, "The request timed out."),
            AiError::NetworkUnavailable { detail } => {
                write!(f, "Network unavailable: {detail}")
            }
            AiError::ProviderUnavailable { status, detail } => {
                write!(f, "Provider returned {status}: {detail}")
            }
            AiError::MalformedResponse { detail } => {
                write!(f, "Received a malformed response: {detail}")
            }
            AiError::Cancelled => write!(f, "Request cancelled."),
            AiError::Other { detail } => write!(f, "{detail}"),
        }
    }
}

impl std::error::Error for AiError {}

/// One chunk of a streaming response, emitted to the frontend as a Tauri
/// event (`felix://ai-stream`) so the UI never has to poll.
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct StreamChunk {
    pub message_id: String,
    pub delta: String,
    pub done: bool,
    pub error: Option<String>,
}

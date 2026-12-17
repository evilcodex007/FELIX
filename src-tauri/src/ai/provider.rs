use super::tools::{ToolCallOutcome, ToolSchema};
use super::types::{AiError, ChatMessage, ProviderConfig};
use std::sync::atomic::AtomicBool;
use std::sync::Arc;

/// Implemented once per provider family. Adding a new cloud AI provider
/// means adding a new struct implementing this trait and one new arm in
/// `dispatch()` below — nothing else in the app needs to change (the
/// conversation engine, memory system and tool-calling layer all talk to
/// providers only through this interface).
#[async_trait::async_trait]
pub trait ChatProvider: Send + Sync {
    /// Streams a chat completion, calling `on_delta` with each text
    /// fragment as it arrives, and returns the full accumulated text on
    /// success. `cancel` is checked between network reads so an
    /// in-flight request can be aborted from a separate Tauri command.
    async fn stream_chat(
        &self,
        config: &ProviderConfig,
        api_key: &str,
        messages: &[ChatMessage],
        cancel: Arc<AtomicBool>,
        on_delta: &mut (dyn FnMut(String) + Send),
    ) -> Result<String, AiError>;

    /// A single non-streaming turn offering the model a set of callable
    /// tools (real provider-native function/tool calling — OpenAI's
    /// `tools`/`tool_calls`, Anthropic's `tools`/`tool_use` blocks). Used
    /// only for the one "does the model want to call a tool?" turn;
    /// `stream_chat` handles the regular conversational turns.
    async fn complete_with_tools(
        &self,
        config: &ProviderConfig,
        api_key: &str,
        messages: &[ChatMessage],
        tools: &[ToolSchema],
    ) -> Result<ToolCallOutcome, AiError>;
}

pub fn dispatch(kind: &str) -> Result<Box<dyn ChatProvider>, AiError> {
    match kind {
        "openai-compatible" => Ok(Box::new(super::provider_openai::OpenAiProvider)),
        "anthropic-compatible" => Ok(Box::new(super::provider_anthropic::AnthropicProvider)),
        other => Err(AiError::Other {
            detail: format!("Unknown provider kind '{other}'"),
        }),
    }
}

/// Maps a reqwest-level failure (DNS/connect/TLS/timeout) to our typed
/// AiError, shared by both provider implementations.
pub fn map_request_error(err: reqwest::Error) -> AiError {
    if err.is_timeout() {
        AiError::Timeout
    } else if err.is_connect() {
        AiError::NetworkUnavailable {
            detail: err.to_string(),
        }
    } else {
        AiError::Other {
            detail: err.to_string(),
        }
    }
}

pub fn map_status_error(status: reqwest::StatusCode, body: &str) -> AiError {
    match status.as_u16() {
        401 | 403 => AiError::InvalidApiKey,
        429 => AiError::RateLimited,
        _ => AiError::ProviderUnavailable {
            status: status.as_u16(),
            detail: truncate(body, 300),
        },
    }
}

fn truncate(s: &str, max: usize) -> String {
    if s.len() <= max {
        s.to_string()
    } else {
        format!("{}…", &s[..max])
    }
}

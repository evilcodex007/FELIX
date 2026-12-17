//! Optional embedding provider for memory retrieval. Currently supports
//! any `openai-compatible` provider (OpenAI's own `/embeddings` endpoint,
//! or a self-hosted one speaking the same protocol) — Anthropic has no
//! public embeddings endpoint as of this writing. When the active
//! provider isn't embedding-capable, callers fall back to keyword
//! scoring in `memory.rs`; nothing breaks, retrieval just gets less
//! precise. This keeps the embedding provider a pluggable concern rather
//! than a hard dependency, per the spec's "keep the embedding provider
//! configurable" requirement.

use super::types::{AiError, ProviderConfig};
use std::time::Duration;

const DEFAULT_EMBEDDING_MODEL: &str = "text-embedding-3-small";

pub fn supports_embeddings(config: &ProviderConfig) -> bool {
    config.kind == "openai-compatible"
}

pub async fn embed(config: &ProviderConfig, api_key: &str, text: &str) -> Result<Vec<f32>, AiError> {
    if !supports_embeddings(config) {
        return Err(AiError::Other {
            detail: "Active provider does not support embeddings".to_string(),
        });
    }
    let endpoint = config
        .endpoint
        .clone()
        .filter(|e| !e.trim().is_empty())
        .map(|chat_endpoint| chat_endpoint.replace("/chat/completions", "/embeddings"))
        .unwrap_or_else(|| "https://api.openai.com/v1/embeddings".to_string());

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(20))
        .build()
        .map_err(super::provider::map_request_error)?;

    let resp = client
        .post(&endpoint)
        .bearer_auth(api_key)
        .json(&serde_json::json!({ "model": DEFAULT_EMBEDDING_MODEL, "input": text }))
        .send()
        .await
        .map_err(super::provider::map_request_error)?;

    if !resp.status().is_success() {
        let status = resp.status();
        let body = resp.text().await.unwrap_or_default();
        return Err(super::provider::map_status_error(status, &body));
    }

    let parsed: serde_json::Value = resp.json().await.map_err(|e| AiError::MalformedResponse {
        detail: e.to_string(),
    })?;
    let vector = parsed["data"][0]["embedding"]
        .as_array()
        .ok_or_else(|| AiError::MalformedResponse {
            detail: "no embedding in response".to_string(),
        })?
        .iter()
        .filter_map(|v| v.as_f64())
        .map(|v| v as f32)
        .collect();
    Ok(vector)
}

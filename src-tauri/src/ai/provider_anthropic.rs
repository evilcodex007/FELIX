use super::provider::{map_request_error, map_status_error, ChatProvider};
use super::sse::SseLineBuffer;
use super::tools::{ToolCallOutcome, ToolCallRequest, ToolSchema};
use super::types::{AiError, ChatMessage, ProviderConfig};
use futures_util::StreamExt;
use serde_json::json;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::Duration;

const DEFAULT_ENDPOINT: &str = "https://api.anthropic.com/v1/messages";
const ANTHROPIC_VERSION: &str = "2023-06-01";

pub struct AnthropicProvider;

#[async_trait::async_trait]
impl ChatProvider for AnthropicProvider {
    async fn stream_chat(
        &self,
        config: &ProviderConfig,
        api_key: &str,
        messages: &[ChatMessage],
        cancel: Arc<AtomicBool>,
        on_delta: &mut (dyn FnMut(String) + Send),
    ) -> Result<String, AiError> {
        let endpoint = config
            .endpoint
            .clone()
            .filter(|e| !e.trim().is_empty())
            .unwrap_or_else(|| DEFAULT_ENDPOINT.to_string());

        // Anthropic takes the system prompt as a top-level field, not a
        // message with role "system" — fold any such messages together.
        let system_prompt: String = messages
            .iter()
            .filter(|m| m.role == "system")
            .map(|m| m.content.as_str())
            .collect::<Vec<_>>()
            .join("\n\n");
        let turn_messages: Vec<_> = messages
            .iter()
            .filter(|m| m.role != "system")
            .map(|m| json!({ "role": m.role, "content": m.content }))
            .collect();

        let mut body = json!({
            "model": config.model,
            "messages": turn_messages,
            "max_tokens": config.max_tokens,
            "temperature": config.temperature,
            "stream": true,
        });
        if !system_prompt.is_empty() {
            body["system"] = json!(system_prompt);
        }

        let client = reqwest::Client::builder()
            .timeout(Duration::from_secs(60))
            .build()
            .map_err(map_request_error)?;

        let resp = client
            .post(&endpoint)
            .header("x-api-key", api_key)
            .header("anthropic-version", ANTHROPIC_VERSION)
            .json(&body)
            .send()
            .await
            .map_err(map_request_error)?;

        if !resp.status().is_success() {
            let status = resp.status();
            let text = resp.text().await.unwrap_or_default();
            return Err(map_status_error(status, &text));
        }

        let mut full = String::new();
        let mut buffer = SseLineBuffer::new();
        let mut stream = resp.bytes_stream();

        while let Some(chunk) = stream.next().await {
            if cancel.load(Ordering::Relaxed) {
                return Err(AiError::Cancelled);
            }
            let chunk = chunk.map_err(map_request_error)?;
            for line in buffer.push(&chunk) {
                let Some(data) = line.strip_prefix("data: ") else {
                    continue;
                };
                let parsed: serde_json::Value = match serde_json::from_str(data) {
                    Ok(v) => v,
                    Err(_) => continue,
                };
                let event_type = parsed["type"].as_str().map(|s| s.to_string());
                match event_type.as_deref() {
                    Some("content_block_delta") => {
                        if let Some(text) = parsed["delta"]["text"].as_str().map(|s| s.to_string()) {
                            full.push_str(&text);
                            on_delta(text);
                        }
                    }
                    Some("error") => {
                        let detail = parsed["error"]["message"]
                            .as_str()
                            .unwrap_or("unknown provider error")
                            .to_string();
                        return Err(AiError::MalformedResponse { detail });
                    }
                    Some("message_stop") => return Ok(full),
                    _ => {}
                }
            }
        }

        Ok(full)
    }

    async fn complete_with_tools(
        &self,
        config: &ProviderConfig,
        api_key: &str,
        messages: &[ChatMessage],
        tools: &[ToolSchema],
    ) -> Result<ToolCallOutcome, AiError> {
        let endpoint = config
            .endpoint
            .clone()
            .filter(|e| !e.trim().is_empty())
            .unwrap_or_else(|| DEFAULT_ENDPOINT.to_string());

        let system_prompt: String = messages
            .iter()
            .filter(|m| m.role == "system")
            .map(|m| m.content.as_str())
            .collect::<Vec<_>>()
            .join("\n\n");
        let turn_messages: Vec<_> = messages
            .iter()
            .filter(|m| m.role != "system")
            .map(|m| json!({ "role": m.role, "content": m.content }))
            .collect();

        let tool_defs: Vec<_> = tools
            .iter()
            .map(|t| {
                json!({
                    "name": t.name,
                    "description": t.description,
                    "input_schema": t.parameters,
                })
            })
            .collect();

        let mut body = json!({
            "model": config.model,
            "messages": turn_messages,
            "max_tokens": config.max_tokens,
            "temperature": config.temperature,
            "tools": tool_defs,
            "stream": false,
        });
        if !system_prompt.is_empty() {
            body["system"] = json!(system_prompt);
        }

        let client = reqwest::Client::builder()
            .timeout(Duration::from_secs(45))
            .build()
            .map_err(map_request_error)?;

        let resp = client
            .post(&endpoint)
            .header("x-api-key", api_key)
            .header("anthropic-version", ANTHROPIC_VERSION)
            .json(&body)
            .send()
            .await
            .map_err(map_request_error)?;

        if !resp.status().is_success() {
            let status = resp.status();
            let text = resp.text().await.unwrap_or_default();
            return Err(map_status_error(status, &text));
        }

        let parsed: serde_json::Value = resp.json().await.map_err(|e| AiError::MalformedResponse {
            detail: e.to_string(),
        })?;

        let content = parsed["content"].as_array().cloned().unwrap_or_default();
        let tool_calls: Vec<ToolCallRequest> = content
            .iter()
            .filter(|c| c["type"] == "tool_use")
            .map(|c| ToolCallRequest {
                id: c["id"].as_str().unwrap_or_default().to_string(),
                name: c["name"].as_str().unwrap_or_default().to_string(),
                arguments: c["input"].clone(),
            })
            .collect();

        if !tool_calls.is_empty() {
            return Ok(ToolCallOutcome::ToolCalls(tool_calls));
        }

        let text = content
            .iter()
            .filter(|c| c["type"] == "text")
            .filter_map(|c| c["text"].as_str())
            .collect::<Vec<_>>()
            .join("");
        Ok(ToolCallOutcome::Text(text))
    }
}

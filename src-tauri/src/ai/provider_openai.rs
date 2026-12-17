use super::provider::{map_request_error, map_status_error, ChatProvider};
use super::sse::SseLineBuffer;
use super::tools::{ToolCallOutcome, ToolCallRequest, ToolSchema};
use super::types::{AiError, ChatMessage, ProviderConfig};
use futures_util::StreamExt;
use serde_json::json;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use std::time::Duration;

const DEFAULT_ENDPOINT: &str = "https://api.openai.com/v1/chat/completions";

pub struct OpenAiProvider;

#[async_trait::async_trait]
impl ChatProvider for OpenAiProvider {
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

        let body = json!({
            "model": config.model,
            "messages": messages,
            "temperature": config.temperature,
            "max_tokens": config.max_tokens,
            "stream": true,
        });

        let client = reqwest::Client::builder()
            .timeout(Duration::from_secs(60))
            .build()
            .map_err(map_request_error)?;

        let resp = client
            .post(&endpoint)
            .bearer_auth(api_key)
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
                if data == "[DONE]" {
                    return Ok(full);
                }
                let parsed: serde_json::Value = match serde_json::from_str(data) {
                    Ok(v) => v,
                    Err(_) => continue, // tolerate keep-alive/comment lines
                };
                if let Some(delta) = parsed["choices"][0]["delta"]["content"].as_str().map(|s| s.to_string()) {
                    full.push_str(&delta);
                    on_delta(delta);
                }
                if let Some(err_msg) = parsed["error"]["message"].as_str() {
                    return Err(AiError::MalformedResponse {
                        detail: err_msg.to_string(),
                    });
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

        let tool_defs: Vec<_> = tools
            .iter()
            .map(|t| {
                json!({
                    "type": "function",
                    "function": {
                        "name": t.name,
                        "description": t.description,
                        "parameters": t.parameters,
                    }
                })
            })
            .collect();

        let body = json!({
            "model": config.model,
            "messages": messages,
            "temperature": config.temperature,
            "max_tokens": config.max_tokens,
            "tools": tool_defs,
            "tool_choice": "auto",
            "stream": false,
        });

        let client = reqwest::Client::builder()
            .timeout(Duration::from_secs(45))
            .build()
            .map_err(map_request_error)?;

        let resp = client
            .post(&endpoint)
            .bearer_auth(api_key)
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
        let message = &parsed["choices"][0]["message"];

        if let Some(calls) = message["tool_calls"].as_array() {
            if !calls.is_empty() {
                let mut requests = Vec::new();
                for call in calls {
                    let id = call["id"].as_str().unwrap_or_default().to_string();
                    let name = call["function"]["name"].as_str().unwrap_or_default().to_string();
                    let args_str = call["function"]["arguments"].as_str().unwrap_or("{}");
                    let arguments: serde_json::Value =
                        serde_json::from_str(args_str).unwrap_or(json!({}));
                    requests.push(ToolCallRequest { id, name, arguments });
                }
                return Ok(ToolCallOutcome::ToolCalls(requests));
            }
        }

        let text = message["content"].as_str().unwrap_or_default().to_string();
        Ok(ToolCallOutcome::Text(text))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn test_config(endpoint: String) -> ProviderConfig {
        ProviderConfig {
            id: "test-openai".to_string(),
            kind: "openai-compatible".to_string(),
            label: "Test".to_string(),
            endpoint: Some(endpoint),
            model: "gpt-4o-mini".to_string(),
            temperature: 0.7,
            max_tokens: 256,
            streaming: true,
            has_credential: true,
            is_active: true,
        }
    }

    #[tokio::test]
    async fn stream_chat_accumulates_deltas_across_sse_chunks() {
        let mut server = mockito::Server::new_async().await;
        let body = "data: {\"choices\":[{\"delta\":{\"content\":\"Hel\"}}]}\n\n\
                    data: {\"choices\":[{\"delta\":{\"content\":\"lo\"}}]}\n\n\
                    data: [DONE]\n\n";
        let mock = server
            .mock("POST", "/")
            .with_status(200)
            .with_header("content-type", "text/event-stream")
            .with_body(body)
            .create_async()
            .await;

        let provider = OpenAiProvider;
        let config = test_config(server.url());
        let messages = vec![ChatMessage { role: "user".to_string(), content: "hi".to_string() }];
        let cancel = Arc::new(AtomicBool::new(false));
        let mut collected = String::new();
        let result = provider
            .stream_chat(&config, "sk-test", &messages, cancel, &mut |d: String| collected.push_str(&d))
            .await
            .unwrap();

        assert_eq!(result, "Hello");
        assert_eq!(collected, "Hello");
        mock.assert_async().await;
    }

    #[tokio::test]
    async fn stream_chat_maps_401_to_invalid_api_key() {
        let mut server = mockito::Server::new_async().await;
        server
            .mock("POST", "/")
            .with_status(401)
            .with_body("{\"error\":{\"message\":\"invalid key\"}}")
            .create_async()
            .await;

        let provider = OpenAiProvider;
        let config = test_config(server.url());
        let messages = vec![ChatMessage { role: "user".to_string(), content: "hi".to_string() }];
        let cancel = Arc::new(AtomicBool::new(false));
        let result = provider
            .stream_chat(&config, "sk-bad", &messages, cancel, &mut |_: String| {})
            .await;

        assert!(matches!(result, Err(AiError::InvalidApiKey)));
    }

    #[tokio::test]
    async fn stream_chat_respects_the_cancel_flag() {
        let mut server = mockito::Server::new_async().await;
        let body = "data: {\"choices\":[{\"delta\":{\"content\":\"a\"}}]}\n\n\
                    data: {\"choices\":[{\"delta\":{\"content\":\"b\"}}]}\n\n";
        server
            .mock("POST", "/")
            .with_status(200)
            .with_header("content-type", "text/event-stream")
            .with_body(body)
            .create_async()
            .await;

        let provider = OpenAiProvider;
        let config = test_config(server.url());
        let messages = vec![ChatMessage { role: "user".to_string(), content: "hi".to_string() }];
        let cancel = Arc::new(AtomicBool::new(true)); // already cancelled before the first read
        let result = provider
            .stream_chat(&config, "sk-test", &messages, cancel, &mut |_: String| {})
            .await;

        assert!(matches!(result, Err(AiError::Cancelled)));
    }

    #[tokio::test]
    async fn complete_with_tools_parses_a_requested_tool_call() {
        let mut server = mockito::Server::new_async().await;
        let body = serde_json::json!({
            "choices": [{
                "message": {
                    "content": null,
                    "tool_calls": [{
                        "id": "call_1",
                        "function": { "name": "list_tasks", "arguments": "{\"include_completed\":false}" }
                    }]
                }
            }]
        });
        server
            .mock("POST", "/")
            .with_status(200)
            .with_header("content-type", "application/json")
            .with_body(body.to_string())
            .create_async()
            .await;

        let provider = OpenAiProvider;
        let config = test_config(server.url());
        let messages = vec![ChatMessage { role: "user".to_string(), content: "what's on my list?".to_string() }];
        let outcome = provider
            .complete_with_tools(&config, "sk-test", &messages, &super::super::tools::tool_schemas())
            .await
            .unwrap();

        match outcome {
            ToolCallOutcome::ToolCalls(calls) => {
                assert_eq!(calls.len(), 1);
                assert_eq!(calls[0].name, "list_tasks");
                assert_eq!(calls[0].arguments["include_completed"], false);
            }
            ToolCallOutcome::Text(_) => panic!("expected a tool call, got plain text"),
        }
    }

    #[tokio::test]
    async fn complete_with_tools_returns_text_when_no_tool_is_requested() {
        let mut server = mockito::Server::new_async().await;
        let body = serde_json::json!({
            "choices": [{ "message": { "content": "Sure, I can help with that." } }]
        });
        server
            .mock("POST", "/")
            .with_status(200)
            .with_header("content-type", "application/json")
            .with_body(body.to_string())
            .create_async()
            .await;

        let provider = OpenAiProvider;
        let config = test_config(server.url());
        let messages = vec![ChatMessage { role: "user".to_string(), content: "hi".to_string() }];
        let outcome = provider
            .complete_with_tools(&config, "sk-test", &messages, &[])
            .await
            .unwrap();

        match outcome {
            ToolCallOutcome::Text(text) => assert_eq!(text, "Sure, I can help with that."),
            ToolCallOutcome::ToolCalls(_) => panic!("expected plain text, got tool calls"),
        }
    }
}

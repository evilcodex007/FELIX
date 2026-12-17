//! FELIX AI's desktop tool system: a fixed, permission-gated set of
//! actions the model may request, each backed by an existing application
//! service — never raw filesystem or OS access. Two kinds of tool:
//!
//! - **App-level** (`open_app`, `change_theme`, `set_companion_visible`):
//!   these affect frontend state (the window store, theme store) that
//!   only exists in the main window's React app, so Rust can't perform
//!   them directly. Execution is delegated: emit `felix://ai-tool-action`
//!   to the frontend, which performs it through the *same* store actions
//!   a user's own click would call, then reports back via
//!   `report_tool_action_result`.
//! - **Data-level** (`create_task`, `list_tasks`): these only touch
//!   SQLite tables that already exist (`tasks`, from
//!   `0002_future_modules.sql`) and are executed directly in Rust.
//!
//! Every tool call is recorded in `ai_tool_executions`. Any tool with
//! `requires_confirmation` (the default for everything with a side
//! effect) blocks on an explicit user yes/no, delivered the same way
//! (`felix://ai-tool-confirm` out, `confirm_tool_execution` back in)
//! before it runs.

use serde::Serialize;
use serde_json::{json, Value};

#[derive(Debug, Clone, Serialize)]
pub struct ToolSchema {
    pub name: &'static str,
    pub description: &'static str,
    pub parameters: Value, // JSON Schema
}

pub enum ToolCallOutcome {
    Text(String),
    ToolCalls(Vec<ToolCallRequest>),
}

#[derive(Debug, Clone, Serialize)]
pub struct ToolCallRequest {
    pub id: String,
    pub name: String,
    pub arguments: Value,
}

pub const ALL_TOOL_IDS: &[&str] = &[
    "open_app",
    "change_theme",
    "set_companion_visible",
    "create_task",
    "list_tasks",
];

/// Tools with an observable side effect default to requiring explicit
/// user confirmation before they run; read-only tools (`list_tasks`) do
/// not.
pub fn requires_confirmation_by_default(tool_id: &str) -> bool {
    tool_id != "list_tasks"
}

pub fn tool_schemas() -> Vec<ToolSchema> {
    vec![
        ToolSchema {
            name: "open_app",
            description: "Open one of FELIX's own apps as a floating window on the desktop.",
            parameters: json!({
                "type": "object",
                "properties": {
                    "app_id": {
                        "type": "string",
                        "enum": ["home", "felix-ai", "books", "music", "planner", "wellness",
                                 "arcade", "study", "creative", "instruments", "stray-kids", "settings"]
                    }
                },
                "required": ["app_id"]
            }),
        },
        ToolSchema {
            name: "change_theme",
            description: "Switch FELIX's active desktop theme.",
            parameters: json!({
                "type": "object",
                "properties": {
                    "theme_id": {
                        "type": "string",
                        "enum": ["christmas", "halloween", "diwali", "rainy-days", "spring",
                                 "summer", "autumn", "winter", "minimal-dark"]
                    }
                },
                "required": ["theme_id"]
            }),
        },
        ToolSchema {
            name: "set_companion_visible",
            description: "Show or hide Felix's animated companion window on the desktop.",
            parameters: json!({
                "type": "object",
                "properties": { "visible": { "type": "boolean" } },
                "required": ["visible"]
            }),
        },
        ToolSchema {
            name: "create_task",
            description: "Create a to-do item in FELIX's task list.",
            parameters: json!({
                "type": "object",
                "properties": {
                    "title": { "type": "string" },
                    "due_date": { "type": "string", "description": "ISO 8601 date, if the user gave one" },
                    "priority": { "type": "string", "enum": ["low", "normal", "high"] }
                },
                "required": ["title"]
            }),
        },
        ToolSchema {
            name: "list_tasks",
            description: "List the user's current (incomplete) tasks.",
            parameters: json!({
                "type": "object",
                "properties": {
                    "include_completed": { "type": "boolean" }
                }
            }),
        },
    ]
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn every_tool_id_has_exactly_one_schema() {
        let schemas = tool_schemas();
        for id in ALL_TOOL_IDS {
            assert_eq!(
                schemas.iter().filter(|s| s.name == *id).count(),
                1,
                "tool '{id}' should have exactly one schema"
            );
        }
        assert_eq!(schemas.len(), ALL_TOOL_IDS.len());
    }

    #[test]
    fn list_tasks_is_the_only_tool_that_skips_confirmation_by_default() {
        for id in ALL_TOOL_IDS {
            let expected = *id != "list_tasks";
            assert_eq!(requires_confirmation_by_default(id), expected);
        }
    }

    #[test]
    fn every_schema_parameter_is_a_json_object() {
        for schema in tool_schemas() {
            assert_eq!(schema.parameters["type"], "object");
        }
    }
}

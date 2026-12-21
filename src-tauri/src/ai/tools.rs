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
    "create_event",
    "get_today_schedule",
    "get_week_summary",
    "log_habit",
    "log_water",
    "log_exercise",
    "complete_skincare_routine",
    "create_reminder",
    "list_library_books",
    "get_reading_progress",
    "recommend_next_book",
    "set_book_reading_status",
];

/// Tools with an observable side effect default to requiring explicit
/// user confirmation before they run; read-only tools do not.
pub fn requires_confirmation_by_default(tool_id: &str) -> bool {
    !matches!(
        tool_id,
        "list_tasks"
            | "get_today_schedule"
            | "get_week_summary"
            | "list_library_books"
            | "get_reading_progress"
            | "recommend_next_book"
    )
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
                        "enum": ["cozy-study", "christmas", "halloween", "diwali", "rainy-days", "spring",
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
        ToolSchema {
            name: "create_event",
            description: "Create a calendar event in LIFEOS.",
            parameters: json!({
                "type": "object",
                "properties": {
                    "title": { "type": "string" },
                    "start_at": { "type": "string", "description": "Local date-time, e.g. 2026-01-05T09:00:00" },
                    "end_at": { "type": "string" },
                    "all_day": { "type": "boolean" }
                },
                "required": ["title", "start_at"]
            }),
        },
        ToolSchema {
            name: "get_today_schedule",
            description: "Get everything scheduled for today in LIFEOS: tasks due today and today's calendar events. Always based on real stored data, never fabricated.",
            parameters: json!({ "type": "object", "properties": {} }),
        },
        ToolSchema {
            name: "get_week_summary",
            description: "Get a real, database-backed productivity summary for the last 7 days (tasks completed, habit completion rate, water/exercise/study totals, journal entries).",
            parameters: json!({ "type": "object", "properties": {} }),
        },
        ToolSchema {
            name: "log_habit",
            description: "Mark one of the user's existing habits as done for a given day (defaults to today).",
            parameters: json!({
                "type": "object",
                "properties": {
                    "habit_name": { "type": "string" },
                    "date": { "type": "string", "description": "YYYY-MM-DD, defaults to today" }
                },
                "required": ["habit_name"]
            }),
        },
        ToolSchema {
            name: "log_water",
            description: "Log a water intake entry.",
            parameters: json!({
                "type": "object",
                "properties": { "amount_ml": { "type": "number" } },
                "required": ["amount_ml"]
            }),
        },
        ToolSchema {
            name: "log_exercise",
            description: "Log a completed workout/exercise entry.",
            parameters: json!({
                "type": "object",
                "properties": {
                    "category": { "type": "string" },
                    "duration_minutes": { "type": "number" },
                    "notes": { "type": "string" }
                },
                "required": ["category"]
            }),
        },
        ToolSchema {
            name: "complete_skincare_routine",
            description: "Mark one of the user's existing skincare routines (e.g. 'morning' or 'evening') as complete for a given day (defaults to today).",
            parameters: json!({
                "type": "object",
                "properties": {
                    "routine_name": { "type": "string" },
                    "date": { "type": "string", "description": "YYYY-MM-DD, defaults to today" }
                },
                "required": ["routine_name"]
            }),
        },
        ToolSchema {
            name: "create_reminder",
            description: "Create a one-time reminder that will fire as a real desktop notification at the given local date-time.",
            parameters: json!({
                "type": "object",
                "properties": {
                    "label": { "type": "string" },
                    "fire_at": { "type": "string", "description": "Local date-time, e.g. 2026-01-05T18:00:00" }
                },
                "required": ["label", "fire_at"]
            }),
        },
        ToolSchema {
            name: "list_library_books",
            description: "List books in the user's Books library, real data only. Can filter by reading status.",
            parameters: json!({
                "type": "object",
                "properties": {
                    "status": {
                        "type": "string",
                        "enum": ["want_to_read", "reading", "completed", "on_hold", "dnf"],
                        "description": "Only return books with this status; omit to return all."
                    }
                }
            }),
        },
        ToolSchema {
            name: "get_reading_progress",
            description: "Get the stored reading progress (current page, total pages, percent complete) for one of the user's books by title.",
            parameters: json!({
                "type": "object",
                "properties": { "title": { "type": "string" } },
                "required": ["title"]
            }),
        },
        ToolSchema {
            name: "recommend_next_book",
            description: "Suggest what to read next, picked only from the user's own Want to Read shelf — never an invented or external title.",
            parameters: json!({ "type": "object", "properties": {} }),
        },
        ToolSchema {
            name: "set_book_reading_status",
            description: "Change one of the user's existing books' reading status (e.g. start reading it, or mark it completed).",
            parameters: json!({
                "type": "object",
                "properties": {
                    "title": { "type": "string" },
                    "status": {
                        "type": "string",
                        "enum": ["want_to_read", "reading", "completed", "on_hold", "dnf"]
                    }
                },
                "required": ["title", "status"]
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
    fn only_read_only_tools_skip_confirmation_by_default() {
        let read_only = [
            "list_tasks",
            "get_today_schedule",
            "get_week_summary",
            "list_library_books",
            "get_reading_progress",
            "recommend_next_book",
        ];
        for id in ALL_TOOL_IDS {
            let expected = !read_only.contains(id);
            assert_eq!(requires_confirmation_by_default(id), expected, "tool '{id}'");
        }
    }

    #[test]
    fn every_schema_parameter_is_a_json_object() {
        for schema in tool_schemas() {
            assert_eq!(schema.parameters["type"], "object");
        }
    }
}

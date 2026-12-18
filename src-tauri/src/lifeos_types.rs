//! Shared serde types for the Phase 4 LIFEOS ecosystem. Kept in one file,
//! mirroring the precedent set by `types.rs` for Phase 1-3 records, so the
//! frontend's `src/services/lifeos.ts` has one place to check field names
//! against.

use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct SubtaskRecord {
    pub id: String,
    pub task_id: String,
    pub title: String,
    pub completed: bool,
    pub sort_order: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct TaskRecord {
    pub id: String,
    pub title: String,
    pub description: Option<String>,
    pub due_date: Option<String>,
    pub due_time: Option<String>,
    pub priority: String,
    pub category: Option<String>,
    pub completed: bool,
    pub completed_at: Option<String>,
    pub notes: Option<String>,
    pub recurring_rule: Option<String>,
    pub reminder_minutes_before: Option<i64>,
    pub sort_order: i64,
    pub created_at: String,
    pub updated_at: String,
    #[serde(default)]
    pub subtasks: Vec<SubtaskRecord>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CalendarEventRecord {
    pub id: String,
    pub title: String,
    pub description: Option<String>,
    pub start_at: String,
    pub end_at: Option<String>,
    pub all_day: bool,
    pub category: Option<String>,
    pub color: Option<String>,
    pub location: Option<String>,
    pub timezone: String,
    pub recurring_rule: Option<String>,
    pub reminder_minutes_before: Option<i64>,
    pub created_at: String,
}

/// One concrete occurrence of a (possibly recurring) calendar event,
/// expanded for a queried date range. `event_id` lets the UI open the
/// underlying event for editing; `occurrence_start`/`occurrence_end` are
/// this specific instance's times.
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct CalendarOccurrence {
    #[serde(flatten)]
    pub event: CalendarEventRecord,
    pub occurrence_start: String,
    pub occurrence_end: Option<String>,
    pub is_recurring_instance: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HabitRecord {
    pub id: String,
    pub name: String,
    pub category: Option<String>,
    pub target_per_day: i64,
    pub schedule_type: String,
    pub schedule_days: Option<String>,
    pub times_per_week: Option<i64>,
    pub color: Option<String>,
    pub icon: Option<String>,
    pub notes: Option<String>,
    pub archived: bool,
    pub paused: bool,
    pub sort_order: i64,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct HabitLogRecord {
    pub id: i64,
    pub habit_id: String,
    pub logged_at: String,
    pub value: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WaterLogRecord {
    pub id: i64,
    pub amount_ml: i64,
    pub logged_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct WorkoutLogRecord {
    pub id: i64,
    pub routine_name: String,
    pub category: String,
    pub duration_minutes: Option<i64>,
    pub notes: Option<String>,
    pub logged_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct SkincareStepRecord {
    pub id: String,
    pub routine_id: String,
    pub label: String,
    pub product_name: Option<String>,
    pub sort_order: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct SkincareRoutineRecord {
    pub id: String,
    pub name: String,
    pub time_of_day: String,
    pub archived: bool,
    pub sort_order: i64,
    #[serde(default)]
    pub steps: Vec<SkincareStepRecord>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct RoutineCompletionRecord {
    pub id: String,
    pub routine_id: String,
    pub completed_date: String,
    pub completed_step_ids: String,
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct StudyTopicRecord {
    pub id: String,
    pub subject_id: String,
    pub title: String,
    pub completed: bool,
    pub sort_order: i64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StudySubjectRecord {
    pub id: String,
    pub name: String,
    pub color: Option<String>,
    pub exam_date: Option<String>,
    pub archived: bool,
    pub sort_order: i64,
    #[serde(default)]
    pub topics: Vec<StudyTopicRecord>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct StudySessionRecord {
    pub id: String,
    pub subject_id: Option<String>,
    pub topic_id: Option<String>,
    pub session_type: String,
    pub started_at: String,
    pub duration_minutes: i64,
    pub notes: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct AssignmentRecord {
    pub id: String,
    pub subject_id: Option<String>,
    pub title: String,
    pub description: Option<String>,
    pub due_date: Option<String>,
    pub status: String,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ReminderRecord {
    pub id: String,
    pub label: String,
    pub body: Option<String>,
    pub schedule_rule: String,
    pub kind: String,
    pub fire_at: Option<String>,
    pub recurrence_rule: Option<String>,
    pub category: String,
    pub linked_type: Option<String>,
    pub linked_id: Option<String>,
    pub enabled: bool,
    pub timezone: String,
    pub last_fired_at: Option<String>,
    pub next_fire_at: Option<String>,
    pub snoozed_until: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct NotificationRecord {
    pub id: String,
    pub reminder_id: Option<String>,
    pub title: String,
    pub body: Option<String>,
    pub category: String,
    pub linked_type: Option<String>,
    pub linked_id: Option<String>,
    pub created_at: String,
    pub read_at: Option<String>,
    pub dismissed_at: Option<String>,
    pub snoozed_until: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct JournalEntryRecord {
    pub id: String,
    pub entry_date: String,
    pub title: Option<String>,
    pub mood: Option<String>,
    pub content: String,
    pub tags: String,
    pub favorite: bool,
    pub created_at: String,
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ProductivityGoalRecord {
    pub id: String,
    pub title: String,
    pub kind: String,
    pub target_value: f64,
    pub current_value: f64,
    pub unit: Option<String>,
    pub due_date: Option<String>,
    pub color: Option<String>,
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct LifeOsSettings {
    pub timezone: String,
    pub water_daily_target_ml: i64,
    pub water_serving_sizes: String,
    pub water_reminder_enabled: bool,
    pub water_reminder_interval_minutes: i64,
    pub exercise_weekly_goal_minutes: i64,
    pub exercise_reminder_enabled: bool,
    pub quiet_hours_start: String,
    pub quiet_hours_end: String,
    pub quiet_hours_enabled: bool,
    pub pomodoro_focus_minutes: i64,
    pub pomodoro_short_break_minutes: i64,
    pub pomodoro_long_break_minutes: i64,
    pub pomodoro_sessions_before_long_break: i64,
    pub dashboard_widget_order: String,
    pub dashboard_widget_visibility: String,
    pub journal_ai_context_enabled: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize, Default)]
#[serde(rename_all = "camelCase")]
pub struct ProductivitySummary {
    pub range_start: String,
    pub range_end: String,
    pub tasks_completed: i64,
    pub tasks_created: i64,
    pub habit_completion_rate: f64,
    pub water_avg_ml: f64,
    pub water_target_ml: i64,
    pub exercise_total_minutes: i64,
    pub study_total_minutes: i64,
    pub journal_entries: i64,
    pub skincare_completion_rate: f64,
}

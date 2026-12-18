-- Phase 4: LIFEOS — the complete personal life-management ecosystem.
--
-- Design notes (see docs/LIFEOS.md and docs/CALENDAR_ARCHITECTURE.md for the
-- full rationale):
--   * We extend the tables `0002_future_modules.sql` already shipped
--     (tasks, calendar_events, reminders, habits, habit_logs, water_logs,
--     workout_logs, skincare_routines, journal_entries) with ADD COLUMN
--     statements only. We never redefine a shipped table, because
--     `commands/ai.rs`'s `create_task`/`list_tasks` tool implementations
--     already read/write the `tasks` table with fixed column names.
--   * Recurrence is stored as a JSON rule string on the owning row
--     (`recurring_rule` / `recurrence_rule`), following the precedent set
--     by `tasks.recurring_rule` and `calendar_events.recurring_rule` in
--     0002. There is no separate `recurring_event_rules` table: one event
--     has exactly one recurrence rule, so a join table would add
--     indirection with no benefit.
--   * Habit "schedule" (daily/weekdays/times-per-week/custom days) lives
--     directly on `habits` rather than in a separate `habit_schedules`
--     table, because a habit has exactly one active schedule at a time.
--     Historical `habit_logs` rows are never rewritten when a schedule
--     changes, so past history is never lost or recomputed destructively.
--   * `calendar_events.start_at`/`end_at` store a *naive local* wall-clock
--     timestamp (no UTC offset) plus a `timezone` IANA string. Recurrence
--     math is civil-time arithmetic in that timezone, which is the
--     behaviorally correct choice for "every day at 9am" style recurrence
--     across DST transitions, and needs no IANA tz database in Rust.

PRAGMA foreign_keys = ON;

-- ---------------------------------------------------------------------
-- Tasks: richer fields, kept backward compatible with Phase 3 AI tools.
-- ---------------------------------------------------------------------
ALTER TABLE tasks ADD COLUMN due_time TEXT;
ALTER TABLE tasks ADD COLUMN notes TEXT;
ALTER TABLE tasks ADD COLUMN reminder_minutes_before INTEGER;
ALTER TABLE tasks ADD COLUMN completed_at TEXT;
ALTER TABLE tasks ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_tasks_due_date ON tasks(due_date);
CREATE INDEX IF NOT EXISTS idx_tasks_completed ON tasks(completed);

-- ---------------------------------------------------------------------
-- Calendar events: location, per-event timezone, reminder lead time.
-- ---------------------------------------------------------------------
ALTER TABLE calendar_events ADD COLUMN location TEXT;
ALTER TABLE calendar_events ADD COLUMN timezone TEXT NOT NULL DEFAULT 'system';
ALTER TABLE calendar_events ADD COLUMN reminder_minutes_before INTEGER;
ALTER TABLE calendar_events ADD COLUMN updated_at TEXT;

CREATE INDEX IF NOT EXISTS idx_calendar_events_start_at ON calendar_events(start_at);

-- ---------------------------------------------------------------------
-- Habits: flexible schedules + cosmetic fields. History (habit_logs) is
-- never touched by a schedule change.
-- ---------------------------------------------------------------------
ALTER TABLE habits ADD COLUMN schedule_type TEXT NOT NULL DEFAULT 'daily';
ALTER TABLE habits ADD COLUMN schedule_days TEXT;
ALTER TABLE habits ADD COLUMN times_per_week INTEGER;
ALTER TABLE habits ADD COLUMN color TEXT;
ALTER TABLE habits ADD COLUMN icon TEXT;
ALTER TABLE habits ADD COLUMN notes TEXT;
ALTER TABLE habits ADD COLUMN archived INTEGER NOT NULL DEFAULT 0;
ALTER TABLE habits ADD COLUMN paused INTEGER NOT NULL DEFAULT 0;
ALTER TABLE habits ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0;

CREATE INDEX IF NOT EXISTS idx_habit_logs_habit_date ON habit_logs(habit_id, logged_at);

-- ---------------------------------------------------------------------
-- Water + exercise tracking.
-- ---------------------------------------------------------------------
CREATE INDEX IF NOT EXISTS idx_water_logs_logged_at ON water_logs(logged_at);

ALTER TABLE workout_logs ADD COLUMN category TEXT NOT NULL DEFAULT 'custom';
ALTER TABLE workout_logs ADD COLUMN notes TEXT;
CREATE INDEX IF NOT EXISTS idx_workout_logs_logged_at ON workout_logs(logged_at);

-- ---------------------------------------------------------------------
-- Skincare: normalized steps + per-day completion, replacing reliance on
-- the unused JSON `steps` blob (no existing code reads it, per the
-- comment in 0002_future_modules.sql).
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS skincare_steps (
    id TEXT PRIMARY KEY,
    routine_id TEXT NOT NULL REFERENCES skincare_routines(id) ON DELETE CASCADE,
    label TEXT NOT NULL,
    product_name TEXT,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_skincare_steps_routine ON skincare_steps(routine_id);

CREATE TABLE IF NOT EXISTS routine_completions (
    id TEXT PRIMARY KEY,
    routine_id TEXT NOT NULL REFERENCES skincare_routines(id) ON DELETE CASCADE,
    completed_date TEXT NOT NULL,
    completed_step_ids TEXT NOT NULL DEFAULT '[]',
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    UNIQUE(routine_id, completed_date)
);
CREATE INDEX IF NOT EXISTS idx_routine_completions_date ON routine_completions(completed_date);

ALTER TABLE skincare_routines ADD COLUMN archived INTEGER NOT NULL DEFAULT 0;
ALTER TABLE skincare_routines ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0;

-- ---------------------------------------------------------------------
-- Study planner: subjects (extended), topics, sessions, assignments.
-- ---------------------------------------------------------------------
ALTER TABLE study_subjects ADD COLUMN exam_date TEXT;
ALTER TABLE study_subjects ADD COLUMN archived INTEGER NOT NULL DEFAULT 0;
ALTER TABLE study_subjects ADD COLUMN sort_order INTEGER NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS study_topics (
    id TEXT PRIMARY KEY,
    subject_id TEXT NOT NULL REFERENCES study_subjects(id) ON DELETE CASCADE,
    title TEXT NOT NULL,
    completed INTEGER NOT NULL DEFAULT 0,
    sort_order INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_study_topics_subject ON study_topics(subject_id);

CREATE TABLE IF NOT EXISTS study_sessions (
    id TEXT PRIMARY KEY,
    subject_id TEXT REFERENCES study_subjects(id) ON DELETE SET NULL,
    topic_id TEXT REFERENCES study_topics(id) ON DELETE SET NULL,
    session_type TEXT NOT NULL DEFAULT 'study',
    started_at TEXT NOT NULL,
    duration_minutes INTEGER NOT NULL,
    notes TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_study_sessions_started_at ON study_sessions(started_at);

CREATE TABLE IF NOT EXISTS assignments (
    id TEXT PRIMARY KEY,
    subject_id TEXT REFERENCES study_subjects(id) ON DELETE SET NULL,
    title TEXT NOT NULL,
    description TEXT,
    due_date TEXT,
    status TEXT NOT NULL DEFAULT 'pending',
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_assignments_due_date ON assignments(due_date);
CREATE INDEX IF NOT EXISTS idx_assignments_status ON assignments(status);

-- ---------------------------------------------------------------------
-- Reminders: a real, restart-surviving reminder engine.
-- ---------------------------------------------------------------------
ALTER TABLE reminders ADD COLUMN kind TEXT NOT NULL DEFAULT 'one_time';
ALTER TABLE reminders ADD COLUMN fire_at TEXT;
ALTER TABLE reminders ADD COLUMN recurrence_rule TEXT;
ALTER TABLE reminders ADD COLUMN category TEXT NOT NULL DEFAULT 'general';
ALTER TABLE reminders ADD COLUMN linked_type TEXT;
ALTER TABLE reminders ADD COLUMN linked_id TEXT;
ALTER TABLE reminders ADD COLUMN next_fire_at TEXT;
ALTER TABLE reminders ADD COLUMN timezone TEXT NOT NULL DEFAULT 'system';
ALTER TABLE reminders ADD COLUMN body TEXT;
ALTER TABLE reminders ADD COLUMN updated_at TEXT;

CREATE INDEX IF NOT EXISTS idx_reminders_next_fire_at ON reminders(next_fire_at);
CREATE INDEX IF NOT EXISTS idx_reminders_enabled ON reminders(enabled);

-- A durable log of every notification actually surfaced to the user,
-- keyed so the scheduler can detect "already notified" and avoid
-- duplicates across restarts. `dedupe_key` is unique per logical
-- occurrence (e.g. "reminder:<id>:<occurrence-date>" or
-- "task-due:<task-id>").
CREATE TABLE IF NOT EXISTS notification_history (
    id TEXT PRIMARY KEY,
    reminder_id TEXT REFERENCES reminders(id) ON DELETE SET NULL,
    dedupe_key TEXT NOT NULL UNIQUE,
    title TEXT NOT NULL,
    body TEXT,
    category TEXT NOT NULL DEFAULT 'general',
    linked_type TEXT,
    linked_id TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    read_at TEXT,
    dismissed_at TEXT,
    snoozed_until TEXT
);
CREATE INDEX IF NOT EXISTS idx_notification_history_created_at ON notification_history(created_at);
CREATE INDEX IF NOT EXISTS idx_notification_history_read ON notification_history(read_at);

-- ---------------------------------------------------------------------
-- Journal: tags + favorites + optional title.
-- ---------------------------------------------------------------------
ALTER TABLE journal_entries ADD COLUMN title TEXT;
ALTER TABLE journal_entries ADD COLUMN tags TEXT NOT NULL DEFAULT '[]';
ALTER TABLE journal_entries ADD COLUMN favorite INTEGER NOT NULL DEFAULT 0;
-- journal_entries.updated_at already exists from 0002_future_modules.sql.

CREATE INDEX IF NOT EXISTS idx_journal_entries_date ON journal_entries(entry_date);

-- ---------------------------------------------------------------------
-- Productivity goals (yearly / monthly / weekly), used by the Yearly
-- Planner and the Analytics section.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS productivity_goals (
    id TEXT PRIMARY KEY,
    title TEXT NOT NULL,
    kind TEXT NOT NULL DEFAULT 'yearly',
    target_value REAL NOT NULL DEFAULT 1,
    current_value REAL NOT NULL DEFAULT 0,
    unit TEXT,
    due_date TEXT,
    color TEXT,
    created_at TEXT NOT NULL DEFAULT (datetime('now')),
    updated_at TEXT
);
CREATE INDEX IF NOT EXISTS idx_productivity_goals_kind ON productivity_goals(kind);

-- ---------------------------------------------------------------------
-- Single-row settings table for LIFEOS-wide preferences.
-- ---------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS lifeos_settings (
    id INTEGER PRIMARY KEY CHECK (id = 1),
    timezone TEXT NOT NULL DEFAULT 'system',
    water_daily_target_ml INTEGER NOT NULL DEFAULT 2000,
    water_serving_sizes TEXT NOT NULL DEFAULT '[100,200,250,350,500]',
    water_reminder_enabled INTEGER NOT NULL DEFAULT 0,
    water_reminder_interval_minutes INTEGER NOT NULL DEFAULT 120,
    exercise_weekly_goal_minutes INTEGER NOT NULL DEFAULT 150,
    exercise_reminder_enabled INTEGER NOT NULL DEFAULT 0,
    quiet_hours_start TEXT NOT NULL DEFAULT '22:00',
    quiet_hours_end TEXT NOT NULL DEFAULT '07:00',
    quiet_hours_enabled INTEGER NOT NULL DEFAULT 1,
    pomodoro_focus_minutes INTEGER NOT NULL DEFAULT 25,
    pomodoro_short_break_minutes INTEGER NOT NULL DEFAULT 5,
    pomodoro_long_break_minutes INTEGER NOT NULL DEFAULT 15,
    pomodoro_sessions_before_long_break INTEGER NOT NULL DEFAULT 4,
    dashboard_widget_order TEXT NOT NULL DEFAULT '[]',
    dashboard_widget_visibility TEXT NOT NULL DEFAULT '{}',
    journal_ai_context_enabled INTEGER NOT NULL DEFAULT 0,
    updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
INSERT OR IGNORE INTO lifeos_settings (id) VALUES (1);

import { invoke } from "@tauri-apps/api/core";

/**
 * Thin, typed wrapper around every Phase 4 (LIFEOS) Tauri command —
 * following the exact pattern `db.ts` established: one function per
 * backend command, field names matching the Rust side's camelCase JSON
 * exactly, nothing in the React layer calling `invoke` directly.
 */

// ---------------------------------------------------------------------
// Tasks
// ---------------------------------------------------------------------

export interface SubtaskRecord {
  id: string;
  taskId: string;
  title: string;
  completed: boolean;
  sortOrder: number;
}

export type TaskPriority = "urgent" | "high" | "medium" | "low";

export interface TaskRecord {
  id: string;
  title: string;
  description: string | null;
  dueDate: string | null;
  dueTime: string | null;
  priority: string;
  category: string | null;
  completed: boolean;
  completedAt: string | null;
  notes: string | null;
  recurringRule: string | null;
  reminderMinutesBefore: number | null;
  sortOrder: number;
  createdAt: string;
  updatedAt: string;
  subtasks: SubtaskRecord[];
}

export const TASK_CATEGORIES = [
  "College",
  "Projects",
  "Personal",
  "Creative",
  "Health",
  "Fitness",
  "Reading",
  "Music",
  "Other",
] as const;

export async function listTasks(): Promise<TaskRecord[]> {
  return invoke<TaskRecord[]>("list_tasks");
}
export async function saveTask(task: TaskRecord): Promise<void> {
  return invoke("save_task", { task });
}
export async function deleteTask(id: string): Promise<void> {
  return invoke("delete_task", { id });
}

// ---------------------------------------------------------------------
// Calendar
// ---------------------------------------------------------------------

export interface CalendarEventRecord {
  id: string;
  title: string;
  description: string | null;
  startAt: string;
  endAt: string | null;
  allDay: boolean;
  category: string | null;
  color: string | null;
  location: string | null;
  timezone: string;
  recurringRule: string | null;
  reminderMinutesBefore: number | null;
  createdAt: string;
}

export interface CalendarOccurrence extends CalendarEventRecord {
  occurrenceStart: string;
  occurrenceEnd: string | null;
  isRecurringInstance: boolean;
}

export async function listCalendarEvents(): Promise<CalendarEventRecord[]> {
  return invoke<CalendarEventRecord[]>("list_calendar_events");
}
export async function listCalendarOccurrences(
  rangeStart: string,
  rangeEnd: string,
): Promise<CalendarOccurrence[]> {
  return invoke<CalendarOccurrence[]>("list_calendar_occurrences", { rangeStart, rangeEnd });
}
export async function saveCalendarEvent(event: CalendarEventRecord): Promise<void> {
  return invoke("save_calendar_event", { event });
}
export async function deleteCalendarEvent(id: string): Promise<void> {
  return invoke("delete_calendar_event", { id });
}

// ---------------------------------------------------------------------
// Habits
// ---------------------------------------------------------------------

export type HabitScheduleType = "daily" | "weekdays" | "times_per_week" | "custom_days";

export interface HabitRecord {
  id: string;
  name: string;
  category: string | null;
  targetPerDay: number;
  scheduleType: string;
  scheduleDays: string | null; // JSON array of 0-6 (Sun-Sat)
  timesPerWeek: number | null;
  color: string | null;
  icon: string | null;
  notes: string | null;
  archived: boolean;
  paused: boolean;
  sortOrder: number;
  createdAt: string;
}

export interface HabitLogRecord {
  id: number;
  habitId: string;
  loggedAt: string;
  value: number;
}

export async function listHabits(): Promise<HabitRecord[]> {
  return invoke<HabitRecord[]>("list_habits");
}
export async function saveHabit(habit: HabitRecord): Promise<void> {
  return invoke("save_habit", { habit });
}
export async function deleteHabit(id: string): Promise<void> {
  return invoke("delete_habit", { id });
}
export async function listHabitLogs(since?: string): Promise<HabitLogRecord[]> {
  return invoke<HabitLogRecord[]>("list_habit_logs", { since: since ?? null });
}
export async function toggleHabitLog(habitId: string, date: string): Promise<boolean> {
  return invoke<boolean>("toggle_habit_log", { habitId, date });
}

// ---------------------------------------------------------------------
// Wellness: water + exercise
// ---------------------------------------------------------------------

export interface WaterLogRecord {
  id: number;
  amountMl: number;
  loggedAt: string;
}

export interface WorkoutLogRecord {
  id: number;
  routineName: string;
  category: string;
  durationMinutes: number | null;
  notes: string | null;
  loggedAt: string;
}

export const EXERCISE_CATEGORIES = [
  "Gym",
  "Walking",
  "Running",
  "Yoga",
  "Stretching",
  "Home workout",
  "Custom",
] as const;

export async function listWaterLogs(since?: string): Promise<WaterLogRecord[]> {
  return invoke<WaterLogRecord[]>("list_water_logs", { since: since ?? null });
}
export async function addWaterLog(amountMl: number): Promise<WaterLogRecord> {
  return invoke<WaterLogRecord>("add_water_log", { amountMl });
}
export async function deleteWaterLog(id: number): Promise<void> {
  return invoke("delete_water_log", { id });
}
export async function listWorkoutLogs(since?: string): Promise<WorkoutLogRecord[]> {
  return invoke<WorkoutLogRecord[]>("list_workout_logs", { since: since ?? null });
}
export async function addWorkoutLog(
  routineName: string,
  category: string,
  durationMinutes: number | null,
  notes: string | null,
): Promise<WorkoutLogRecord> {
  return invoke<WorkoutLogRecord>("add_workout_log", { routineName, category, durationMinutes, notes });
}
export async function deleteWorkoutLog(id: number): Promise<void> {
  return invoke("delete_workout_log", { id });
}

// ---------------------------------------------------------------------
// Skincare
// ---------------------------------------------------------------------

export interface SkincareStepRecord {
  id: string;
  routineId: string;
  label: string;
  productName: string | null;
  sortOrder: number;
}

export interface SkincareRoutineRecord {
  id: string;
  name: string;
  timeOfDay: string; // 'morning' | 'evening' | custom
  archived: boolean;
  sortOrder: number;
  steps: SkincareStepRecord[];
}

export interface RoutineCompletionRecord {
  id: string;
  routineId: string;
  completedDate: string;
  completedStepIds: string; // JSON array
  notes: string | null;
}

export async function listSkincareRoutines(): Promise<SkincareRoutineRecord[]> {
  return invoke<SkincareRoutineRecord[]>("list_skincare_routines");
}
export async function saveSkincareRoutine(routine: SkincareRoutineRecord): Promise<void> {
  return invoke("save_skincare_routine", { routine });
}
export async function deleteSkincareRoutine(id: string): Promise<void> {
  return invoke("delete_skincare_routine", { id });
}
export async function listRoutineCompletions(
  routineId: string,
  since?: string,
): Promise<RoutineCompletionRecord[]> {
  return invoke<RoutineCompletionRecord[]>("list_routine_completions", { routineId, since: since ?? null });
}
export async function saveRoutineCompletion(
  routineId: string,
  completedDate: string,
  completedStepIds: string[],
  notes?: string,
): Promise<void> {
  return invoke("save_routine_completion", {
    routineId,
    completedDate,
    completedStepIds: JSON.stringify(completedStepIds),
    notes: notes ?? null,
  });
}

// ---------------------------------------------------------------------
// Study planner
// ---------------------------------------------------------------------

export interface StudyTopicRecord {
  id: string;
  subjectId: string;
  title: string;
  completed: boolean;
  sortOrder: number;
}

export interface StudySubjectRecord {
  id: string;
  name: string;
  color: string | null;
  examDate: string | null;
  archived: boolean;
  sortOrder: number;
  topics: StudyTopicRecord[];
}

export interface AssignmentRecord {
  id: string;
  subjectId: string | null;
  title: string;
  description: string | null;
  dueDate: string | null;
  status: string; // 'pending' | 'submitted' | 'graded'
  createdAt: string;
}

export interface StudySessionRecord {
  id: string;
  subjectId: string | null;
  topicId: string | null;
  sessionType: string; // 'study' | 'pomodoro'
  startedAt: string;
  durationMinutes: number;
  notes: string | null;
}

export async function listStudySubjects(): Promise<StudySubjectRecord[]> {
  return invoke<StudySubjectRecord[]>("list_study_subjects");
}
export async function saveStudySubject(subject: StudySubjectRecord): Promise<void> {
  return invoke("save_study_subject", { subject });
}
export async function deleteStudySubject(id: string): Promise<void> {
  return invoke("delete_study_subject", { id });
}
export async function listAssignments(): Promise<AssignmentRecord[]> {
  return invoke<AssignmentRecord[]>("list_assignments");
}
export async function saveAssignment(assignment: AssignmentRecord): Promise<void> {
  return invoke("save_assignment", { assignment });
}
export async function deleteAssignment(id: string): Promise<void> {
  return invoke("delete_assignment", { id });
}
export async function listStudySessions(since?: string): Promise<StudySessionRecord[]> {
  return invoke<StudySessionRecord[]>("list_study_sessions", { since: since ?? null });
}
export async function addStudySession(
  subjectId: string | null,
  topicId: string | null,
  sessionType: string,
  durationMinutes: number,
  notes: string | null,
): Promise<StudySessionRecord> {
  return invoke<StudySessionRecord>("add_study_session", {
    subjectId,
    topicId,
    sessionType,
    durationMinutes,
    notes,
  });
}

// ---------------------------------------------------------------------
// Reminders + notifications
// ---------------------------------------------------------------------

export type ReminderKind = "one_time" | "recurring";

export interface ReminderRecord {
  id: string;
  label: string;
  body: string | null;
  scheduleRule: string;
  kind: string;
  fireAt: string | null;
  recurrenceRule: string | null;
  category: string;
  linkedType: string | null;
  linkedId: string | null;
  enabled: boolean;
  timezone: string;
  lastFiredAt: string | null;
  nextFireAt: string | null;
  snoozedUntil: string | null;
  createdAt: string;
}

export interface NotificationRecord {
  id: string;
  reminderId: string | null;
  title: string;
  body: string | null;
  category: string;
  linkedType: string | null;
  linkedId: string | null;
  createdAt: string;
  readAt: string | null;
  dismissedAt: string | null;
  snoozedUntil: string | null;
}

export async function listReminders(): Promise<ReminderRecord[]> {
  return invoke<ReminderRecord[]>("list_reminders");
}
export async function saveReminder(reminder: ReminderRecord): Promise<void> {
  return invoke("save_reminder", { reminder });
}
export async function deleteReminder(id: string): Promise<void> {
  return invoke("delete_reminder", { id });
}
export async function snoozeReminder(id: string, until: string): Promise<void> {
  return invoke("snooze_reminder", { id, until });
}
export async function listNotifications(unreadOnly = false): Promise<NotificationRecord[]> {
  return invoke<NotificationRecord[]>("list_notifications", { unreadOnly });
}
export async function markNotificationRead(id: string): Promise<void> {
  return invoke("mark_notification_read", { id });
}
export async function dismissNotification(id: string): Promise<void> {
  return invoke("dismiss_notification", { id });
}
export async function markAllNotificationsRead(): Promise<void> {
  return invoke("mark_all_notifications_read");
}

// ---------------------------------------------------------------------
// Journal
// ---------------------------------------------------------------------

export interface JournalEntryRecord {
  id: string;
  entryDate: string;
  title: string | null;
  mood: string | null;
  content: string;
  tags: string; // JSON array
  favorite: boolean;
  createdAt: string;
  updatedAt: string;
}

export async function listJournalEntries(): Promise<JournalEntryRecord[]> {
  return invoke<JournalEntryRecord[]>("list_journal_entries");
}
export async function saveJournalEntry(entry: JournalEntryRecord): Promise<void> {
  return invoke("save_journal_entry", { entry });
}
export async function deleteJournalEntry(id: string): Promise<void> {
  return invoke("delete_journal_entry", { id });
}

// ---------------------------------------------------------------------
// Productivity goals
// ---------------------------------------------------------------------

export type GoalKind = "yearly" | "monthly" | "weekly";

export interface ProductivityGoalRecord {
  id: string;
  title: string;
  kind: string;
  targetValue: number;
  currentValue: number;
  unit: string | null;
  dueDate: string | null;
  color: string | null;
  createdAt: string;
}

export async function listGoals(kind?: GoalKind): Promise<ProductivityGoalRecord[]> {
  return invoke<ProductivityGoalRecord[]>("list_goals", { kind: kind ?? null });
}
export async function saveGoal(goal: ProductivityGoalRecord): Promise<void> {
  return invoke("save_goal", { goal });
}
export async function deleteGoal(id: string): Promise<void> {
  return invoke("delete_goal", { id });
}

// ---------------------------------------------------------------------
// LIFEOS settings
// ---------------------------------------------------------------------

export interface LifeOsSettings {
  timezone: string;
  waterDailyTargetMl: number;
  waterServingSizes: string; // JSON array of numbers
  waterReminderEnabled: boolean;
  waterReminderIntervalMinutes: number;
  exerciseWeeklyGoalMinutes: number;
  exerciseReminderEnabled: boolean;
  quietHoursStart: string;
  quietHoursEnd: string;
  quietHoursEnabled: boolean;
  pomodoroFocusMinutes: number;
  pomodoroShortBreakMinutes: number;
  pomodoroLongBreakMinutes: number;
  pomodoroSessionsBeforeLongBreak: number;
  dashboardWidgetOrder: string; // JSON array of widget ids
  dashboardWidgetVisibility: string; // JSON object
  journalAiContextEnabled: boolean;
}

export async function getLifeOsSettings(): Promise<LifeOsSettings> {
  return invoke<LifeOsSettings>("get_lifeos_settings");
}
export async function saveLifeOsSettings(settings: LifeOsSettings): Promise<void> {
  return invoke("save_lifeos_settings", { settings });
}

// ---------------------------------------------------------------------
// Analytics
// ---------------------------------------------------------------------

export interface ProductivitySummary {
  rangeStart: string;
  rangeEnd: string;
  tasksCompleted: number;
  tasksCreated: number;
  habitCompletionRate: number;
  waterAvgMl: number;
  waterTargetMl: number;
  exerciseTotalMinutes: number;
  studyTotalMinutes: number;
  journalEntries: number;
  skincareCompletionRate: number;
}

export async function getProductivitySummary(
  rangeStart: string,
  rangeEnd: string,
): Promise<ProductivitySummary> {
  return invoke<ProductivitySummary>("get_productivity_summary", { rangeStart, rangeEnd });
}

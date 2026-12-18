import { create } from "zustand";
import * as lifeos from "@/services/lifeos";
import { emitCompanionReaction } from "@/services/companionBridge";
import type {
  AssignmentRecord,
  CalendarEventRecord,
  GoalKind,
  HabitLogRecord,
  HabitRecord,
  JournalEntryRecord,
  LifeOsSettings,
  NotificationRecord,
  ProductivityGoalRecord,
  ReminderRecord,
  RoutineCompletionRecord,
  SkincareRoutineRecord,
  StudySessionRecord,
  StudySubjectRecord,
  TaskRecord,
  WaterLogRecord,
  WorkoutLogRecord,
} from "@/services/lifeos";

const DEFAULT_SETTINGS: LifeOsSettings = {
  timezone: "system",
  waterDailyTargetMl: 2000,
  waterServingSizes: "[100,200,250,350,500]",
  waterReminderEnabled: false,
  waterReminderIntervalMinutes: 120,
  exerciseWeeklyGoalMinutes: 150,
  exerciseReminderEnabled: false,
  quietHoursStart: "22:00",
  quietHoursEnd: "07:00",
  quietHoursEnabled: true,
  pomodoroFocusMinutes: 25,
  pomodoroShortBreakMinutes: 5,
  pomodoroLongBreakMinutes: 15,
  pomodoroSessionsBeforeLongBreak: 4,
  dashboardWidgetOrder: "[]",
  dashboardWidgetVisibility: "{}",
  journalAiContextEnabled: false,
};

interface LifeOsState {
  loaded: boolean;
  tasks: TaskRecord[];
  habits: HabitRecord[];
  habitLogs: HabitLogRecord[];
  waterLogs: WaterLogRecord[];
  workoutLogs: WorkoutLogRecord[];
  skincareRoutines: SkincareRoutineRecord[];
  routineCompletionsByRoutine: Record<string, RoutineCompletionRecord[]>;
  studySubjects: StudySubjectRecord[];
  assignments: AssignmentRecord[];
  studySessions: StudySessionRecord[];
  calendarEvents: CalendarEventRecord[];
  reminders: ReminderRecord[];
  notifications: NotificationRecord[];
  journalEntries: JournalEntryRecord[];
  goals: ProductivityGoalRecord[];
  settings: LifeOsSettings;
  /** The day the Yearly Planner (or any section) last asked the
   * Calendar section to focus on, so clicking a date can hand off
   * across sections without plumbing props through LifeOsModule. */
  selectedDate: string | null;
  setSelectedDate: (date: string | null) => void;

  hydrate: () => Promise<void>;
  refreshNotifications: () => Promise<void>;

  upsertTask: (task: TaskRecord) => Promise<void>;
  removeTask: (id: string) => Promise<void>;

  upsertHabit: (habit: HabitRecord) => Promise<void>;
  removeHabit: (id: string) => Promise<void>;
  toggleHabit: (habitId: string, date: string) => Promise<boolean>;

  logWater: (amountMl: number) => Promise<void>;
  removeWaterLog: (id: number) => Promise<void>;

  logWorkout: (
    routineName: string,
    category: string,
    durationMinutes: number | null,
    notes: string | null,
  ) => Promise<void>;
  removeWorkoutLog: (id: number) => Promise<void>;

  upsertSkincareRoutine: (routine: SkincareRoutineRecord) => Promise<void>;
  removeSkincareRoutine: (id: string) => Promise<void>;
  loadRoutineCompletions: (routineId: string) => Promise<void>;
  completeRoutine: (
    routineId: string,
    date: string,
    stepIds: string[],
    notes?: string,
  ) => Promise<void>;

  upsertStudySubject: (subject: StudySubjectRecord) => Promise<void>;
  removeStudySubject: (id: string) => Promise<void>;
  upsertAssignment: (assignment: AssignmentRecord) => Promise<void>;
  removeAssignment: (id: string) => Promise<void>;
  logStudySession: (
    subjectId: string | null,
    topicId: string | null,
    sessionType: string,
    durationMinutes: number,
    notes: string | null,
  ) => Promise<void>;

  upsertCalendarEvent: (event: CalendarEventRecord) => Promise<void>;
  removeCalendarEvent: (id: string) => Promise<void>;

  upsertReminder: (reminder: ReminderRecord) => Promise<void>;
  removeReminder: (id: string) => Promise<void>;
  snoozeReminderAction: (id: string, until: string) => Promise<void>;

  markNotificationRead: (id: string) => Promise<void>;
  dismissNotificationAction: (id: string) => Promise<void>;
  markAllNotificationsRead: () => Promise<void>;

  upsertJournalEntry: (entry: JournalEntryRecord) => Promise<void>;
  removeJournalEntry: (id: string) => Promise<void>;

  upsertGoal: (goal: ProductivityGoalRecord) => Promise<void>;
  removeGoal: (id: string) => Promise<void>;
  loadGoals: (kind?: GoalKind) => Promise<void>;

  updateSettings: (patch: Partial<LifeOsSettings>) => Promise<void>;
}

function replaceById<T extends { id: string | number }>(list: T[], item: T): T[] {
  const idx = list.findIndex((x) => x.id === item.id);
  if (idx === -1) return [item, ...list];
  const next = list.slice();
  next[idx] = item;
  return next;
}

export const useLifeOsStore = create<LifeOsState>((set, get) => ({
  loaded: false,
  tasks: [],
  habits: [],
  habitLogs: [],
  waterLogs: [],
  workoutLogs: [],
  skincareRoutines: [],
  routineCompletionsByRoutine: {},
  studySubjects: [],
  assignments: [],
  studySessions: [],
  calendarEvents: [],
  reminders: [],
  notifications: [],
  journalEntries: [],
  goals: [],
  settings: DEFAULT_SETTINGS,
  selectedDate: null,
  setSelectedDate: (date) => set({ selectedDate: date }),

  hydrate: async () => {
    try {
      const [
        tasks,
        habits,
        habitLogs,
        waterLogs,
        workoutLogs,
        skincareRoutines,
        studySubjects,
        assignments,
        studySessions,
        calendarEvents,
        reminders,
        notifications,
        journalEntries,
        goals,
        settings,
      ] = await Promise.all([
        lifeos.listTasks(),
        lifeos.listHabits(),
        lifeos.listHabitLogs(),
        lifeos.listWaterLogs(),
        lifeos.listWorkoutLogs(),
        lifeos.listSkincareRoutines(),
        lifeos.listStudySubjects(),
        lifeos.listAssignments(),
        lifeos.listStudySessions(),
        lifeos.listCalendarEvents(),
        lifeos.listReminders(),
        lifeos.listNotifications(),
        lifeos.listJournalEntries(),
        lifeos.listGoals(),
        lifeos.getLifeOsSettings(),
      ]);
      set({
        tasks,
        habits,
        habitLogs,
        waterLogs,
        workoutLogs,
        skincareRoutines,
        studySubjects,
        assignments,
        studySessions,
        calendarEvents,
        reminders,
        notifications,
        journalEntries,
        goals,
        settings,
        loaded: true,
      });
    } catch (err) {
      console.error("Failed to hydrate LIFEOS store", err);
      set({ loaded: true });
    }
  },

  refreshNotifications: async () => {
    try {
      const notifications = await lifeos.listNotifications();
      set({ notifications });
    } catch (err) {
      console.error("Failed to refresh notifications", err);
    }
  },

  upsertTask: async (task) => {
    const previous = get().tasks.find((t) => t.id === task.id);
    const justCompleted = task.completed && !previous?.completed;
    set({ tasks: replaceById(get().tasks, task) });
    await lifeos.saveTask(task);
    if (justCompleted) void emitCompanionReaction("celebrating");
  },
  removeTask: async (id) => {
    set({ tasks: get().tasks.filter((t) => t.id !== id) });
    await lifeos.deleteTask(id);
  },

  upsertHabit: async (habit) => {
    set({ habits: replaceById(get().habits, habit) });
    await lifeos.saveHabit(habit);
  },
  removeHabit: async (id) => {
    set({ habits: get().habits.filter((h) => h.id !== id) });
    await lifeos.deleteHabit(id);
  },
  toggleHabit: async (habitId, date) => {
    const nowLogged = await lifeos.toggleHabitLog(habitId, date);
    const logs = await lifeos.listHabitLogs();
    set({ habitLogs: logs });
    if (nowLogged) void emitCompanionReaction("celebrating");
    return nowLogged;
  },

  logWater: async (amountMl) => {
    const entry = await lifeos.addWaterLog(amountMl);
    set({ waterLogs: [entry, ...get().waterLogs] });
  },
  removeWaterLog: async (id) => {
    set({ waterLogs: get().waterLogs.filter((w) => w.id !== id) });
    await lifeos.deleteWaterLog(id);
  },

  logWorkout: async (routineName, category, durationMinutes, notes) => {
    const entry = await lifeos.addWorkoutLog(routineName, category, durationMinutes, notes);
    set({ workoutLogs: [entry, ...get().workoutLogs] });
  },
  removeWorkoutLog: async (id) => {
    set({ workoutLogs: get().workoutLogs.filter((w) => w.id !== id) });
    await lifeos.deleteWorkoutLog(id);
  },

  upsertSkincareRoutine: async (routine) => {
    set({ skincareRoutines: replaceById(get().skincareRoutines, routine) });
    await lifeos.saveSkincareRoutine(routine);
  },
  removeSkincareRoutine: async (id) => {
    set({ skincareRoutines: get().skincareRoutines.filter((r) => r.id !== id) });
    await lifeos.deleteSkincareRoutine(id);
  },
  loadRoutineCompletions: async (routineId) => {
    const completions = await lifeos.listRoutineCompletions(routineId);
    set({
      routineCompletionsByRoutine: { ...get().routineCompletionsByRoutine, [routineId]: completions },
    });
  },
  completeRoutine: async (routineId, date, stepIds, notes) => {
    await lifeos.saveRoutineCompletion(routineId, date, stepIds, notes);
    await get().loadRoutineCompletions(routineId);
    const routine = get().skincareRoutines.find((r) => r.id === routineId);
    if (routine && stepIds.length >= routine.steps.length && stepIds.length > 0) {
      void emitCompanionReaction("happy");
    }
  },

  upsertStudySubject: async (subject) => {
    set({ studySubjects: replaceById(get().studySubjects, subject) });
    await lifeos.saveStudySubject(subject);
  },
  removeStudySubject: async (id) => {
    set({ studySubjects: get().studySubjects.filter((s) => s.id !== id) });
    await lifeos.deleteStudySubject(id);
  },
  upsertAssignment: async (assignment) => {
    set({ assignments: replaceById(get().assignments, assignment) });
    await lifeos.saveAssignment(assignment);
  },
  removeAssignment: async (id) => {
    set({ assignments: get().assignments.filter((a) => a.id !== id) });
    await lifeos.deleteAssignment(id);
  },
  logStudySession: async (subjectId, topicId, sessionType, durationMinutes, notes) => {
    const session = await lifeos.addStudySession(subjectId, topicId, sessionType, durationMinutes, notes);
    set({ studySessions: [session, ...get().studySessions] });
  },

  upsertCalendarEvent: async (event) => {
    set({ calendarEvents: replaceById(get().calendarEvents, event) });
    await lifeos.saveCalendarEvent(event);
  },
  removeCalendarEvent: async (id) => {
    set({ calendarEvents: get().calendarEvents.filter((e) => e.id !== id) });
    await lifeos.deleteCalendarEvent(id);
  },

  upsertReminder: async (reminder) => {
    set({ reminders: replaceById(get().reminders, reminder) });
    await lifeos.saveReminder(reminder);
  },
  removeReminder: async (id) => {
    set({ reminders: get().reminders.filter((r) => r.id !== id) });
    await lifeos.deleteReminder(id);
  },
  snoozeReminderAction: async (id, until) => {
    await lifeos.snoozeReminder(id, until);
    const reminders = await lifeos.listReminders();
    set({ reminders });
  },

  markNotificationRead: async (id) => {
    set({
      notifications: get().notifications.map((n) =>
        n.id === id ? { ...n, readAt: new Date().toISOString() } : n,
      ),
    });
    await lifeos.markNotificationRead(id);
  },
  dismissNotificationAction: async (id) => {
    set({
      notifications: get().notifications.map((n) =>
        n.id === id ? { ...n, dismissedAt: new Date().toISOString() } : n,
      ),
    });
    await lifeos.dismissNotification(id);
  },
  markAllNotificationsRead: async () => {
    const now = new Date().toISOString();
    set({ notifications: get().notifications.map((n) => ({ ...n, readAt: n.readAt ?? now })) });
    await lifeos.markAllNotificationsRead();
  },

  upsertJournalEntry: async (entry) => {
    set({ journalEntries: replaceById(get().journalEntries, entry) });
    await lifeos.saveJournalEntry(entry);
  },
  removeJournalEntry: async (id) => {
    set({ journalEntries: get().journalEntries.filter((e) => e.id !== id) });
    await lifeos.deleteJournalEntry(id);
  },

  upsertGoal: async (goal) => {
    set({ goals: replaceById(get().goals, goal) });
    await lifeos.saveGoal(goal);
  },
  removeGoal: async (id) => {
    set({ goals: get().goals.filter((g) => g.id !== id) });
    await lifeos.deleteGoal(id);
  },
  loadGoals: async (kind) => {
    const goals = await lifeos.listGoals(kind);
    set({ goals });
  },

  updateSettings: async (patch) => {
    const next = { ...get().settings, ...patch };
    set({ settings: next });
    await lifeos.saveLifeOsSettings(next);
  },
}));

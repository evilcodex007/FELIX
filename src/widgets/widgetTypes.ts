/** Every desktop widget kind registers itself under one of these ids. */
export type WidgetType =
  | "clock"
  | "date"
  | "quote"
  | "today-schedule"
  | "task-progress"
  | "habit-tracker"
  | "water-tracker"
  | "next-reminder"
  | "study-timer"
  | "monthly-calendar"
  | "weekly-goals"
  | "continue-reading"
  | "weather"
  | "music";

export interface WidgetInstance {
  id: string;
  widgetType: WidgetType;
  x: number;
  y: number;
  width: number;
  height: number;
  /** Parsed per-widget config (JSON on the SQLite side, an object here). */
  config: Record<string, unknown>;
}

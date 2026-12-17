/** Every desktop widget kind registers itself under one of these ids. */
export type WidgetType = "clock" | "date" | "quote";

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

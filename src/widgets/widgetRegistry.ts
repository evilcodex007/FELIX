import type { ComponentType } from "react";
import type { WidgetType } from "./widgetTypes";
import { ClockWidget } from "./ClockWidget";
import { DateWidget } from "./DateWidget";
import { QuoteWidget } from "./QuoteWidget";
import { TodayScheduleWidget } from "./TodayScheduleWidget";
import { TaskProgressWidget } from "./TaskProgressWidget";
import { HabitTrackerWidget } from "./HabitTrackerWidget";
import { WaterTrackerWidget } from "./WaterTrackerWidget";
import { NextReminderWidget } from "./NextReminderWidget";
import { StudyTimerWidget } from "./StudyTimerWidget";
import { MonthlyCalendarWidget } from "./MonthlyCalendarWidget";
import { WeeklyGoalsWidget } from "./WeeklyGoalsWidget";
import { ContinueReadingWidget } from "./ContinueReadingWidget";
import { WeatherWidget } from "./WeatherWidget";
import { MusicWidget } from "./MusicWidget";

export interface WidgetDefinition {
  type: WidgetType;
  title: string;
  icon: string;
  component: ComponentType;
  defaultSize: { width: number; height: number };
}

export const WIDGET_REGISTRY: Record<WidgetType, WidgetDefinition> = {
  clock: {
    type: "clock",
    title: "Clock",
    icon: "Clock",
    component: ClockWidget,
    defaultSize: { width: 176, height: 96 },
  },
  date: {
    type: "date",
    title: "Date",
    icon: "Calendar",
    component: DateWidget,
    defaultSize: { width: 176, height: 96 },
  },
  quote: {
    type: "quote",
    title: "Daily Quote",
    icon: "Quote",
    component: QuoteWidget,
    defaultSize: { width: 224, height: 112 },
  },
  "today-schedule": {
    type: "today-schedule",
    title: "Today's Schedule",
    icon: "CalendarClock",
    component: TodayScheduleWidget,
    defaultSize: { width: 224, height: 148 },
  },
  "task-progress": {
    type: "task-progress",
    title: "Task Progress",
    icon: "CheckSquare",
    component: TaskProgressWidget,
    defaultSize: { width: 176, height: 128 },
  },
  "habit-tracker": {
    type: "habit-tracker",
    title: "Habit Tracker",
    icon: "Flame",
    component: HabitTrackerWidget,
    defaultSize: { width: 192, height: 148 },
  },
  "water-tracker": {
    type: "water-tracker",
    title: "Water Tracker",
    icon: "Droplet",
    component: WaterTrackerWidget,
    defaultSize: { width: 176, height: 88 },
  },
  "next-reminder": {
    type: "next-reminder",
    title: "Next Reminder",
    icon: "BellRing",
    component: NextReminderWidget,
    defaultSize: { width: 208, height: 100 },
  },
  "study-timer": {
    type: "study-timer",
    title: "Study Timer",
    icon: "GraduationCap",
    component: StudyTimerWidget,
    defaultSize: { width: 176, height: 108 },
  },
  "monthly-calendar": {
    type: "monthly-calendar",
    title: "Monthly Calendar",
    icon: "CalendarRange",
    component: MonthlyCalendarWidget,
    defaultSize: { width: 224, height: 212 },
  },
  "weekly-goals": {
    type: "weekly-goals",
    title: "Weekly Goals",
    icon: "Target",
    component: WeeklyGoalsWidget,
    defaultSize: { width: 208, height: 148 },
  },
  "continue-reading": {
    type: "continue-reading",
    title: "Continue Reading",
    icon: "BookOpen",
    component: ContinueReadingWidget,
    defaultSize: { width: 208, height: 136 },
  },
  weather: {
    type: "weather",
    title: "Weather",
    icon: "CloudSun",
    component: WeatherWidget,
    defaultSize: { width: 192, height: 112 },
  },
  music: {
    type: "music",
    title: "Music",
    icon: "Music",
    component: MusicWidget,
    defaultSize: { width: 224, height: 170 },
  },
};

export const WIDGET_GALLERY_ORDER: WidgetType[] = [
  "clock",
  "date",
  "weather",
  "quote",
  "today-schedule",
  "task-progress",
  "habit-tracker",
  "water-tracker",
  "next-reminder",
  "study-timer",
  "monthly-calendar",
  "weekly-goals",
  "continue-reading",
  "music",
];

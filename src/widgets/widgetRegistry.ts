import type { ComponentType } from "react";
import type { WidgetType } from "./widgetTypes";
import { ClockWidget } from "./ClockWidget";
import { DateWidget } from "./DateWidget";
import { QuoteWidget } from "./QuoteWidget";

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
};

export const WIDGET_GALLERY_ORDER: WidgetType[] = ["clock", "date", "quote"];

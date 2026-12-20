import { describe, expect, it, beforeEach } from "vitest";
import { useWidgetStore } from "@/widgets/widgetStore";

function resetStore() {
  useWidgetStore.setState({ widgets: [], hydrated: true });
}

describe("widgetStore", () => {
  beforeEach(() => {
    resetStore();
  });

  it("addWidget adds a widget instance with the registry's default size", () => {
    useWidgetStore.getState().addWidget("clock", { x: 10, y: 20 });
    const widgets = useWidgetStore.getState().widgets;
    expect(widgets).toHaveLength(1);
    expect(widgets[0].widgetType).toBe("clock");
    expect(widgets[0].x).toBe(10);
    expect(widgets[0].y).toBe(20);
    expect(widgets[0].width).toBeGreaterThan(0);
    expect(widgets[0].height).toBeGreaterThan(0);
  });

  it("addWidget defaults to a top-left position when none is given", () => {
    useWidgetStore.getState().addWidget("quote");
    const widget = useWidgetStore.getState().widgets[0];
    expect(widget.x).toBe(24);
    expect(widget.y).toBe(24);
  });

  it("updateRect updates only the targeted widget", () => {
    useWidgetStore.getState().addWidget("clock", { x: 0, y: 0 });
    useWidgetStore.getState().addWidget("date", { x: 100, y: 100 });
    const [clock, date] = useWidgetStore.getState().widgets;

    useWidgetStore.getState().updateRect(clock.id, { x: 50, y: 60, width: 176, height: 96 });

    const updated = useWidgetStore.getState().widgets.find((w) => w.id === clock.id)!;
    const untouched = useWidgetStore.getState().widgets.find((w) => w.id === date.id)!;
    expect(updated.x).toBe(50);
    expect(updated.y).toBe(60);
    expect(untouched.x).toBe(100);
    expect(untouched.y).toBe(100);
  });

  it("addWidget cascades a new widget away from one already at the same spot", () => {
    useWidgetStore.getState().addWidget("clock", { x: 24, y: 88 });
    useWidgetStore.getState().addWidget("clock", { x: 24, y: 88 });

    const [first, second] = useWidgetStore.getState().widgets;
    expect(first.x).toBe(24);
    expect(first.y).toBe(88);
    // The second widget must not land exactly on the first.
    expect(second.x === first.x && second.y === first.y).toBe(false);
    // And their rects must not overlap at all.
    const overlaps =
      second.x < first.x + first.width &&
      second.x + second.width > first.x &&
      second.y < first.y + first.height &&
      second.y + second.height > first.y;
    expect(overlaps).toBe(false);
  });

  it("addWidget leaves non-overlapping placements exactly where requested", () => {
    useWidgetStore.getState().addWidget("clock", { x: 24, y: 88 });
    useWidgetStore.getState().addWidget("date", { x: 800, y: 600 });

    const [, second] = useWidgetStore.getState().widgets;
    expect(second.x).toBe(800);
    expect(second.y).toBe(600);
  });

  it("removeWidget removes exactly the targeted widget", () => {
    useWidgetStore.getState().addWidget("clock");
    useWidgetStore.getState().addWidget("quote");
    const [first, second] = useWidgetStore.getState().widgets;

    useWidgetStore.getState().removeWidget(first.id);

    const remaining = useWidgetStore.getState().widgets;
    expect(remaining).toHaveLength(1);
    expect(remaining[0].id).toBe(second.id);
  });
});

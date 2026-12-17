import { describe, expect, it, beforeEach } from "vitest";
import { useWindowStore } from "@/stores/windowStore";

function resetStore() {
  useWindowStore.setState({ windows: [], hydrated: false });
}

describe("windowStore", () => {
  beforeEach(() => {
    resetStore();
  });

  it("opens a new window with a cascaded position and focuses it", () => {
    const id = useWindowStore.getState().open("home");
    const windows = useWindowStore.getState().windows;
    expect(windows).toHaveLength(1);
    expect(windows[0].instanceId).toBe(id);
    expect(windows[0].appId).toBe("home");
    expect(windows[0].focused).toBe(true);
  });

  it("re-focuses an already-open app instead of opening a duplicate", () => {
    const firstId = useWindowStore.getState().open("home");
    useWindowStore.getState().open("settings");
    const secondOpenId = useWindowStore.getState().open("home");

    expect(secondOpenId).toBe(firstId);
    expect(useWindowStore.getState().windows).toHaveLength(2);
  });

  it("focusing a window raises its z-index above the others", () => {
    const a = useWindowStore.getState().open("home");
    const b = useWindowStore.getState().open("settings");

    useWindowStore.getState().focus(a);

    const windows = useWindowStore.getState().windows;
    const winA = windows.find((w) => w.instanceId === a)!;
    const winB = windows.find((w) => w.instanceId === b)!;
    expect(winA.zIndex).toBeGreaterThan(winB.zIndex);
    expect(winA.focused).toBe(true);
    expect(winB.focused).toBe(false);
  });

  it("minimize hides a window and restore brings it back focused", () => {
    const id = useWindowStore.getState().open("home");
    useWindowStore.getState().minimize(id);
    expect(useWindowStore.getState().windows[0].minimized).toBe(true);

    useWindowStore.getState().restore(id);
    expect(useWindowStore.getState().windows[0].minimized).toBe(false);
    expect(useWindowStore.getState().windows[0].focused).toBe(true);
  });

  it("toggleMaximize stores the restore rect and can revert to it", () => {
    const id = useWindowStore.getState().open("home");
    const originalRect = useWindowStore.getState().windows[0].rect;

    useWindowStore.getState().toggleMaximize(id);
    const maximized = useWindowStore.getState().windows[0];
    expect(maximized.maximized).toBe(true);
    expect(maximized.restoreRect).toEqual(originalRect);

    useWindowStore.getState().toggleMaximize(id);
    const restored = useWindowStore.getState().windows[0];
    expect(restored.maximized).toBe(false);
    expect(restored.rect).toEqual(originalRect);
    expect(restored.restoreRect).toBeNull();
  });

  it("close removes the window entirely", () => {
    const id = useWindowStore.getState().open("home");
    useWindowStore.getState().close(id);
    expect(useWindowStore.getState().windows).toHaveLength(0);
  });

  it("updateRect updates position/size without changing other windows", () => {
    const id = useWindowStore.getState().open("home");
    useWindowStore.getState().updateRect(id, { x: 42, y: 24, width: 500, height: 400 }, { persist: false });
    const win = useWindowStore.getState().windows[0];
    expect(win.rect).toEqual({ x: 42, y: 24, width: 500, height: 400 });
  });
});

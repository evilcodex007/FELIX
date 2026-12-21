import { describe, expect, it, vi, beforeEach } from "vitest";

const emitSpy = vi.fn().mockResolvedValue(undefined);
vi.mock("@tauri-apps/api/event", () => ({
  emit: (...args: unknown[]) => emitSpy(...args),
  listen: vi.fn().mockResolvedValue(() => {}),
}));

const { useWindowStore } = await import("@/stores/windowStore");

function resetStore() {
  useWindowStore.setState({ windows: [], hydrated: false });
}

describe("windowStore", () => {
  beforeEach(() => {
    resetStore();
    emitSpy.mockClear();
  });

  it("opening a new window makes Felix react to match what that app actually does", () => {
    useWindowStore.getState().open("books");
    expect(emitSpy).toHaveBeenCalledWith("felix://companion-react", { state: "reading" });
  });

  it("re-focusing an already-open window does not fire another reaction", () => {
    useWindowStore.getState().open("music");
    emitSpy.mockClear();

    useWindowStore.getState().open("music");
    expect(emitSpy).not.toHaveBeenCalled();
  });

  it("closing a window makes Felix wave", () => {
    const id = useWindowStore.getState().open("home");
    emitSpy.mockClear();

    useWindowStore.getState().close(id);
    expect(emitSpy).toHaveBeenCalledWith("felix://companion-react", { state: "waving" });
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

  it("reopening a closed app restores its last rect instead of re-cascading", () => {
    const id = useWindowStore.getState().open("music");
    useWindowStore.getState().updateRect(id, { x: 300, y: 150, width: 400, height: 300 }, { persist: false });
    useWindowStore.getState().close(id);
    expect(useWindowStore.getState().windows).toHaveLength(0);

    const reopenedId = useWindowStore.getState().open("music");
    const reopened = useWindowStore.getState().windows.find((w) => w.instanceId === reopenedId)!;
    expect(reopened.rect.x).toBe(300);
    expect(reopened.rect.y).toBe(150);
  });

  it("cascaded and remembered rects are clamped within the viewport", () => {
    const originalWidth = window.innerWidth;
    const originalHeight = window.innerHeight;
    Object.defineProperty(window, "innerWidth", { configurable: true, value: 400 });
    Object.defineProperty(window, "innerHeight", { configurable: true, value: 300 });

    try {
      const id = useWindowStore.getState().open("planner"); // defaultSize 900x640, far larger than the viewport
      const win = useWindowStore.getState().windows.find((w) => w.instanceId === id)!;
      expect(win.rect.width).toBeLessThanOrEqual(400 - 48);
      expect(win.rect.height).toBeLessThanOrEqual(300 - 48);
      expect(win.rect.x).toBeGreaterThanOrEqual(24);
      expect(win.rect.y).toBeGreaterThanOrEqual(24);
    } finally {
      Object.defineProperty(window, "innerWidth", { configurable: true, value: originalWidth });
      Object.defineProperty(window, "innerHeight", { configurable: true, value: originalHeight });
    }
  });
});

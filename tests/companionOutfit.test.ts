import { describe, expect, it, vi, beforeEach } from "vitest";

const invokeSpy = vi.fn().mockResolvedValue(undefined);
vi.mock("@tauri-apps/api/core", () => ({
  invoke: (...args: unknown[]) => invokeSpy(...args),
}));

const { useCompanionStore } = await import("@/companion/companionStore");
const { useThemeStore } = await import("@/stores/themeStore");
const { useSettingsStore } = await import("@/stores/settingsStore");
const { DEFAULT_SETTINGS } = await import("@/types");

function reset() {
  useSettingsStore.setState({ settings: { ...DEFAULT_SETTINGS }, loaded: false });
  useThemeStore.setState({ themeId: "cozy-study", editingLocked: false });
  useCompanionStore.setState({ outfit: "default", expression: "calm" });
}

describe("companion outfit/expression sync (theme.companionOutfit was dead data before this)", () => {
  beforeEach(() => {
    invokeSpy.mockClear();
    reset();
  });

  it("follows the active theme's outfit when the override is left on auto", async () => {
    await useThemeStore.getState().setTheme("halloween", { persist: false });
    expect(useCompanionStore.getState().outfit).toBe("halloween-cloak");
  });

  it("an explicit outfit override wins over whatever the theme says", async () => {
    await useSettingsStore.getState().update({ companionOutfit: "diwali-kurta" });
    expect(useCompanionStore.getState().outfit).toBe("diwali-kurta");

    await useThemeStore.getState().setTheme("spring", { persist: false });
    expect(useCompanionStore.getState().outfit).toBe("diwali-kurta");
  });

  it("switching the override back to auto re-derives from the current theme", async () => {
    await useThemeStore.getState().setTheme("spring", { persist: false });
    await useSettingsStore.getState().update({ companionOutfit: "halloween-cloak" });
    expect(useCompanionStore.getState().outfit).toBe("halloween-cloak");

    await useSettingsStore.getState().update({ companionOutfit: "auto" });
    expect(useCompanionStore.getState().outfit).toBe("spring-cardigan");
  });

  it("persists an explicit expression choice onto the companion store", async () => {
    await useSettingsStore.getState().update({ companionExpression: "cheerful" });
    expect(useCompanionStore.getState().expression).toBe("cheerful");
  });
});

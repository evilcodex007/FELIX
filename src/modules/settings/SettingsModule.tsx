import { useEffect, useState } from "react";
import { useSettingsStore } from "@/stores/settingsStore";
import { useThemeStore } from "@/stores/themeStore";
import { THEME_ORDER, getTheme } from "@/themes";
import { setLaunchAtStartup } from "@/services/system";
import { getAppVersion, getDbInfo } from "@/services/db";
import type { ThemeId } from "@/types";
import { AiSettingsSection } from "./AiSettingsSection";
import { WeatherSettingsSection } from "./WeatherSettingsSection";
import { ROOM_REGISTRY, ROOM_ORDER } from "@/desktop/room/roomBackgrounds";

export function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mb-7">
      <h3
        className="text-xs font-semibold tracking-wide uppercase mb-3"
        style={{ color: "var(--felix-text-muted)" }}
      >
        {title}
      </h3>
      {children}
    </section>
  );
}

export function Toggle({
  checked,
  onChange,
  label,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: string;
}) {
  return (
    <label className="flex items-center justify-between py-2 cursor-pointer select-none">
      <span className="text-sm" style={{ color: "var(--felix-text-primary)" }}>
        {label}
      </span>
      <button
        role="switch"
        aria-checked={checked}
        onClick={() => onChange(!checked)}
        className="relative w-11 h-6 rounded-full transition-colors"
        style={{ background: checked ? "var(--felix-accent)" : "var(--felix-surface-alt)" }}
      >
        <span
          className="absolute top-0.5 left-0.5 w-5 h-5 rounded-full bg-white transition-transform"
          style={{ transform: checked ? "translateX(20px)" : "translateX(0)" }}
        />
      </button>
    </label>
  );
}

export function SettingsModule() {
  const settings = useSettingsStore((s) => s.settings);
  const update = useSettingsStore((s) => s.update);
  const themeId = useThemeStore((s) => s.themeId);
  const setTheme = useThemeStore((s) => s.setTheme);

  const [version, setVersion] = useState<string>("—");
  const [dbInfo, setDbInfo] = useState<{ path: string; schemaVersion: number } | null>(null);
  const [startupError, setStartupError] = useState<string | null>(null);

  useEffect(() => {
    getAppVersion().then(setVersion).catch(() => setVersion("unavailable"));
    getDbInfo().then(setDbInfo).catch(() => setDbInfo(null));
  }, []);

  const handleThemePick = async (id: ThemeId) => {
    await setTheme(id);
    await update({ activeTheme: id });
  };

  const handleStartupToggle = async (enabled: boolean) => {
    setStartupError(null);
    try {
      await setLaunchAtStartup(enabled);
      await update({ launchAtStartup: enabled });
    } catch (err) {
      console.error("Autostart toggle failed", err);
      setStartupError(
        "Could not change startup registration. This requires running inside the packaged " +
          "Windows build — see docs/WINDOWS_BUILD.md."
      );
    }
  };

  return (
    <div className="h-full overflow-y-auto p-7">
      <Section title="Appearance — Theme">
        <div className="grid grid-cols-3 gap-3">
          {THEME_ORDER.map((id) => {
            const t = getTheme(id);
            const active = id === themeId;
            return (
              <button
                key={id}
                onClick={() => handleThemePick(id)}
                className="felix-focus-ring rounded-xl p-3 text-left transition-all duration-200 hover:scale-[1.02] hover:-translate-y-0.5"
                style={{
                  background: t.palette.surface,
                  border: active ? `1.5px solid ${t.palette.accent}` : "1px solid var(--felix-border)",
                  boxShadow: active
                    ? `0 0 0 1px ${t.palette.accent}, 0 8px 24px -8px ${t.palette.accent}66`
                    : "var(--felix-shadow-soft)",
                }}
              >
                <div
                  className="w-full h-10 rounded-lg mb-2"
                  style={{ background: t.palette.backgroundGradient }}
                />
                <div className="text-xs font-medium" style={{ color: t.palette.textPrimary }}>
                  {t.name}
                </div>
              </button>
            );
          })}
        </div>
      </Section>

      <Section title="Room">
        <div className="grid grid-cols-2 gap-3">
          {ROOM_ORDER.map((id) => {
            const room = ROOM_REGISTRY[id];
            const active = id === settings.activeRoom;
            return (
              <button
                key={id}
                onClick={() => update({ activeRoom: id })}
                className="felix-focus-ring rounded-xl overflow-hidden text-left transition-all duration-200 hover:scale-[1.02]"
                style={{
                  border: active ? "1.5px solid var(--felix-accent)" : "1px solid var(--felix-border)",
                  boxShadow: active ? "0 0 0 1px var(--felix-accent)" : "var(--felix-shadow-soft)",
                }}
              >
                <img src={room.images.day} alt="" className="w-full h-20 object-cover" draggable={false} />
                <div className="px-3 py-2 text-xs font-medium" style={{ color: "var(--felix-text-primary)" }}>
                  {room.name}
                </div>
              </button>
            );
          })}
        </div>
        <Toggle
          checked={settings.roomAmbientEffectsEnabled}
          onChange={(v) => update({ roomAmbientEffectsEnabled: v })}
          label="Ambient effects (lamp/candle glow, floating dust motes)"
        />
      </Section>

      <Section title="Desktop">
        <div className="flex items-center justify-between py-2">
          <span className="text-sm" style={{ color: "var(--felix-text-primary)" }}>
            Dock position
          </span>
          <select
            value={settings.dockPosition}
            onChange={(e) => update({ dockPosition: e.target.value as "bottom" | "left" | "right" })}
            className="felix-focus-ring text-sm rounded-lg px-2 py-1 cursor-pointer"
            style={{
              background: "var(--felix-surface-alt)",
              color: "var(--felix-text-primary)",
              border: "1px solid var(--felix-border)",
              colorScheme: "dark",
            }}
          >
            <option value="bottom">Bottom</option>
            <option value="left">Left</option>
            <option value="right">Right</option>
          </select>
        </div>
        <div className="flex items-center justify-between py-2">
          <span className="text-sm" style={{ color: "var(--felix-text-primary)" }}>
            Dock icon size
          </span>
          <input
            type="range"
            min={44}
            max={84}
            step={4}
            value={settings.dockSize}
            onChange={(e) => update({ dockSize: Number(e.target.value) })}
            className="w-32"
          />
        </div>
        <div className="flex items-center justify-between py-2">
          <span className="text-sm" style={{ color: "var(--felix-text-primary)" }}>
            Animation intensity
          </span>
          <select
            value={settings.animationIntensity}
            onChange={(e) =>
              update({ animationIntensity: e.target.value as "full" | "reduced" | "minimal" })
            }
            className="felix-focus-ring text-sm rounded-lg px-2 py-1 cursor-pointer"
            style={{
              background: "var(--felix-surface-alt)",
              color: "var(--felix-text-primary)",
              border: "1px solid var(--felix-border)",
              colorScheme: "dark",
            }}
          >
            <option value="full">Full</option>
            <option value="reduced">Reduced</option>
            <option value="minimal">Minimal</option>
          </select>
        </div>
      </Section>

      <Section title="Felix Companion">
        <Toggle
          checked={settings.companionEnabled}
          onChange={(v) => update({ companionEnabled: v })}
          label="Show Felix on the desktop"
        />
        <Toggle
          checked={settings.companionIdleBehavior}
          onChange={(v) => update({ companionIdleBehavior: v })}
          label="Idle behavior (sits down, dozes off when inactive)"
        />
      </Section>

      <Section title="Startup">
        <Toggle
          checked={settings.launchAtStartup}
          onChange={handleStartupToggle}
          label="Launch FELIX when Windows starts"
        />
        <Toggle
          checked={settings.closeToTray}
          onChange={(v) => update({ closeToTray: v })}
          label="Close to system tray instead of quitting"
        />
        {startupError && (
          <p className="text-xs mt-2" style={{ color: "var(--felix-danger)" }}>
            {startupError}
          </p>
        )}
      </Section>

      <WeatherSettingsSection />

      <AiSettingsSection />

      <Section title="About">
        <div className="text-xs space-y-1" style={{ color: "var(--felix-text-muted)" }}>
          <div>FELIX version {version}</div>
          {dbInfo && (
            <>
              <div>Database schema v{dbInfo.schemaVersion}</div>
              <div className="truncate">{dbInfo.path}</div>
            </>
          )}
        </div>
      </Section>
    </div>
  );
}

import { useEffect, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { Desktop } from "@/desktop/Desktop";
import { useSettingsStore } from "@/stores/settingsStore";
import { useWindowStore } from "@/stores/windowStore";
import { useWidgetStore } from "@/widgets/widgetStore";
import { useLifeOsStore } from "@/stores/lifeosStore";
import type { AppId } from "@/types";

export default function App() {
  const hydrateSettings = useSettingsStore((s) => s.hydrate);
  const hydrateWindows = useWindowStore((s) => s.hydrate);
  const hydrateWidgets = useWidgetStore((s) => s.hydrate);
  const hydrateLifeOs = useLifeOsStore((s) => s.hydrate);
  const openApp = useWindowStore((s) => s.open);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      await Promise.all([hydrateSettings(), hydrateWindows(), hydrateWidgets(), hydrateLifeOs()]);
      setReady(true);
    })();
  }, [hydrateSettings, hydrateWindows, hydrateWidgets, hydrateLifeOs]);

  // The reminder scheduler (Rust, restart-surviving) emits this whenever
  // it records a fresh notification; refresh the in-memory list rather
  // than polling constantly.
  const refreshNotifications = useLifeOsStore((s) => s.refreshNotifications);
  useEffect(() => {
    if (!ready) return;
    const unlisten = listen("felix://notification-created", () => {
      refreshNotifications();
    });
    return () => {
      unlisten.then((u) => u());
    };
  }, [ready, refreshNotifications]);

  // The companion window's interaction panel asks the main window to open
  // an app (e.g. "Show today's tasks") via this event rather than reaching
  // into window-store state directly across the process boundary.
  useEffect(() => {
    const unlisten = listen<{ appId: AppId }>("felix://open-app", (e) => {
      openApp(e.payload.appId);
    });
    return () => {
      unlisten.then((u) => u());
    };
  }, [openApp]);

  if (!ready) {
    return (
      <div
        className="absolute inset-0 flex items-center justify-center"
        style={{ background: "var(--felix-bg)" }}
      >
        <div className="flex flex-col items-center gap-3">
          <div
            className="w-10 h-10 rounded-full border-2 border-t-transparent animate-spin"
            style={{ borderColor: "var(--felix-accent)", borderTopColor: "transparent" }}
          />
          <span className="text-sm" style={{ color: "var(--felix-text-secondary)" }}>
            Waking up FELIX…
          </span>
        </div>
      </div>
    );
  }

  return <Desktop />;
}

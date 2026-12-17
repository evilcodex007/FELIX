import { useEffect, useState } from "react";
import { CalendarDays, Sparkles, BookOpen, Music } from "lucide-react";
import { useWindowStore } from "@/stores/windowStore";
import { useThemeStore } from "@/stores/themeStore";
import { getTheme } from "@/themes";

function useClock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);
  return now;
}

export function HomeModule() {
  const now = useClock();
  const open = useWindowStore((s) => s.open);
  const themeId = useThemeStore((s) => s.themeId);
  const theme = getTheme(themeId);

  const timeStr = now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  const dateStr = now.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric",
  });

  const quickLaunch = [
    { id: "planner" as const, label: "Planner", icon: CalendarDays },
    { id: "felix-ai" as const, label: "FELIX AI", icon: Sparkles },
    { id: "books" as const, label: "Books", icon: BookOpen },
    { id: "music" as const, label: "Music", icon: Music },
  ];

  return (
    <div className="h-full flex flex-col gap-6 p-7 overflow-y-auto">
      <div>
        <div
          className="text-5xl font-display tabular-nums"
          style={{ color: "var(--felix-text-primary)", fontFamily: "var(--felix-font-display)" }}
        >
          {timeStr}
        </div>
        <div className="text-sm mt-1" style={{ color: "var(--felix-text-secondary)" }}>
          {dateStr}
        </div>
      </div>

      <div
        className="rounded-2xl p-5"
        style={{ background: "var(--felix-widget-bg)", border: "1px solid var(--felix-widget-border)" }}
      >
        <h3 className="text-sm font-medium mb-1" style={{ color: "var(--felix-text-primary)" }}>
          {theme.name}
        </h3>
        <p className="text-xs" style={{ color: "var(--felix-text-muted)" }}>
          {theme.description}
        </p>
      </div>

      <div>
        <h3
          className="text-xs font-semibold tracking-wide uppercase mb-3"
          style={{ color: "var(--felix-text-muted)" }}
        >
          Quick Launch
        </h3>
        <div className="grid grid-cols-2 gap-3">
          {quickLaunch.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              onClick={() => open(id)}
              className="flex items-center gap-3 px-4 py-3 rounded-xl text-left transition-colors hover:brightness-110"
              style={{
                background: "var(--felix-surface-alt)",
                border: "1px solid var(--felix-border)",
                color: "var(--felix-text-primary)",
              }}
            >
              <Icon size={18} color="var(--felix-accent)" />
              <span className="text-sm">{label}</span>
            </button>
          ))}
        </div>
      </div>

      <p className="text-xs mt-auto" style={{ color: "var(--felix-text-muted)" }}>
        Welcome back. This is the Phase 1 FELIX foundation — Home and Settings are
        fully functional; other modules are architected placeholders.
      </p>
    </div>
  );
}

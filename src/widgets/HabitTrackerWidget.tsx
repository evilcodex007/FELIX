import { useMemo } from "react";
import { Flame } from "lucide-react";
import { useLifeOsStore } from "@/stores/lifeosStore";

export function HabitTrackerWidget() {
  const habits = useLifeOsStore((s) => s.habits);
  const habitLogs = useLifeOsStore((s) => s.habitLogs);
  const today = new Date().toISOString().slice(0, 10);

  const active = useMemo(() => habits.filter((h) => !h.archived && !h.paused).slice(0, 4), [habits]);
  const doneToday = useMemo(() => new Set(habitLogs.filter((l) => l.loggedAt === today).map((l) => l.habitId)), [habitLogs, today]);

  return (
    <div
      className="rounded-2xl px-4 py-3.5 backdrop-blur-md w-48 select-none"
      style={{ background: "var(--felix-widget-bg)", border: "1px solid var(--felix-widget-border)" }}
    >
      <div className="flex items-center gap-1.5 mb-2">
        <Flame size={13} color="var(--felix-accent)" />
        <span className="text-xs font-semibold" style={{ color: "var(--felix-text-primary)" }}>Habits</span>
      </div>
      {active.length === 0 ? (
        <div className="text-xs" style={{ color: "var(--felix-text-muted)" }}>No habits yet.</div>
      ) : (
        <div className="flex flex-col gap-1.5">
          {active.map((h) => (
            <div key={h.id} className="flex items-center gap-2">
              <div
                className="w-2 h-2 rounded-full flex-shrink-0"
                style={{ background: doneToday.has(h.id) ? "var(--felix-success)" : "var(--felix-border)" }}
              />
              <span className="text-xs truncate" style={{ color: "var(--felix-text-secondary)" }}>{h.name}</span>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

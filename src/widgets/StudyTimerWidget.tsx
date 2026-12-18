import { useMemo } from "react";
import { GraduationCap } from "lucide-react";
import { useLifeOsStore } from "@/stores/lifeosStore";

export function StudyTimerWidget() {
  const sessions = useLifeOsStore((s) => s.studySessions);
  const today = new Date().toISOString().slice(0, 10);

  const minutesToday = useMemo(
    () => sessions.filter((s) => s.startedAt.slice(0, 10) === today).reduce((sum, s) => sum + s.durationMinutes, 0),
    [sessions, today],
  );

  return (
    <div
      className="rounded-2xl px-4 py-3.5 backdrop-blur-md w-44 select-none"
      style={{ background: "var(--felix-widget-bg)", border: "1px solid var(--felix-widget-border)" }}
    >
      <div className="flex items-center gap-1.5 mb-2">
        <GraduationCap size={13} color="var(--felix-accent)" />
        <span className="text-xs font-semibold" style={{ color: "var(--felix-text-primary)" }}>Study today</span>
      </div>
      <div className="text-2xl font-display tabular-nums" style={{ color: "var(--felix-text-primary)", fontFamily: "var(--felix-font-display)" }}>
        {minutesToday}
        <span className="text-xs ml-1" style={{ color: "var(--felix-text-muted)" }}>min</span>
      </div>
    </div>
  );
}

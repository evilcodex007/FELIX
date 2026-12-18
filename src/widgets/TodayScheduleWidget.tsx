import { useMemo } from "react";
import { CalendarClock } from "lucide-react";
import { useLifeOsStore } from "@/stores/lifeosStore";

export function TodayScheduleWidget() {
  const tasks = useLifeOsStore((s) => s.tasks);
  const events = useLifeOsStore((s) => s.calendarEvents);
  const today = new Date().toISOString().slice(0, 10);

  const items = useMemo(() => {
    const todayTasks = tasks.filter((t) => !t.completed && t.dueDate === today);
    const todayEvents = events.filter((e) => !e.recurringRule && e.startAt.slice(0, 10) === today);
    return [...todayEvents.map((e) => e.title), ...todayTasks.map((t) => t.title)].slice(0, 4);
  }, [tasks, events, today]);

  return (
    <div
      className="rounded-2xl px-4 py-3.5 backdrop-blur-md w-56 select-none"
      style={{ background: "var(--felix-widget-bg)", border: "1px solid var(--felix-widget-border)" }}
    >
      <div className="flex items-center gap-1.5 mb-2">
        <CalendarClock size={13} color="var(--felix-accent)" />
        <span className="text-xs font-semibold" style={{ color: "var(--felix-text-primary)" }}>Today</span>
      </div>
      {items.length === 0 ? (
        <div className="text-xs" style={{ color: "var(--felix-text-muted)" }}>Nothing scheduled.</div>
      ) : (
        <ul className="flex flex-col gap-1">
          {items.map((title, i) => (
            <li key={i} className="text-xs truncate" style={{ color: "var(--felix-text-secondary)" }}>
              · {title}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

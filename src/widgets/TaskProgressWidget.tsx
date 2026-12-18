import { useMemo } from "react";
import { CheckSquare } from "lucide-react";
import { useLifeOsStore } from "@/stores/lifeosStore";

export function TaskProgressWidget() {
  const tasks = useLifeOsStore((s) => s.tasks);
  const today = new Date().toISOString().slice(0, 10);

  const { done, total } = useMemo(() => {
    const todayTasks = tasks.filter((t) => t.dueDate === today);
    return { done: todayTasks.filter((t) => t.completed).length, total: todayTasks.length };
  }, [tasks, today]);

  const pct = total > 0 ? done / total : 0;

  return (
    <div
      className="rounded-2xl px-4 py-3.5 backdrop-blur-md w-44 select-none"
      style={{ background: "var(--felix-widget-bg)", border: "1px solid var(--felix-widget-border)" }}
    >
      <div className="flex items-center gap-1.5 mb-2">
        <CheckSquare size={13} color="var(--felix-accent)" />
        <span className="text-xs font-semibold" style={{ color: "var(--felix-text-primary)" }}>Today's tasks</span>
      </div>
      <div className="text-2xl font-display tabular-nums" style={{ color: "var(--felix-text-primary)", fontFamily: "var(--felix-font-display)" }}>
        {done}/{total}
      </div>
      <div className="h-1.5 rounded-full overflow-hidden mt-2" style={{ background: "var(--felix-border)" }}>
        <div className="h-full rounded-full" style={{ width: `${pct * 100}%`, background: "var(--felix-success)" }} />
      </div>
    </div>
  );
}

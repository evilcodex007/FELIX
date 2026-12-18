import { useEffect } from "react";
import { Target } from "lucide-react";
import { useLifeOsStore } from "@/stores/lifeosStore";

export function WeeklyGoalsWidget() {
  const goals = useLifeOsStore((s) => s.goals.filter((g) => g.kind === "weekly"));
  const loadGoals = useLifeOsStore((s) => s.loadGoals);

  useEffect(() => {
    loadGoals("weekly");
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <div
      className="rounded-2xl px-4 py-3.5 backdrop-blur-md w-52 select-none"
      style={{ background: "var(--felix-widget-bg)", border: "1px solid var(--felix-widget-border)" }}
    >
      <div className="flex items-center gap-1.5 mb-2">
        <Target size={13} color="var(--felix-accent)" />
        <span className="text-xs font-semibold" style={{ color: "var(--felix-text-primary)" }}>Weekly goals</span>
      </div>
      {goals.length === 0 ? (
        <div className="text-xs" style={{ color: "var(--felix-text-muted)" }}>No weekly goals set.</div>
      ) : (
        <div className="flex flex-col gap-2">
          {goals.slice(0, 3).map((g) => {
            const pct = g.targetValue > 0 ? Math.min(1, g.currentValue / g.targetValue) : 0;
            return (
              <div key={g.id}>
                <div className="text-[0.65rem] truncate mb-0.5" style={{ color: "var(--felix-text-secondary)" }}>{g.title}</div>
                <div className="h-1 rounded-full overflow-hidden" style={{ background: "var(--felix-border)" }}>
                  <div className="h-full rounded-full" style={{ width: `${pct * 100}%`, background: "var(--felix-accent)" }} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

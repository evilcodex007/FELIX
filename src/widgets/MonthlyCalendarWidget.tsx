import { useMemo } from "react";
import { useLifeOsStore } from "@/stores/lifeosStore";

function monthCells(year: number, month: number): Date[] {
  const first = new Date(year, month, 1);
  const startOffset = first.getDay();
  return Array.from({ length: 42 }, (_, i) => new Date(year, month, 1 - startOffset + i));
}
function iso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function MonthlyCalendarWidget() {
  const events = useLifeOsStore((s) => s.calendarEvents);
  const now = new Date();
  const todayIso = iso(now);

  const datesWithEvents = useMemo(() => new Set(events.map((e) => e.startAt.slice(0, 10))), [events]);
  const cells = useMemo(() => monthCells(now.getFullYear(), now.getMonth()), [now.getFullYear(), now.getMonth()]);

  return (
    <div
      className="rounded-2xl px-4 py-3.5 backdrop-blur-md w-56 select-none"
      style={{ background: "var(--felix-widget-bg)", border: "1px solid var(--felix-widget-border)" }}
    >
      <div className="text-xs font-semibold mb-2" style={{ color: "var(--felix-text-primary)" }}>
        {now.toLocaleDateString(undefined, { month: "long" })}
      </div>
      <div className="grid grid-cols-7 gap-y-0.5">
        {cells.map((d, i) => {
          const key = iso(d);
          const inMonth = d.getMonth() === now.getMonth();
          return (
            <div
              key={i}
              className="aspect-square flex items-center justify-center text-[0.55rem] rounded"
              style={{
                color: "var(--felix-text-secondary)",
                opacity: inMonth ? 1 : 0.3,
                background: key === todayIso ? "var(--felix-primary)" : "transparent",
                fontWeight: key === todayIso ? 700 : 400,
                boxShadow: datesWithEvents.has(key) && key !== todayIso ? "inset 0 -2px 0 var(--felix-accent)" : undefined,
              }}
            >
              {d.getDate()}
            </div>
          );
        })}
      </div>
    </div>
  );
}

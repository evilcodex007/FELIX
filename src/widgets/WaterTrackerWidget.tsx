import { useMemo } from "react";
import { Droplet } from "lucide-react";
import { useLifeOsStore } from "@/stores/lifeosStore";

export function WaterTrackerWidget() {
  const waterLogs = useLifeOsStore((s) => s.waterLogs);
  const settings = useLifeOsStore((s) => s.settings);
  const logWater = useLifeOsStore((s) => s.logWater);
  const today = new Date().toISOString().slice(0, 10);

  const total = useMemo(
    () => waterLogs.filter((w) => w.loggedAt.slice(0, 10) === today).reduce((s, w) => s + w.amountMl, 0),
    [waterLogs, today],
  );
  const pct = settings.waterDailyTargetMl > 0 ? Math.min(1, total / settings.waterDailyTargetMl) : 0;

  return (
    <div
      className="rounded-2xl px-4 py-3.5 backdrop-blur-md w-44 select-none flex items-center gap-3"
      style={{ background: "var(--felix-widget-bg)", border: "1px solid var(--felix-widget-border)" }}
    >
      <div className="relative w-10 h-10 flex-shrink-0">
        <svg width={40} height={40} className="-rotate-90">
          <circle cx={20} cy={20} r={16} fill="none" stroke="var(--felix-border)" strokeWidth={4} />
          <circle
            cx={20}
            cy={20}
            r={16}
            fill="none"
            stroke="var(--felix-accent)"
            strokeWidth={4}
            strokeLinecap="round"
            strokeDasharray={2 * Math.PI * 16}
            strokeDashoffset={2 * Math.PI * 16 * (1 - pct)}
          />
        </svg>
        <Droplet size={13} className="absolute inset-0 m-auto" color="var(--felix-accent)" />
      </div>
      <div className="flex-1 min-w-0">
        <div className="text-xs font-semibold truncate" style={{ color: "var(--felix-text-primary)" }}>{total}ml</div>
        <button
          onClick={() => logWater(250)}
          className="text-[0.62rem] mt-0.5"
          style={{ color: "var(--felix-accent)" }}
        >
          +250ml
        </button>
      </div>
    </div>
  );
}

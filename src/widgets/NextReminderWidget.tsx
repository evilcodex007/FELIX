import { useMemo } from "react";
import { BellRing } from "lucide-react";
import { useLifeOsStore } from "@/stores/lifeosStore";

export function NextReminderWidget() {
  const reminders = useLifeOsStore((s) => s.reminders);

  const next = useMemo(() => {
    const nowStr = new Date().toISOString().slice(0, 16);
    return reminders
      .filter((r) => r.enabled && (r.nextFireAt || r.fireAt))
      .map((r) => ({ r, at: r.nextFireAt ?? r.fireAt ?? "" }))
      .filter((x) => x.at >= nowStr)
      .sort((a, b) => a.at.localeCompare(b.at))[0]?.r;
  }, [reminders]);

  return (
    <div
      className="rounded-2xl px-4 py-3.5 backdrop-blur-md w-52 select-none"
      style={{ background: "var(--felix-widget-bg)", border: "1px solid var(--felix-widget-border)" }}
    >
      <div className="flex items-center gap-1.5 mb-2">
        <BellRing size={13} color="var(--felix-accent)" />
        <span className="text-xs font-semibold" style={{ color: "var(--felix-text-primary)" }}>Next reminder</span>
      </div>
      {next ? (
        <>
          <div className="text-xs truncate" style={{ color: "var(--felix-text-primary)" }}>{next.label}</div>
          <div className="text-[0.62rem] mt-0.5" style={{ color: "var(--felix-text-muted)" }}>
            {(next.nextFireAt ?? next.fireAt ?? "").replace("T", " ").slice(0, 16)}
          </div>
        </>
      ) : (
        <div className="text-xs" style={{ color: "var(--felix-text-muted)" }}>Nothing scheduled.</div>
      )}
    </div>
  );
}

import { useEffect, useState } from "react";

export function ClockWidget() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000 * 15);
    return () => clearInterval(id);
  }, []);

  return (
    <div
      className="rounded-2xl px-5 py-4 backdrop-blur-md w-44 select-none"
      style={{ background: "var(--felix-widget-bg)", border: "1px solid var(--felix-widget-border)" }}
    >
      <div
        className="text-3xl font-display tabular-nums"
        style={{ color: "var(--felix-text-primary)", fontFamily: "var(--felix-font-display)" }}
      >
        {now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
      </div>
      <div className="text-xs mt-1" style={{ color: "var(--felix-text-secondary)" }}>
        {now.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}
      </div>
    </div>
  );
}

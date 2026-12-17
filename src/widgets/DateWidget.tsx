export function DateWidget() {
  const now = new Date();
  return (
    <div
      className="rounded-2xl px-5 py-4 backdrop-blur-md w-44 select-none"
      style={{ background: "var(--felix-widget-bg)", border: "1px solid var(--felix-widget-border)" }}
    >
      <div
        className="text-3xl font-display"
        style={{ color: "var(--felix-text-primary)", fontFamily: "var(--felix-font-display)" }}
      >
        {now.getDate()}
      </div>
      <div className="text-xs mt-1" style={{ color: "var(--felix-text-secondary)" }}>
        {now.toLocaleDateString(undefined, { weekday: "long", month: "long", year: "numeric" })}
      </div>
    </div>
  );
}

// A small, local, hand-picked list — not fetched from any live service.
// Honest by design: FELIX never claims to pull "today's quote" from the
// internet when it isn't. The same quote shows all day (picked
// deterministically from the day of year) and rotates daily.
const QUOTES = [
  "Small steps every day add up to big changes.",
  "Rest is part of the work, not a break from it.",
  "Whatever you're carrying today, you don't have to carry it alone.",
  "Progress, not perfection.",
  "The present moment is the only one you ever truly have.",
  "Be gentle with yourself; you're doing better than you think.",
  "Every season passes — even the hard ones.",
  "Curiosity is a quiet kind of courage.",
  "Make today so good that yesterday gets jealous.",
  "You don't need to see the whole staircase, just the next step.",
];

function dayOfYear(d: Date): number {
  const start = new Date(d.getFullYear(), 0, 0);
  const diff = d.getTime() - start.getTime();
  return Math.floor(diff / 86400000);
}

export function QuoteWidget() {
  const quote = QUOTES[dayOfYear(new Date()) % QUOTES.length];
  return (
    <div
      className="rounded-2xl px-5 py-4 backdrop-blur-md w-56 select-none"
      style={{ background: "var(--felix-widget-bg)", border: "1px solid var(--felix-widget-border)" }}
    >
      <div
        className="text-xs uppercase tracking-wide mb-2"
        style={{ color: "var(--felix-text-muted)" }}
      >
        Daily Quote
      </div>
      <div
        className="text-sm leading-snug"
        style={{ color: "var(--felix-text-primary)", fontFamily: "var(--felix-font-display)" }}
      >
        "{quote}"
      </div>
    </div>
  );
}

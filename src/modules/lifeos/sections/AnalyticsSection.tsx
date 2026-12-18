import { useEffect, useMemo, useState } from "react";
import { BarChart3, TrendingUp, TrendingDown, Minus } from "lucide-react";
import { getProductivitySummary, type ProductivitySummary } from "@/services/lifeos";
import { Card, SectionHeader, SegmentedControl, EmptyState } from "../shared/ui";

type RangePreset = "week" | "month" | "quarter";

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}
function rangeFor(preset: RangePreset): { start: Date; end: Date; prevStart: Date; prevEnd: Date } {
  const end = new Date();
  const start = new Date();
  const days = preset === "week" ? 7 : preset === "month" ? 30 : 90;
  start.setDate(start.getDate() - (days - 1));
  const prevEnd = new Date(start);
  prevEnd.setDate(prevEnd.getDate() - 1);
  const prevStart = new Date(prevEnd);
  prevStart.setDate(prevStart.getDate() - (days - 1));
  return { start, end, prevStart, prevEnd };
}

function Delta({ current, previous }: { current: number; previous: number }) {
  if (previous === 0 && current === 0) return null;
  const diff = current - previous;
  const Icon = diff > 0 ? TrendingUp : diff < 0 ? TrendingDown : Minus;
  const color = diff > 0 ? "var(--felix-success)" : diff < 0 ? "var(--felix-danger)" : "var(--felix-text-muted)";
  return (
    <span className="flex items-center gap-0.5 text-[0.62rem]" style={{ color }}>
      <Icon size={10} /> {previous === 0 ? "new" : `${Math.abs(Math.round((diff / Math.max(1, previous)) * 100))}%`}
    </span>
  );
}

function StatCard({ label, value, unit, current, previous }: { label: string; value: string; unit?: string; current: number; previous: number }) {
  return (
    <Card level={1} className="p-4">
      <div className="text-[0.65rem] uppercase tracking-wide font-semibold" style={{ color: "var(--felix-text-muted)" }}>{label}</div>
      <div className="flex items-end gap-1.5 mt-1.5">
        <span className="text-2xl font-display" style={{ color: "var(--felix-text-primary)", fontFamily: "var(--felix-font-display)" }}>{value}</span>
        {unit && <span className="text-xs mb-0.5" style={{ color: "var(--felix-text-muted)" }}>{unit}</span>}
      </div>
      <div className="mt-1"><Delta current={current} previous={previous} /></div>
    </Card>
  );
}

export function AnalyticsSection() {
  const [preset, setPreset] = useState<RangePreset>("week");
  const [current, setCurrent] = useState<ProductivitySummary | null>(null);
  const [previous, setPrevious] = useState<ProductivitySummary | null>(null);
  const [loading, setLoading] = useState(true);

  const { start, end, prevStart, prevEnd } = useMemo(() => rangeFor(preset), [preset]);

  useEffect(() => {
    setLoading(true);
    Promise.all([
      getProductivitySummary(isoDate(start), isoDate(end)),
      getProductivitySummary(isoDate(prevStart), isoDate(prevEnd)),
    ])
      .then(([c, p]) => {
        setCurrent(c);
        setPrevious(p);
      })
      .catch((err) => console.error("Failed to load productivity summary", err))
      .finally(() => setLoading(false));
  }, [start, end, prevStart, prevEnd]);

  const isEmpty =
    current &&
    current.tasksCompleted === 0 &&
    current.tasksCreated === 0 &&
    current.exerciseTotalMinutes === 0 &&
    current.studyTotalMinutes === 0 &&
    current.journalEntries === 0 &&
    current.waterAvgMl === 0;

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <SectionHeader eyebrow="The bigger picture" title="Analytics" subtitle="Real numbers from your own activity — nothing fabricated." />
        <SegmentedControl
          value={preset}
          onChange={setPreset}
          options={[
            { value: "week", label: "7 days" },
            { value: "month", label: "30 days" },
            { value: "quarter", label: "90 days" },
          ]}
        />
      </div>

      {loading || !current || !previous ? (
        <div className="grid grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="lifeos-skeleton rounded-2xl h-24" />
          ))}
        </div>
      ) : isEmpty ? (
        <Card level={1} className="p-3">
          <EmptyState icon={BarChart3} title="Not enough data yet" subtitle="Use LIFEOS for a few days and your trends will show up here." />
        </Card>
      ) : (
        <>
          <div className="grid grid-cols-4 gap-4">
            <StatCard label="Tasks completed" value={String(current.tasksCompleted)} current={current.tasksCompleted} previous={previous.tasksCompleted} />
            <StatCard
              label="Habit completion"
              value={`${Math.round(current.habitCompletionRate * 100)}`}
              unit="%"
              current={current.habitCompletionRate}
              previous={previous.habitCompletionRate}
            />
            <StatCard label="Exercise" value={String(current.exerciseTotalMinutes)} unit="min" current={current.exerciseTotalMinutes} previous={previous.exerciseTotalMinutes} />
            <StatCard label="Study time" value={String(current.studyTotalMinutes)} unit="min" current={current.studyTotalMinutes} previous={previous.studyTotalMinutes} />
          </div>

          <Card level={1} className="p-5">
            <SectionHeader eyebrow="Hydration" title="Water intake" />
            <div className="flex items-center gap-4 mt-3">
              <div className="h-2 rounded-full flex-1 overflow-hidden" style={{ background: "var(--felix-border)" }}>
                <div
                  className="h-full rounded-full"
                  style={{ width: `${Math.min(100, (current.waterAvgMl / Math.max(1, current.waterTargetMl)) * 100)}%`, background: "var(--felix-accent)" }}
                />
              </div>
              <span className="text-xs flex-shrink-0" style={{ color: "var(--felix-text-muted)" }}>
                {Math.round(current.waterAvgMl)} / {current.waterTargetMl} ml avg/day
              </span>
            </div>
          </Card>

          <div className="grid grid-cols-3 gap-4">
            <StatCard label="Journal entries" value={String(current.journalEntries)} current={current.journalEntries} previous={previous.journalEntries} />
            <StatCard
              label="Skincare consistency"
              value={`${Math.round(current.skincareCompletionRate * 100)}`}
              unit="%"
              current={current.skincareCompletionRate}
              previous={previous.skincareCompletionRate}
            />
            <StatCard label="Tasks created" value={String(current.tasksCreated)} current={current.tasksCreated} previous={previous.tasksCreated} />
          </div>
        </>
      )}
    </div>
  );
}

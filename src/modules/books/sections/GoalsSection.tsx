import { useState } from "react";
import { Target, Trash2 } from "lucide-react";
import { useBooksStore } from "@/stores/booksStore";
import type { ReadingGoalRecord } from "@/services/books";
import { BooksSectionHeader, BookSurface, BooksEmptyState, PrimaryButton, GhostButton, Modal, FieldLabel, TextInput, Select, ProgressRing } from "../shared/ui";

const PERIOD_LABEL: Record<string, string> = { daily: "Daily", monthly: "This month", annual: "This year" };
const METRIC_LABEL: Record<string, string> = { books: "books", pages: "pages", minutes: "minutes" };

export function GoalsSection() {
  const goals = useBooksStore((s) => s.goals);
  const stats = useBooksStore((s) => s.stats);
  const upsertGoal = useBooksStore((s) => s.upsertGoal);
  const removeGoal = useBooksStore((s) => s.removeGoal);

  const [composing, setComposing] = useState<Partial<ReadingGoalRecord> | null>(null);
  const thisYear = new Date().getFullYear();

  function progressFor(goal: ReadingGoalRecord): number {
    if (goal.period === "annual" && goal.metric === "books" && stats?.annualGoalProgress) {
      return stats.annualGoalProgress.progress;
    }
    // Monthly/daily and pages/minutes goals need finer-grained tracking than
    // the current stats snapshot provides — shown honestly as "not tracked
    // yet" rather than a fabricated number.
    return -1;
  }

  function save() {
    if (!composing?.period || !composing?.metric || !composing?.target) return;
    const goal: ReadingGoalRecord = {
      id: composing.id ?? crypto.randomUUID(),
      period: composing.period as ReadingGoalRecord["period"],
      metric: composing.metric as ReadingGoalRecord["metric"],
      target: composing.target,
      year: composing.year ?? thisYear,
      month: composing.period === "monthly" ? (composing.month ?? new Date().getMonth() + 1) : null,
    };
    void upsertGoal(goal);
    setComposing(null);
  }

  return (
    <div className="flex flex-col gap-6 max-w-3xl">
      <BooksSectionHeader
        eyebrow="Reading at your own pace"
        title="Reading Goals"
        subtitle="Set a gentle target for yourself — FELIX tracks your progress and cheers you on, never guilt-trips you for a quiet week."
        action={
          <PrimaryButton onClick={() => setComposing({ period: "annual", metric: "books", year: thisYear })}>
            Set a goal
          </PrimaryButton>
        }
      />

      {goals.length === 0 ? (
        <BookSurface className="p-6">
          <BooksEmptyState icon={Target} title="No goals yet" subtitle="Set an annual books goal, or a monthly pages or minutes target — whatever feels good." />
        </BookSurface>
      ) : (
        <div className="grid sm:grid-cols-2 gap-4">
          {goals.map((goal) => {
            const progress = progressFor(goal);
            const pct = progress >= 0 ? Math.min(1, progress / goal.target) : 0;
            return (
              <BookSurface key={goal.id} className="p-5 flex items-center gap-4">
                <ProgressRing progress={pct} label={progress >= 0 ? `${Math.round(pct * 100)}%` : "—"} />
                <div className="flex-1 min-w-0">
                  <div className="text-sm font-medium" style={{ color: "var(--felix-text-primary)" }}>
                    {PERIOD_LABEL[goal.period]} · {goal.target} {METRIC_LABEL[goal.metric]}
                    {goal.period === "annual" ? ` in ${goal.year}` : ""}
                  </div>
                  <div className="text-xs mt-1" style={{ color: "var(--felix-text-muted)" }}>
                    {progress >= 0
                      ? `${progress} of ${goal.target} so far — every page counts.`
                      : "Progress for this goal isn't tracked yet in this build — coming soon."}
                  </div>
                </div>
                <button onClick={() => removeGoal(goal.id)}>
                  <Trash2 size={14} style={{ color: "var(--felix-text-muted)" }} />
                </button>
              </BookSurface>
            );
          })}
        </div>
      )}

      {composing && (
        <Modal title="Set a reading goal" onClose={() => setComposing(null)}>
          <div className="flex flex-col gap-3">
            <div>
              <FieldLabel>Period</FieldLabel>
              <Select
                value={composing.period ?? "annual"}
                onChange={(v) => setComposing({ ...composing, period: v as ReadingGoalRecord["period"] })}
                options={[
                  { value: "annual", label: "Annual" },
                  { value: "monthly", label: "Monthly" },
                  { value: "daily", label: "Daily" },
                ]}
              />
            </div>
            <div>
              <FieldLabel>Metric</FieldLabel>
              <Select
                value={composing.metric ?? "books"}
                onChange={(v) => setComposing({ ...composing, metric: v as ReadingGoalRecord["metric"] })}
                options={[
                  { value: "books", label: "Books" },
                  { value: "pages", label: "Pages" },
                  { value: "minutes", label: "Minutes" },
                ]}
              />
            </div>
            <div>
              <FieldLabel>Target</FieldLabel>
              <TextInput
                type="number"
                min={1}
                value={composing.target ?? ""}
                onChange={(e) => setComposing({ ...composing, target: Number(e.target.value) })}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 mt-4">
            <GhostButton onClick={() => setComposing(null)}>Cancel</GhostButton>
            <PrimaryButton onClick={save} disabled={!composing.target}>
              Save goal
            </PrimaryButton>
          </div>
        </Modal>
      )}
    </div>
  );
}

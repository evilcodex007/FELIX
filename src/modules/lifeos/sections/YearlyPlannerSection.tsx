import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Target, Plus } from "lucide-react";
import { useLifeOsStore } from "@/stores/lifeosStore";
import { listCalendarOccurrences, type CalendarOccurrence } from "@/services/lifeos";
import { Card, SectionHeader, EmptyState, GhostButton, Modal, FieldLabel, TextInput, PrimaryButton } from "../shared/ui";
import type { LifeOsSectionId } from "../LifeOsModule";

const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
const WEEKDAY_LETTERS = ["S", "M", "T", "W", "T", "F", "S"];

const CATEGORY_COLORS: Record<string, string> = {
  milestone: "var(--felix-accent)",
  holiday: "var(--felix-success)",
  academic: "#6b9bd1",
  personal: "var(--felix-primary)",
  event: "var(--felix-text-muted)",
};

function categoryColor(cat: string | null): string {
  return (cat && CATEGORY_COLORS[cat]) || "var(--felix-accent)";
}

function monthCells(year: number, month: number): { date: Date; inMonth: boolean }[] {
  const first = new Date(year, month, 1);
  const startOffset = first.getDay();
  const cells: { date: Date; inMonth: boolean }[] = [];
  for (let i = 0; i < 42; i++) {
    const d = new Date(year, month, 1 - startOffset + i);
    cells.push({ date: d, inMonth: d.getMonth() === month });
  }
  return cells;
}

function iso(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

export function YearlyPlannerSection({ onNavigate }: { onNavigate: (s: LifeOsSectionId) => void }) {
  const [year, setYear] = useState(new Date().getFullYear());
  const [occurrences, setOccurrences] = useState<CalendarOccurrence[]>([]);
  const goals = useLifeOsStore((s) => s.goals);
  const loadGoals = useLifeOsStore((s) => s.loadGoals);
  const upsertGoal = useLifeOsStore((s) => s.upsertGoal);
  const setSelectedDate = useLifeOsStore((s) => s.setSelectedDate);
  const [goalModalOpen, setGoalModalOpen] = useState(false);
  const [goalTitle, setGoalTitle] = useState("");
  const [goalTarget, setGoalTarget] = useState("1");
  const [goalUnit, setGoalUnit] = useState("");

  useEffect(() => {
    loadGoals("yearly");
  }, [loadGoals]);

  useEffect(() => {
    let cancelled = false;
    listCalendarOccurrences(`${year}-01-01T00:00:00`, `${year}-12-31T23:59:59`)
      .then((occ) => {
        if (!cancelled) setOccurrences(occ);
      })
      .catch((err) => console.error("Failed to load yearly occurrences", err));
    return () => {
      cancelled = true;
    };
  }, [year]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarOccurrence[]>();
    for (const occ of occurrences) {
      const key = occ.occurrenceStart.slice(0, 10);
      const list = map.get(key) ?? [];
      list.push(occ);
      map.set(key, list);
    }
    return map;
  }, [occurrences]);

  const todayIso = iso(new Date());

  function openDate(dateIso: string) {
    setSelectedDate(dateIso);
    onNavigate("calendar");
  }

  async function saveGoal() {
    if (!goalTitle.trim()) return;
    await upsertGoal({
      id: crypto.randomUUID(),
      title: goalTitle.trim(),
      kind: "yearly",
      targetValue: Number(goalTarget) || 1,
      currentValue: 0,
      unit: goalUnit || null,
      dueDate: `${year}-12-31`,
      color: null,
      createdAt: "",
    });
    setGoalTitle("");
    setGoalTarget("1");
    setGoalUnit("");
    setGoalModalOpen(false);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between">
        <SectionHeader eyebrow="The big picture" title={`${year} at a glance`} subtitle="Click any date to plan that day." />
        <div className="flex items-center gap-2">
          <GhostButton onClick={() => setYear((y) => y - 1)} aria-label="Previous year">
            <ChevronLeft size={15} />
          </GhostButton>
          <div className="text-sm font-medium w-14 text-center" style={{ color: "var(--felix-text-primary)" }}>
            {year}
          </div>
          <GhostButton onClick={() => setYear((y) => y + 1)} aria-label="Next year">
            <ChevronRight size={15} />
          </GhostButton>
        </div>
      </div>

      <div className="grid grid-cols-4 gap-4">
        {MONTH_NAMES.map((name, month) => (
          <Card key={name} level={1} className="p-3.5">
            <div className="text-xs font-semibold mb-2" style={{ color: "var(--felix-text-primary)" }}>
              {name}
            </div>
            <div className="grid grid-cols-7 gap-y-0.5">
              {WEEKDAY_LETTERS.map((w, i) => (
                <div key={i} className="text-center text-[0.55rem]" style={{ color: "var(--felix-text-muted)" }}>
                  {w}
                </div>
              ))}
              {monthCells(year, month).map(({ date, inMonth }, idx) => {
                const key = iso(date);
                const dayEvents = eventsByDate.get(key);
                const isToday = key === todayIso;
                return (
                  <button
                    key={idx}
                    onClick={() => openDate(key)}
                    className="relative aspect-square flex items-center justify-center text-[0.6rem] rounded-md transition-colors hover:brightness-125"
                    style={{
                      color: inMonth ? "var(--felix-text-secondary)" : "var(--felix-text-muted)",
                      opacity: inMonth ? 1 : 0.35,
                      background: isToday ? "var(--felix-primary)" : "transparent",
                      fontWeight: isToday ? 700 : 400,
                    }}
                  >
                    {date.getDate()}
                    {dayEvents && dayEvents.length > 0 && (
                      <span
                        className="absolute bottom-0 w-1 h-1 rounded-full"
                        style={{ background: categoryColor(dayEvents[0].category) }}
                      />
                    )}
                  </button>
                );
              })}
            </div>
          </Card>
        ))}
      </div>

      <Card level={1} className="p-5">
        <SectionHeader
          eyebrow="Ambitions"
          title="Yearly goals"
          action={
            <GhostButton onClick={() => setGoalModalOpen(true)} className="flex items-center gap-1.5">
              <Plus size={13} /> New goal
            </GhostButton>
          }
        />
        <div className="mt-4 grid grid-cols-3 gap-3">
          {goals.length === 0 ? (
            <div className="col-span-3">
              <EmptyState icon={Target} title="No yearly goals yet" subtitle="Set one big thing you want to be true by December." />
            </div>
          ) : (
            goals.map((g) => {
              const pct = g.targetValue > 0 ? Math.min(1, g.currentValue / g.targetValue) : 0;
              return (
                <div key={g.id} className="lifeos-surface-2 rounded-xl p-3.5">
                  <div className="text-sm font-medium mb-2 truncate" style={{ color: "var(--felix-text-primary)" }}>
                    {g.title}
                  </div>
                  <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--felix-border)" }}>
                    <div className="h-full rounded-full" style={{ width: `${pct * 100}%`, background: "var(--felix-accent)" }} />
                  </div>
                  <div className="text-[0.68rem] mt-1.5" style={{ color: "var(--felix-text-muted)" }}>
                    {g.currentValue}
                    {g.unit ?? ""} / {g.targetValue}
                    {g.unit ?? ""}
                  </div>
                </div>
              );
            })
          )}
        </div>
      </Card>

      {goalModalOpen && (
        <Modal title="New yearly goal" onClose={() => setGoalModalOpen(false)}>
          <div className="flex flex-col gap-3">
            <div>
              <FieldLabel>What do you want to accomplish?</FieldLabel>
              <TextInput value={goalTitle} onChange={(e) => setGoalTitle(e.target.value)} placeholder="Read 24 books" autoFocus />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <FieldLabel>Target</FieldLabel>
                <TextInput type="number" value={goalTarget} onChange={(e) => setGoalTarget(e.target.value)} />
              </div>
              <div>
                <FieldLabel>Unit (optional)</FieldLabel>
                <TextInput value={goalUnit} onChange={(e) => setGoalUnit(e.target.value)} placeholder="books" />
              </div>
            </div>
            <PrimaryButton onClick={saveGoal} className="mt-2">Save goal</PrimaryButton>
          </div>
        </Modal>
      )}
    </div>
  );
}

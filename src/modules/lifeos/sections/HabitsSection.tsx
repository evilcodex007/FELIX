import { useMemo, useState } from "react";
import { Plus, Flame, Pause, Play, Trash2 } from "lucide-react";
import { useLifeOsStore } from "@/stores/lifeosStore";
import type { HabitRecord } from "@/services/lifeos";
import {
  Card,
  SectionHeader,
  EmptyState,
  Modal,
  FieldLabel,
  TextInput,
  Select,
  PrimaryButton,
  GhostButton,
  Chip,
} from "../shared/ui";

const SCHEDULE_OPTIONS = [
  { value: "daily", label: "Every day" },
  { value: "weekdays", label: "Weekdays only" },
  { value: "times_per_week", label: "A few times a week" },
  { value: "custom_days", label: "Specific days" },
];
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const HISTORY_DAYS = 35;

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function emptyHabit(): HabitRecord {
  return {
    id: crypto.randomUUID(),
    name: "",
    category: null,
    targetPerDay: 1,
    scheduleType: "daily",
    scheduleDays: null,
    timesPerWeek: 3,
    color: null,
    icon: null,
    notes: null,
    archived: false,
    paused: false,
    sortOrder: 0,
    createdAt: "",
  };
}

function computeStreak(loggedDates: Set<string>): number {
  let streak = 0;
  const d = new Date();
  // If today isn't logged yet, start counting from yesterday so a
  // still-open day doesn't look like a broken streak.
  if (!loggedDates.has(isoDate(d))) d.setDate(d.getDate() - 1);
  while (loggedDates.has(isoDate(d))) {
    streak += 1;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

export function HabitsSection() {
  const habits = useLifeOsStore((s) => s.habits);
  const habitLogs = useLifeOsStore((s) => s.habitLogs);
  const upsertHabit = useLifeOsStore((s) => s.upsertHabit);
  const removeHabit = useLifeOsStore((s) => s.removeHabit);
  const toggleHabit = useLifeOsStore((s) => s.toggleHabit);

  const [editing, setEditing] = useState<HabitRecord | null>(null);
  const today = isoDate(new Date());

  const logsByHabit = useMemo(() => {
    const map = new Map<string, Set<string>>();
    for (const log of habitLogs) {
      const set = map.get(log.habitId) ?? new Set<string>();
      set.add(log.loggedAt.slice(0, 10));
      map.set(log.habitId, set);
    }
    return map;
  }, [habitLogs]);

  const active = habits.filter((h) => !h.archived);

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <SectionHeader eyebrow="Build something" title="Habits" subtitle="Every day is a fresh chance — no streak-shaming here." />
        <PrimaryButton onClick={() => setEditing(emptyHabit())} className="flex items-center gap-1.5">
          <Plus size={14} /> New habit
        </PrimaryButton>
      </div>

      {active.length === 0 ? (
        <Card level={1} className="p-3">
          <EmptyState icon={Flame} title="No habits yet" subtitle="Water, reading, DSA practice, skincare — anything you want to show up for." />
        </Card>
      ) : (
        <div className="grid gap-4" style={{ gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))" }}>
          {active.map((habit) => {
            const logged = logsByHabit.get(habit.id) ?? new Set<string>();
            const streak = computeStreak(logged);
            const doneToday = logged.has(today);
            const last30 = Array.from({ length: HISTORY_DAYS }, (_, i) => {
              const d = new Date();
              d.setDate(d.getDate() - (HISTORY_DAYS - 1 - i));
              return { date: isoDate(d), done: logged.has(isoDate(d)) };
            });
            const completionRate = Math.round((last30.filter((d) => d.done).length / HISTORY_DAYS) * 100);

            return (
              <Card key={habit.id} level={1} className="p-4" style={habit.paused ? { opacity: 0.6 } : undefined}>
                <div className="flex items-start justify-between gap-2">
                  <button onClick={() => setEditing(habit)} className="text-left min-w-0">
                    <div className="text-sm font-medium truncate" style={{ color: "var(--felix-text-primary)" }}>{habit.name}</div>
                    {habit.category && <Chip>{habit.category}</Chip>}
                  </button>
                  <button
                    onClick={() => toggleHabit(habit.id, today)}
                    className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0 transition-transform active:scale-90"
                    style={{ background: doneToday ? "var(--felix-success)" : "var(--felix-surface-alt)" }}
                    aria-label="Mark done today"
                  >
                    <Flame size={16} color={doneToday ? "white" : "var(--felix-text-muted)"} />
                  </button>
                </div>

                <div className="flex items-center gap-3 mt-3 text-xs" style={{ color: "var(--felix-text-muted)" }}>
                  <span style={{ color: streak > 0 ? "var(--felix-accent)" : "var(--felix-text-muted)" }}>
                    {streak > 0 ? `${streak}-day streak` : "Fresh start"}
                  </span>
                  <span>·</span>
                  <span>{completionRate}% this month</span>
                </div>

                <div className="flex gap-[3px] mt-3">
                  {last30.map((d) => (
                    <div
                      key={d.date}
                      className="flex-1 aspect-square rounded-[3px]"
                      style={{ background: d.done ? "var(--felix-success)" : "var(--felix-border)", opacity: d.done ? 1 : 0.4 }}
                      title={d.date}
                    />
                  ))}
                </div>

                <div className="flex items-center justify-between mt-3">
                  <button
                    onClick={() => upsertHabit({ ...habit, paused: !habit.paused })}
                    className="text-[0.68rem] flex items-center gap-1"
                    style={{ color: "var(--felix-text-muted)" }}
                  >
                    {habit.paused ? <Play size={11} /> : <Pause size={11} />} {habit.paused ? "Resume" : "Pause"}
                  </button>
                  <span className="text-[0.65rem]" style={{ color: "var(--felix-text-muted)" }}>
                    {SCHEDULE_OPTIONS.find((o) => o.value === habit.scheduleType)?.label}
                  </span>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {editing && (
        <HabitModal
          habit={editing}
          onClose={() => setEditing(null)}
          onSave={async (h) => {
            await upsertHabit(h);
            setEditing(null);
          }}
          onDelete={
            editing.createdAt
              ? async () => {
                  await removeHabit(editing.id);
                  setEditing(null);
                }
              : undefined
          }
        />
      )}
    </div>
  );
}

function HabitModal({
  habit,
  onClose,
  onSave,
  onDelete,
}: {
  habit: HabitRecord;
  onClose: () => void;
  onSave: (h: HabitRecord) => void;
  onDelete?: () => void;
}) {
  const [draft, setDraft] = useState<HabitRecord>(habit);
  const days: number[] = draft.scheduleDays ? JSON.parse(draft.scheduleDays) : [];

  function toggleDay(d: number) {
    const next = days.includes(d) ? days.filter((x) => x !== d) : [...days, d];
    setDraft({ ...draft, scheduleDays: JSON.stringify(next) });
  }

  return (
    <Modal title={habit.createdAt ? "Edit habit" : "New habit"} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <div>
          <FieldLabel>Name</FieldLabel>
          <TextInput autoFocus value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="Drink water, Study DSA, Skincare…" />
        </div>
        <div>
          <FieldLabel>Category (optional)</FieldLabel>
          <TextInput value={draft.category ?? ""} onChange={(e) => setDraft({ ...draft, category: e.target.value || null })} />
        </div>
        <div>
          <FieldLabel>Schedule</FieldLabel>
          <Select value={draft.scheduleType} onChange={(v) => setDraft({ ...draft, scheduleType: v })} options={SCHEDULE_OPTIONS} />
        </div>
        {draft.scheduleType === "times_per_week" && (
          <div>
            <FieldLabel>Times per week</FieldLabel>
            <TextInput
              type="number"
              min={1}
              max={7}
              value={draft.timesPerWeek ?? 3}
              onChange={(e) => setDraft({ ...draft, timesPerWeek: Number(e.target.value) })}
              className="w-24"
            />
          </div>
        )}
        {draft.scheduleType === "custom_days" && (
          <div>
            <FieldLabel>Days</FieldLabel>
            <div className="flex gap-1.5">
              {WEEKDAYS.map((label, i) => (
                <button
                  key={label}
                  onClick={() => toggleDay(i)}
                  className="w-9 h-9 rounded-lg text-[0.65rem] font-semibold"
                  style={
                    days.includes(i)
                      ? { background: "var(--felix-primary)", color: "var(--felix-text-primary)" }
                      : { background: "var(--felix-surface-alt)", color: "var(--felix-text-muted)" }
                  }
                >
                  {label[0]}
                </button>
              ))}
            </div>
          </div>
        )}
        <div className="flex items-center justify-between mt-2">
          {onDelete ? (
            <GhostButton onClick={onDelete} className="flex items-center gap-1.5" style={{ color: "var(--felix-danger)" }}>
              <Trash2 size={13} /> Delete
            </GhostButton>
          ) : (
            <span />
          )}
          <PrimaryButton onClick={() => onSave(draft)} disabled={!draft.name.trim()}>Save habit</PrimaryButton>
        </div>
      </div>
    </Modal>
  );
}

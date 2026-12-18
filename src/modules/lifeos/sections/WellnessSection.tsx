import { useMemo, useState } from "react";
import { Droplet, Dumbbell, Plus, BellRing, Trash2 } from "lucide-react";
import { useLifeOsStore } from "@/stores/lifeosStore";
import { EXERCISE_CATEGORIES } from "@/services/lifeos";
import {
  Card,
  SectionHeader,
  ProgressRing,
  EmptyState,
  Modal,
  FieldLabel,
  TextInput,
  Select,
  PrimaryButton,
  GhostButton,
} from "../shared/ui";

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}
function lastNDays(n: number): string[] {
  return Array.from({ length: n }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (n - 1 - i));
    return isoDate(d);
  });
}

export function WellnessSection() {
  const waterLogs = useLifeOsStore((s) => s.waterLogs);
  const workoutLogs = useLifeOsStore((s) => s.workoutLogs);
  const settings = useLifeOsStore((s) => s.settings);
  const logWater = useLifeOsStore((s) => s.logWater);
  const removeWaterLog = useLifeOsStore((s) => s.removeWaterLog);
  const logWorkout = useLifeOsStore((s) => s.logWorkout);
  const removeWorkoutLog = useLifeOsStore((s) => s.removeWorkoutLog);
  const updateSettings = useLifeOsStore((s) => s.updateSettings);

  const [customAmount, setCustomAmount] = useState("");
  const [workoutModalOpen, setWorkoutModalOpen] = useState(false);
  const [workoutCategory, setWorkoutCategory] = useState("Gym");
  const [workoutDuration, setWorkoutDuration] = useState("30");
  const [workoutNotes, setWorkoutNotes] = useState("");

  const today = isoDate(new Date());
  const servingSizes: number[] = useMemo(() => {
    try {
      return JSON.parse(settings.waterServingSizes);
    } catch {
      return [100, 200, 250, 350, 500];
    }
  }, [settings.waterServingSizes]);

  const waterToday = useMemo(
    () => waterLogs.filter((w) => w.loggedAt.slice(0, 10) === today).reduce((s, w) => s + w.amountMl, 0),
    [waterLogs, today],
  );
  const week = lastNDays(7);
  const waterByDay = useMemo(() => {
    const map = new Map(week.map((d) => [d, 0]));
    for (const log of waterLogs) {
      const key = log.loggedAt.slice(0, 10);
      if (map.has(key)) map.set(key, (map.get(key) ?? 0) + log.amountMl);
    }
    return map;
  }, [waterLogs, week]);
  const maxWaterDay = Math.max(settings.waterDailyTargetMl, ...Array.from(waterByDay.values()), 1);

  const exerciseByDay = useMemo(() => {
    const map = new Map(week.map((d) => [d, 0]));
    for (const log of workoutLogs) {
      const key = log.loggedAt.slice(0, 10);
      if (map.has(key)) map.set(key, (map.get(key) ?? 0) + (log.durationMinutes ?? 0));
    }
    return map;
  }, [workoutLogs, week]);
  const weekExerciseTotal = Array.from(exerciseByDay.values()).reduce((a, b) => a + b, 0);

  const todayWaterLogs = waterLogs.filter((w) => w.loggedAt.slice(0, 10) === today);
  const recentWorkouts = workoutLogs.slice(0, 8);

  async function saveWorkout() {
    await logWorkout(workoutCategory, workoutCategory, Number(workoutDuration) || null, workoutNotes || null);
    setWorkoutModalOpen(false);
    setWorkoutNotes("");
  }

  return (
    <div className="flex flex-col gap-6">
      <SectionHeader eyebrow="Feel good" title="Wellness" subtitle="Tracking and gentle nudges — never medical advice." />

      <div className="grid grid-cols-2 gap-6">
        <Card level={1} className="p-5">
          <div className="flex items-center gap-2 mb-4">
            <Droplet size={16} color="var(--felix-accent)" />
            <span className="text-sm font-medium" style={{ color: "var(--felix-text-primary)" }}>Water</span>
          </div>
          <div className="flex items-center gap-4">
            <ProgressRing
              progress={settings.waterDailyTargetMl > 0 ? waterToday / settings.waterDailyTargetMl : 0}
              size={72}
              strokeWidth={7}
              label={<span className="text-xs font-semibold">{waterToday}ml</span>}
            />
            <div className="flex-1">
              <div className="text-xs mb-2" style={{ color: "var(--felix-text-muted)" }}>
                Goal: {settings.waterDailyTargetMl}ml/day
              </div>
              <div className="flex flex-wrap gap-1.5">
                {servingSizes.map((size) => (
                  <button
                    key={size}
                    onClick={() => logWater(size)}
                    className="px-2.5 py-1 rounded-lg text-xs"
                    style={{ background: "var(--felix-surface-alt)", border: "1px solid var(--felix-border)", color: "var(--felix-text-secondary)" }}
                  >
                    +{size}ml
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1.5 mt-2">
                <TextInput
                  type="number"
                  placeholder="Custom ml"
                  value={customAmount}
                  onChange={(e) => setCustomAmount(e.target.value)}
                  className="w-24 py-1"
                />
                <GhostButton
                  className="py-1"
                  onClick={() => {
                    const amt = Number(customAmount);
                    if (amt > 0) {
                      logWater(amt);
                      setCustomAmount("");
                    }
                  }}
                >
                  Add
                </GhostButton>
              </div>
            </div>
          </div>

          <div className="flex items-end gap-1.5 mt-5 h-16">
            {week.map((d) => {
              const v = waterByDay.get(d) ?? 0;
              return (
                <div key={d} className="flex-1 flex flex-col items-center gap-1">
                  <div className="w-full rounded-t-sm" style={{ height: `${Math.max(4, (v / maxWaterDay) * 56)}px`, background: "var(--felix-accent)", opacity: 0.8 }} />
                  <span className="text-[0.55rem]" style={{ color: "var(--felix-text-muted)" }}>
                    {new Date(d + "T00:00:00").toLocaleDateString(undefined, { weekday: "narrow" })}
                  </span>
                </div>
              );
            })}
          </div>

          {todayWaterLogs.length > 0 && (
            <div className="flex flex-wrap gap-1.5 mt-3">
              {todayWaterLogs.map((w) => (
                <button key={w.id} onClick={() => removeWaterLog(w.id)} className="text-[0.65rem] px-2 py-0.5 rounded-full flex items-center gap-1" style={{ background: "var(--felix-surface-alt)", color: "var(--felix-text-muted)" }}>
                  {w.amountMl}ml <Trash2 size={9} />
                </button>
              ))}
            </div>
          )}

          <div className="flex items-center justify-between mt-4 pt-4" style={{ borderTop: "1px solid var(--felix-border)" }}>
            <label className="flex items-center gap-2 text-xs whitespace-nowrap shrink-0" style={{ color: "var(--felix-text-secondary)" }}>
              <input
                type="checkbox"
                className="lifeos-checkbox"
                checked={settings.waterReminderEnabled}
                onChange={(e) => updateSettings({ waterReminderEnabled: e.target.checked })}
              />
              <BellRing size={12} /> Remind me every
            </label>
            <TextInput
              type="number"
              value={settings.waterReminderIntervalMinutes}
              onChange={(e) => updateSettings({ waterReminderIntervalMinutes: Number(e.target.value) })}
              className="w-16 py-1 text-xs"
            />
          </div>
        </Card>

        <Card level={1} className="p-5">
          <div className="flex items-center justify-between mb-4">
            <div className="flex items-center gap-2">
              <Dumbbell size={16} color="var(--felix-accent)" />
              <span className="text-sm font-medium" style={{ color: "var(--felix-text-primary)" }}>Exercise</span>
            </div>
            <GhostButton onClick={() => setWorkoutModalOpen(true)} className="flex items-center gap-1 py-1 text-xs">
              <Plus size={12} /> Log
            </GhostButton>
          </div>

          <div className="text-xs mb-2" style={{ color: "var(--felix-text-muted)" }}>
            {weekExerciseTotal} / {settings.exerciseWeeklyGoalMinutes} min this week
          </div>
          <div className="h-1.5 rounded-full overflow-hidden mb-4" style={{ background: "var(--felix-border)" }}>
            <div
              className="h-full rounded-full"
              style={{
                width: `${Math.min(100, (weekExerciseTotal / Math.max(1, settings.exerciseWeeklyGoalMinutes)) * 100)}%`,
                background: "var(--felix-success)",
              }}
            />
          </div>

          {recentWorkouts.length === 0 ? (
            <EmptyState icon={Dumbbell} title="No workouts logged" subtitle="Even a short walk counts." />
          ) : (
            <div className="flex flex-col gap-1.5 max-h-48 overflow-y-auto lifeos-scroll">
              {recentWorkouts.map((w) => (
                <div key={w.id} className="flex items-center justify-between px-2.5 py-1.5 rounded-lg lifeos-surface-2">
                  <div className="min-w-0">
                    <div className="text-xs truncate" style={{ color: "var(--felix-text-primary)" }}>{w.category}</div>
                    <div className="text-[0.62rem]" style={{ color: "var(--felix-text-muted)" }}>
                      {w.loggedAt.slice(0, 10)} {w.durationMinutes ? `· ${w.durationMinutes} min` : ""}
                    </div>
                  </div>
                  <button onClick={() => removeWorkoutLog(w.id)}><Trash2 size={11} color="var(--felix-text-muted)" /></button>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {workoutModalOpen && (
        <Modal title="Log a workout" onClose={() => setWorkoutModalOpen(false)}>
          <div className="flex flex-col gap-3">
            <div>
              <FieldLabel>Category</FieldLabel>
              <Select value={workoutCategory} onChange={setWorkoutCategory} options={EXERCISE_CATEGORIES.map((c) => ({ value: c, label: c }))} />
            </div>
            <div>
              <FieldLabel>Duration (minutes)</FieldLabel>
              <TextInput type="number" value={workoutDuration} onChange={(e) => setWorkoutDuration(e.target.value)} />
            </div>
            <div>
              <FieldLabel>Notes</FieldLabel>
              <TextInput value={workoutNotes} onChange={(e) => setWorkoutNotes(e.target.value)} placeholder="Optional" />
            </div>
            <PrimaryButton onClick={saveWorkout} className="mt-1">Save</PrimaryButton>
          </div>
        </Modal>
      )}
    </div>
  );
}

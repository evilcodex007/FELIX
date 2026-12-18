import { useEffect, useMemo, useState } from "react";
import {
  Sparkles,
  Plus,
  CalendarClock,
  Flame,
  Droplet,
  Dumbbell,
  BellRing,
  ChevronRight,
  CheckCircle2,
} from "lucide-react";
import { useLifeOsStore } from "@/stores/lifeosStore";
import { useWindowStore } from "@/stores/windowStore";
import { Card, SectionHeader, EmptyState, ProgressRing, PriorityBadge } from "../shared/ui";
import type { LifeOsSectionId } from "../LifeOsModule";

function useClock() {
  const [now, setNow] = useState(new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(id);
  }, []);
  return now;
}

function greeting(hour: number): string {
  if (hour < 5) return "Still up?";
  if (hour < 12) return "Good morning";
  if (hour < 17) return "Good afternoon";
  if (hour < 21) return "Good evening";
  return "Winding down?";
}

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

export function DashboardSection({ onNavigate }: { onNavigate: (s: LifeOsSectionId) => void }) {
  const now = useClock();
  const today = isoDate(now);

  const tasks = useLifeOsStore((s) => s.tasks);
  const habits = useLifeOsStore((s) => s.habits);
  const habitLogs = useLifeOsStore((s) => s.habitLogs);
  const calendarEvents = useLifeOsStore((s) => s.calendarEvents);
  const waterLogs = useLifeOsStore((s) => s.waterLogs);
  const workoutLogs = useLifeOsStore((s) => s.workoutLogs);
  const skincareRoutines = useLifeOsStore((s) => s.skincareRoutines);
  const reminders = useLifeOsStore((s) => s.reminders);
  const settings = useLifeOsStore((s) => s.settings);
  const upsertTask = useLifeOsStore((s) => s.upsertTask);
  const openApp = useWindowStore((s) => s.open);

  const [quickAdd, setQuickAdd] = useState("");

  const tasksToday = useMemo(
    () => tasks.filter((t) => t.dueDate === today).sort((a, b) => (a.dueTime ?? "").localeCompare(b.dueTime ?? "")),
    [tasks, today],
  );
  const tasksTodayDone = tasksToday.filter((t) => t.completed).length;

  const eventsToday = useMemo(
    () =>
      calendarEvents
        .filter((e) => !e.recurringRule && e.startAt.slice(0, 10) === today)
        .sort((a, b) => a.startAt.localeCompare(b.startAt)),
    [calendarEvents, today],
  );

  const upcomingDeadlines = useMemo(
    () =>
      tasks
        .filter((t) => !t.completed && t.dueDate && t.dueDate > today)
        .sort((a, b) => (a.dueDate ?? "").localeCompare(b.dueDate ?? ""))
        .slice(0, 5),
    [tasks, today],
  );

  const activeHabits = useMemo(() => habits.filter((h) => !h.archived && !h.paused), [habits]);
  const habitsDoneToday = useMemo(
    () => new Set(habitLogs.filter((l) => l.loggedAt === today).map((l) => l.habitId)),
    [habitLogs, today],
  );

  const waterToday = useMemo(
    () => waterLogs.filter((w) => w.loggedAt.slice(0, 10) === today).reduce((sum, w) => sum + w.amountMl, 0),
    [waterLogs, today],
  );
  const exerciseToday = workoutLogs.some((w) => w.loggedAt.slice(0, 10) === today);
  const skincareToday = skincareRoutines.length > 0;

  const nextReminder = useMemo(() => {
    const upcoming = reminders
      .filter((r) => r.enabled && (r.nextFireAt || r.fireAt))
      .map((r) => ({ r, at: r.nextFireAt ?? r.fireAt ?? "" }))
      .filter((x) => x.at >= now.toISOString().slice(0, 16))
      .sort((a, b) => a.at.localeCompare(b.at));
    return upcoming[0]?.r ?? null;
  }, [reminders, now]);

  const weekStrip = useMemo(() => {
    const days: { label: string; date: string; active: boolean }[] = [];
    for (let i = -3; i <= 3; i++) {
      const d = new Date(now);
      d.setDate(d.getDate() + i);
      const iso = isoDate(d);
      days.push({ label: d.toLocaleDateString(undefined, { weekday: "narrow" }), date: iso, active: iso === today });
    }
    return days;
  }, [now, today]);

  async function handleQuickAdd() {
    const title = quickAdd.trim();
    if (!title) return;
    setQuickAdd("");
    await upsertTask({
      id: crypto.randomUUID(),
      title,
      description: null,
      dueDate: today,
      dueTime: null,
      priority: "medium",
      category: null,
      completed: false,
      completedAt: null,
      notes: null,
      recurringRule: null,
      reminderMinutesBefore: null,
      sortOrder: 0,
      createdAt: "",
      updatedAt: "",
      subtasks: [],
    });
  }

  return (
    <div className="grid gap-6" style={{ gridTemplateColumns: "1.7fr 1fr" }}>
      <div className="flex flex-col gap-6 min-w-0">
        <div>
          <div className="text-[0.7rem] font-semibold uppercase tracking-[0.14em]" style={{ color: "var(--felix-accent)" }}>
            {now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" })}
          </div>
          <h1
            className="text-3xl font-display mt-1"
            style={{ color: "var(--felix-text-primary)", fontFamily: "var(--felix-font-display)" }}
          >
            {greeting(now.getHours())}.
          </h1>
          <p className="text-sm mt-1" style={{ color: "var(--felix-text-secondary)" }}>
            {tasksToday.length === 0
              ? "Nothing urgent on the books today — a good day to get ahead."
              : `${tasksTodayDone} of ${tasksToday.length} tasks done today. Keep going.`}
          </p>
          <div className="flex items-center gap-2 mt-4">
            <input
              value={quickAdd}
              onChange={(e) => setQuickAdd(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleQuickAdd()}
              placeholder="Quick-add a task for today…"
              className="flex-1 px-3.5 py-2.5 rounded-xl text-sm outline-none"
              style={{ background: "var(--felix-surface-alt)", border: "1px solid var(--felix-border)", color: "var(--felix-text-primary)" }}
            />
            <button
              onClick={handleQuickAdd}
              className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0 hover:brightness-110"
              style={{ background: "var(--felix-primary)", color: "var(--felix-text-primary)" }}
              aria-label="Add task"
            >
              <Plus size={18} />
            </button>
          </div>
          <div className="flex gap-1.5 mt-4">
            {weekStrip.map((d) => (
              <div
                key={d.date}
                className="w-8 h-8 rounded-lg flex items-center justify-center text-[0.65rem] font-medium"
                style={
                  d.active
                    ? { background: "var(--felix-primary)", color: "var(--felix-text-primary)" }
                    : { background: "var(--felix-surface-alt)", color: "var(--felix-text-muted)" }
                }
              >
                {d.label}
              </div>
            ))}
          </div>
        </div>

        <Card level={1} className="p-5">
          <SectionHeader
            eyebrow="Today"
            title="Your schedule"
            action={
              <button onClick={() => onNavigate("calendar")} className="text-xs flex items-center gap-1" style={{ color: "var(--felix-accent)" }}>
                Full calendar <ChevronRight size={13} />
              </button>
            }
          />
          <div className="mt-4 flex flex-col gap-2">
            {tasksToday.length === 0 && eventsToday.length === 0 ? (
              <EmptyState icon={CalendarClock} title="A blank page today" subtitle="Add a task or event and it'll show up here." />
            ) : (
              <>
                {eventsToday.map((e) => (
                  <div key={e.id} className="flex items-center gap-3 px-3 py-2.5 rounded-xl lifeos-surface-2">
                    <div className="text-xs font-semibold tabular-nums w-14" style={{ color: "var(--felix-accent)" }}>
                      {e.allDay ? "All day" : e.startAt.slice(11, 16)}
                    </div>
                    <div className="text-sm flex-1 min-w-0 truncate" style={{ color: "var(--felix-text-primary)" }}>
                      {e.title}
                    </div>
                  </div>
                ))}
                {tasksToday.map((t) => (
                  <div key={t.id} className="flex items-center gap-3 px-3 py-2.5 rounded-xl lifeos-surface-2">
                    <CheckCircle2
                      size={16}
                      color={t.completed ? "var(--felix-success)" : "var(--felix-text-muted)"}
                      fill={t.completed ? "var(--felix-success)" : "none"}
                    />
                    <div
                      className="text-sm flex-1 min-w-0 truncate"
                      style={{
                        color: t.completed ? "var(--felix-text-muted)" : "var(--felix-text-primary)",
                        textDecoration: t.completed ? "line-through" : "none",
                      }}
                    >
                      {t.title}
                    </div>
                    <PriorityBadge priority={t.priority} />
                  </div>
                ))}
              </>
            )}
          </div>
        </Card>

        <Card level={1} className="p-5">
          <SectionHeader
            eyebrow="Coming up"
            title="Upcoming deadlines"
            action={
              <button onClick={() => onNavigate("tasks")} className="text-xs flex items-center gap-1" style={{ color: "var(--felix-accent)" }}>
                All tasks <ChevronRight size={13} />
              </button>
            }
          />
          <div className="mt-4 flex flex-col gap-2">
            {upcomingDeadlines.length === 0 ? (
              <EmptyState icon={CheckCircle2} title="Nothing looming" subtitle="Your upcoming week is clear." />
            ) : (
              upcomingDeadlines.map((t) => (
                <div key={t.id} className="flex items-center justify-between px-3 py-2.5 rounded-xl lifeos-surface-2">
                  <span className="text-sm truncate" style={{ color: "var(--felix-text-primary)" }}>{t.title}</span>
                  <span className="text-xs flex-shrink-0 ml-3" style={{ color: "var(--felix-text-muted)" }}>
                    {new Date(t.dueDate! + "T00:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                  </span>
                </div>
              ))
            )}
          </div>
        </Card>
      </div>

      <div className="flex flex-col gap-6 min-w-0">
        <button
          onClick={() => openApp("felix-ai")}
          className="lifeos-surface-2 lifeos-glow rounded-2xl p-5 text-left transition-transform hover:scale-[1.015] active:scale-[0.99]"
        >
          <div className="flex items-center gap-2 mb-1.5">
            <Sparkles size={16} color="var(--felix-accent)" />
            <span className="text-sm font-medium" style={{ color: "var(--felix-text-primary)" }}>Ask FELIX</span>
          </div>
          <p className="text-xs" style={{ color: "var(--felix-text-muted)" }}>
            "What do I have planned today?" · "How productive was my week?"
          </p>
        </button>

        <Card level={1} className="p-5">
          <SectionHeader eyebrow="Habits" title="Today's streaks" />
          <div className="mt-4 flex flex-col gap-2.5">
            {activeHabits.length === 0 ? (
              <EmptyState icon={Flame} title="No habits yet" subtitle="Add one to start building a streak." />
            ) : (
              activeHabits.slice(0, 5).map((h) => {
                const done = habitsDoneToday.has(h.id);
                return (
                  <div key={h.id} className="flex items-center gap-3">
                    <div
                      className="w-7 h-7 rounded-lg flex items-center justify-center flex-shrink-0"
                      style={{ background: done ? "var(--felix-success)" : "var(--felix-surface-alt)" }}
                    >
                      <Flame size={13} color={done ? "white" : "var(--felix-text-muted)"} />
                    </div>
                    <span className="text-sm flex-1 truncate" style={{ color: "var(--felix-text-primary)" }}>{h.name}</span>
                  </div>
                );
              })
            )}
          </div>
          {activeHabits.length > 0 && (
            <button onClick={() => onNavigate("habits")} className="text-xs mt-3 flex items-center gap-1" style={{ color: "var(--felix-accent)" }}>
              View all habits <ChevronRight size={12} />
            </button>
          )}
        </Card>

        <Card level={1} className="p-5">
          <SectionHeader eyebrow="Wellness" title="Today's status" />
          <div className="mt-4 flex flex-col gap-3">
            <div className="flex items-center gap-3">
              <ProgressRing
                progress={settings.waterDailyTargetMl > 0 ? waterToday / settings.waterDailyTargetMl : 0}
                size={36}
                strokeWidth={4}
              />
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-1.5 text-sm" style={{ color: "var(--felix-text-primary)" }}>
                  <Droplet size={13} color="var(--felix-accent)" /> {waterToday} / {settings.waterDailyTargetMl} ml
                </div>
              </div>
            </div>
            <div className="flex items-center gap-3">
              <div
                className="w-9 h-9 rounded-full flex items-center justify-center flex-shrink-0"
                style={{ background: exerciseToday ? "var(--felix-success)" : "var(--felix-surface-alt)" }}
              >
                <Dumbbell size={15} color={exerciseToday ? "white" : "var(--felix-text-muted)"} />
              </div>
              <span className="text-sm" style={{ color: "var(--felix-text-primary)" }}>
                {exerciseToday ? "Moved today" : "No workout logged yet"}
              </span>
            </div>
          </div>
          <button onClick={() => onNavigate("wellness")} className="text-xs mt-3 flex items-center gap-1" style={{ color: "var(--felix-accent)" }}>
            Open wellness <ChevronRight size={12} />
          </button>
        </Card>

        <Card level={1} className="p-5">
          <SectionHeader eyebrow="Next up" title="Reminder" />
          <div className="mt-4">
            {nextReminder ? (
              <div className="flex items-center gap-3">
                <BellRing size={16} color="var(--felix-accent)" />
                <div className="min-w-0">
                  <div className="text-sm truncate" style={{ color: "var(--felix-text-primary)" }}>{nextReminder.label}</div>
                  <div className="text-xs" style={{ color: "var(--felix-text-muted)" }}>
                    {(nextReminder.nextFireAt ?? nextReminder.fireAt ?? "").replace("T", " ").slice(0, 16)}
                  </div>
                </div>
              </div>
            ) : (
              <EmptyState icon={BellRing} title="No reminders scheduled" />
            )}
          </div>
        </Card>

        {skincareToday && (
          <button
            onClick={() => onNavigate("skincare")}
            className="lifeos-surface-1 rounded-2xl p-4 text-left text-xs flex items-center justify-between"
            style={{ color: "var(--felix-text-secondary)" }}
          >
            Skincare routines <ChevronRight size={14} />
          </button>
        )}
      </div>
    </div>
  );
}

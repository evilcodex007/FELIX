import { useEffect, useMemo, useRef, useState } from "react";
import { Plus, GraduationCap, Play, Pause, RotateCcw, Trash2, BookOpen, CheckSquare } from "lucide-react";
import { useLifeOsStore } from "@/stores/lifeosStore";
import type { AssignmentRecord, StudySubjectRecord, StudyTopicRecord } from "@/services/lifeos";
import { emitCompanionReaction } from "@/services/companionBridge";
import { Card, SectionHeader, EmptyState, Modal, FieldLabel, TextInput, Select, PrimaryButton, GhostButton, Chip } from "../shared/ui";

type PomodoroPhase = "focus" | "short_break" | "long_break";

function emptySubject(): StudySubjectRecord {
  return { id: crypto.randomUUID(), name: "", color: null, examDate: null, archived: false, sortOrder: 0, topics: [] };
}
function emptyAssignment(): AssignmentRecord {
  return { id: crypto.randomUUID(), subjectId: null, title: "", description: null, dueDate: null, status: "pending", createdAt: "" };
}

export function StudySection() {
  const subjects = useLifeOsStore((s) => s.studySubjects);
  const assignments = useLifeOsStore((s) => s.assignments);
  const studySessions = useLifeOsStore((s) => s.studySessions);
  const settings = useLifeOsStore((s) => s.settings);
  const upsertSubject = useLifeOsStore((s) => s.upsertStudySubject);
  const removeSubject = useLifeOsStore((s) => s.removeStudySubject);
  const upsertAssignment = useLifeOsStore((s) => s.upsertAssignment);
  const removeAssignment = useLifeOsStore((s) => s.removeAssignment);
  const logStudySession = useLifeOsStore((s) => s.logStudySession);

  const [editingSubject, setEditingSubject] = useState<StudySubjectRecord | null>(null);
  const [editingAssignment, setEditingAssignment] = useState<AssignmentRecord | null>(null);
  const [activeSubjectId, setActiveSubjectId] = useState<string | null>(null);

  const active = subjects.filter((s) => !s.archived);

  const subjectsNeedingAttention = useMemo(() => {
    return [...active]
      .map((s) => {
        const total = s.topics.length;
        const done = s.topics.filter((t) => t.completed).length;
        const pct = total > 0 ? done / total : 0;
        return { subject: s, pct };
      })
      .sort((a, b) => a.pct - b.pct)
      .slice(0, 3);
  }, [active]);

  async function toggleTopic(subject: StudySubjectRecord, topic: StudyTopicRecord) {
    await upsertSubject({
      ...subject,
      topics: subject.topics.map((t) => (t.id === topic.id ? { ...t, completed: !t.completed } : t)),
    });
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <SectionHeader eyebrow="Focus & progress" title="Study Planner" />
        <div className="flex gap-2">
          <GhostButton onClick={() => setEditingAssignment(emptyAssignment())} className="flex items-center gap-1.5">
            <Plus size={13} /> Assignment
          </GhostButton>
          <PrimaryButton onClick={() => setEditingSubject(emptySubject())} className="flex items-center gap-1.5">
            <Plus size={13} /> Subject
          </PrimaryButton>
        </div>
      </div>

      <div className="grid gap-6" style={{ gridTemplateColumns: "1.6fr 1fr" }}>
        <div className="flex flex-col gap-5 min-w-0">
          {subjectsNeedingAttention.length > 0 && subjectsNeedingAttention[0].pct < 1 && (
            <Card level={2} className="p-4">
              <div className="text-xs font-semibold mb-2" style={{ color: "var(--felix-accent)" }}>Needs attention</div>
              <div className="flex gap-2 flex-wrap">
                {subjectsNeedingAttention.map(({ subject, pct }) => (
                  <Chip key={subject.id}>{subject.name} · {Math.round(pct * 100)}%</Chip>
                ))}
              </div>
            </Card>
          )}

          {active.length === 0 ? (
            <Card level={1} className="p-3">
              <EmptyState icon={GraduationCap} title="No subjects yet" subtitle="Add a subject to start tracking topics and sessions." />
            </Card>
          ) : (
            active.map((subject) => {
              const done = subject.topics.filter((t) => t.completed).length;
              const pct = subject.topics.length > 0 ? done / subject.topics.length : 0;
              return (
                <Card key={subject.id} level={1} className="p-4">
                  <div className="flex items-center justify-between">
                    <button onClick={() => setEditingSubject(subject)} className="text-left">
                      <div className="text-sm font-medium" style={{ color: "var(--felix-text-primary)" }}>{subject.name}</div>
                      {subject.examDate && (
                        <div className="text-[0.65rem]" style={{ color: "var(--felix-text-muted)" }}>
                          Exam: {new Date(subject.examDate + "T00:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" })}
                        </div>
                      )}
                    </button>
                    <button
                      onClick={() => setActiveSubjectId(subject.id)}
                      className="text-[0.68rem] px-2.5 py-1 rounded-lg"
                      style={{ background: "var(--felix-surface-alt)", color: "var(--felix-accent)" }}
                    >
                      Focus on this
                    </button>
                  </div>
                  <div className="h-1.5 rounded-full overflow-hidden mt-3" style={{ background: "var(--felix-border)" }}>
                    <div className="h-full rounded-full" style={{ width: `${pct * 100}%`, background: "var(--felix-accent)" }} />
                  </div>
                  <div className="flex flex-col gap-1 mt-3">
                    {subject.topics.slice(0, 5).map((topic) => (
                      <label key={topic.id} className="flex items-center gap-2 text-xs cursor-pointer">
                        <input type="checkbox" className="lifeos-checkbox" checked={topic.completed} onChange={() => toggleTopic(subject, topic)} />
                        <span style={{ color: topic.completed ? "var(--felix-text-muted)" : "var(--felix-text-secondary)", textDecoration: topic.completed ? "line-through" : "none" }}>
                          {topic.title}
                        </span>
                      </label>
                    ))}
                    {subject.topics.length > 5 && (
                      <span className="text-[0.62rem]" style={{ color: "var(--felix-text-muted)" }}>+{subject.topics.length - 5} more topics</span>
                    )}
                  </div>
                </Card>
              );
            })
          )}

          <Card level={1} className="p-4">
            <SectionHeader eyebrow="Due work" title="Assignments" />
            <div className="flex flex-col gap-2 mt-3">
              {assignments.length === 0 ? (
                <EmptyState icon={CheckSquare} title="No assignments tracked" />
              ) : (
                assignments.map((a) => (
                  <button key={a.id} onClick={() => setEditingAssignment(a)} className="flex items-center justify-between px-3 py-2 rounded-lg lifeos-surface-2 text-left">
                    <span className="text-sm truncate" style={{ color: "var(--felix-text-primary)" }}>{a.title}</span>
                    <div className="flex items-center gap-2 flex-shrink-0 ml-2">
                      {a.dueDate && <span className="text-[0.65rem]" style={{ color: "var(--felix-text-muted)" }}>{a.dueDate}</span>}
                      <Chip color={a.status === "graded" ? "var(--felix-success)" : a.status === "submitted" ? "var(--felix-accent)" : undefined}>{a.status}</Chip>
                    </div>
                  </button>
                ))
              )}
            </div>
          </Card>
        </div>

        <div className="flex flex-col gap-5">
          <PomodoroTimer
            settings={settings}
            activeSubjectId={activeSubjectId}
            subjects={active}
            onLogSession={logStudySession}
          />
          <Card level={1} className="p-4">
            <SectionHeader eyebrow="History" title="Recent sessions" />
            <div className="flex flex-col gap-1.5 mt-3 max-h-56 overflow-y-auto lifeos-scroll">
              {studySessions.length === 0 ? (
                <div className="text-xs italic" style={{ color: "var(--felix-text-muted)" }}>No study sessions logged yet.</div>
              ) : (
                studySessions.slice(0, 10).map((session) => {
                  const subject = subjects.find((s) => s.id === session.subjectId);
                  return (
                    <div key={session.id} className="flex items-center justify-between text-xs px-2 py-1.5 rounded-lg lifeos-surface-2">
                      <span className="flex items-center gap-1.5" style={{ color: "var(--felix-text-secondary)" }}>
                        <BookOpen size={11} /> {subject?.name ?? "General"}
                      </span>
                      <span style={{ color: "var(--felix-text-muted)" }}>{session.durationMinutes} min</span>
                    </div>
                  );
                })
              )}
            </div>
          </Card>
        </div>
      </div>

      {editingSubject && (
        <SubjectModal
          subject={editingSubject}
          onClose={() => setEditingSubject(null)}
          onSave={async (s) => {
            await upsertSubject(s);
            setEditingSubject(null);
          }}
          onDelete={
            subjects.some((s) => s.id === editingSubject.id)
              ? async () => {
                  await removeSubject(editingSubject.id);
                  setEditingSubject(null);
                }
              : undefined
          }
        />
      )}

      {editingAssignment && (
        <AssignmentModal
          assignment={editingAssignment}
          subjects={active}
          onClose={() => setEditingAssignment(null)}
          onSave={async (a) => {
            await upsertAssignment(a);
            setEditingAssignment(null);
          }}
          onDelete={
            assignments.some((a) => a.id === editingAssignment.id)
              ? async () => {
                  await removeAssignment(editingAssignment.id);
                  setEditingAssignment(null);
                }
              : undefined
          }
        />
      )}
    </div>
  );
}

function PomodoroTimer({
  settings,
  activeSubjectId,
  subjects,
  onLogSession,
}: {
  settings: { pomodoroFocusMinutes: number; pomodoroShortBreakMinutes: number; pomodoroLongBreakMinutes: number; pomodoroSessionsBeforeLongBreak: number };
  activeSubjectId: string | null;
  subjects: StudySubjectRecord[];
  onLogSession: (subjectId: string | null, topicId: string | null, sessionType: string, durationMinutes: number, notes: string | null) => Promise<void>;
}) {
  const [phase, setPhase] = useState<PomodoroPhase>("focus");
  const [secondsLeft, setSecondsLeft] = useState(settings.pomodoroFocusMinutes * 60);
  const [running, setRunning] = useState(false);
  const [completedFocusCount, setCompletedFocusCount] = useState(0);
  const intervalRef = useRef<number | null>(null);

  const phaseDuration = (p: PomodoroPhase) =>
    p === "focus" ? settings.pomodoroFocusMinutes * 60 : p === "short_break" ? settings.pomodoroShortBreakMinutes * 60 : settings.pomodoroLongBreakMinutes * 60;

  useEffect(() => {
    setSecondsLeft(phaseDuration(phase));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [phase, settings.pomodoroFocusMinutes, settings.pomodoroShortBreakMinutes, settings.pomodoroLongBreakMinutes]);

  useEffect(() => {
    if (!running) return;
    intervalRef.current = window.setInterval(() => {
      setSecondsLeft((s) => {
        if (s <= 1) {
          handlePhaseComplete();
          return 0;
        }
        return s - 1;
      });
    }, 1000);
    return () => {
      if (intervalRef.current) window.clearInterval(intervalRef.current);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [running, phase]);

  // Felix reacts to an actual focus session running, not just the Study
  // module being open — his reaction system is otherwise one-shot (it
  // auto-reverts to idle after 1.6s, see CompanionApp.tsx/RoomFelix2D.tsx),
  // so this re-emits "studying" on an interval shorter than that window for
  // as long as a focus session is actually counting down. Pausing, resetting
  // or finishing the session just stops the re-emits, and the last one
  // expires back to idle (or to the "celebrating" one-shot below) on its own
  // — no explicit idle emit here, so it can never race with that one-shot.
  useEffect(() => {
    if (!running || phase !== "focus") return;
    emitCompanionReaction("studying").catch(() => {});
    const id = window.setInterval(() => {
      emitCompanionReaction("studying").catch(() => {});
    }, 1400);
    return () => window.clearInterval(id);
  }, [running, phase]);

  function handlePhaseComplete() {
    setRunning(false);
    if (phase === "focus") {
      const nextCount = completedFocusCount + 1;
      setCompletedFocusCount(nextCount);
      onLogSession(activeSubjectId, null, "pomodoro", settings.pomodoroFocusMinutes, null);
      void emitCompanionReaction("celebrating");
      setPhase(nextCount % settings.pomodoroSessionsBeforeLongBreak === 0 ? "long_break" : "short_break");
    } else {
      setPhase("focus");
    }
  }

  function reset() {
    setRunning(false);
    setSecondsLeft(phaseDuration(phase));
  }

  const mm = String(Math.floor(secondsLeft / 60)).padStart(2, "0");
  const ss = String(secondsLeft % 60).padStart(2, "0");
  const total = phaseDuration(phase);
  const progress = total > 0 ? 1 - secondsLeft / total : 0;
  const subjectName = subjects.find((s) => s.id === activeSubjectId)?.name;

  return (
    <Card level={2} className="p-5 flex flex-col items-center">
      <div className="text-[0.68rem] uppercase tracking-wide font-semibold mb-3" style={{ color: phase === "focus" ? "var(--felix-accent)" : "var(--felix-success)" }}>
        {phase === "focus" ? "Focus" : phase === "short_break" ? "Short break" : "Long break"}
        {subjectName && phase === "focus" ? ` · ${subjectName}` : ""}
      </div>
      <div className="relative w-36 h-36 flex items-center justify-center">
        <svg width={144} height={144} className="-rotate-90 absolute">
          <circle cx={72} cy={72} r={64} fill="none" stroke="var(--felix-border)" strokeWidth={8} />
          <circle
            cx={72}
            cy={72}
            r={64}
            fill="none"
            stroke="var(--felix-accent)"
            strokeWidth={8}
            strokeLinecap="round"
            strokeDasharray={2 * Math.PI * 64}
            strokeDashoffset={2 * Math.PI * 64 * (1 - progress)}
            style={{ transition: "stroke-dashoffset 1s linear" }}
          />
        </svg>
        <div className="text-3xl font-display tabular-nums" style={{ color: "var(--felix-text-primary)", fontFamily: "var(--felix-font-display)" }}>
          {mm}:{ss}
        </div>
      </div>
      <div className="flex items-center gap-2 mt-4">
        <button
          onClick={() => setRunning((r) => !r)}
          className="w-11 h-11 rounded-full flex items-center justify-center"
          style={{ background: "var(--felix-primary)", color: "white" }}
        >
          {running ? <Pause size={16} /> : <Play size={16} />}
        </button>
        <button onClick={reset} className="w-9 h-9 rounded-full flex items-center justify-center" style={{ background: "var(--felix-surface-alt)" }}>
          <RotateCcw size={13} color="var(--felix-text-secondary)" />
        </button>
      </div>
      <div className="text-[0.62rem] mt-3" style={{ color: "var(--felix-text-muted)" }}>
        {completedFocusCount} focus session{completedFocusCount === 1 ? "" : "s"} today
      </div>
    </Card>
  );
}

function SubjectModal({
  subject,
  onClose,
  onSave,
  onDelete,
}: {
  subject: StudySubjectRecord;
  onClose: () => void;
  onSave: (s: StudySubjectRecord) => void;
  onDelete?: () => void;
}) {
  const [draft, setDraft] = useState<StudySubjectRecord>(subject);
  const [newTopic, setNewTopic] = useState("");

  function addTopic() {
    if (!newTopic.trim()) return;
    const topic: StudyTopicRecord = { id: crypto.randomUUID(), subjectId: draft.id, title: newTopic.trim(), completed: false, sortOrder: draft.topics.length };
    setDraft({ ...draft, topics: [...draft.topics, topic] });
    setNewTopic("");
  }

  return (
    <Modal title={subject.name ? "Edit subject" : "New subject"} onClose={onClose} width="max-w-lg">
      <div className="flex flex-col gap-3">
        <div>
          <FieldLabel>Subject name</FieldLabel>
          <TextInput autoFocus value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} placeholder="DSA, OOPS, DBMS…" />
        </div>
        <div>
          <FieldLabel>Exam date (optional)</FieldLabel>
          <TextInput type="date" value={draft.examDate ?? ""} onChange={(e) => setDraft({ ...draft, examDate: e.target.value || null })} />
        </div>
        <div>
          <FieldLabel>Topics</FieldLabel>
          <div className="flex flex-col gap-1.5">
            {draft.topics.map((t) => (
              <div key={t.id} className="flex items-center justify-between text-xs px-2 py-1.5 rounded-lg lifeos-surface-2">
                <span style={{ color: "var(--felix-text-primary)" }}>{t.title}</span>
                <button onClick={() => setDraft({ ...draft, topics: draft.topics.filter((x) => x.id !== t.id) })}>
                  <Trash2 size={11} color="var(--felix-text-muted)" />
                </button>
              </div>
            ))}
          </div>
          <div className="flex items-center gap-2 mt-2">
            <TextInput value={newTopic} onChange={(e) => setNewTopic(e.target.value)} onKeyDown={(e) => e.key === "Enter" && addTopic()} placeholder="Add a topic…" />
            <GhostButton onClick={addTopic}>Add</GhostButton>
          </div>
        </div>
        <div className="flex items-center justify-between mt-2">
          {onDelete ? (
            <GhostButton onClick={onDelete} className="flex items-center gap-1.5" style={{ color: "var(--felix-danger)" }}>
              <Trash2 size={13} /> Delete
            </GhostButton>
          ) : (
            <span />
          )}
          <PrimaryButton onClick={() => onSave(draft)} disabled={!draft.name.trim()}>Save subject</PrimaryButton>
        </div>
      </div>
    </Modal>
  );
}

function AssignmentModal({
  assignment,
  subjects,
  onClose,
  onSave,
  onDelete,
}: {
  assignment: AssignmentRecord;
  subjects: StudySubjectRecord[];
  onClose: () => void;
  onSave: (a: AssignmentRecord) => void;
  onDelete?: () => void;
}) {
  const [draft, setDraft] = useState<AssignmentRecord>(assignment);
  return (
    <Modal title={assignment.title ? "Edit assignment" : "New assignment"} onClose={onClose}>
      <div className="flex flex-col gap-3">
        <div>
          <FieldLabel>Title</FieldLabel>
          <TextInput autoFocus value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <FieldLabel>Subject</FieldLabel>
            <Select value={draft.subjectId ?? ""} onChange={(v) => setDraft({ ...draft, subjectId: v || null })} options={[{ value: "", label: "None" }, ...subjects.map((s) => ({ value: s.id, label: s.name }))]} />
          </div>
          <div>
            <FieldLabel>Due date</FieldLabel>
            <TextInput type="date" value={draft.dueDate ?? ""} onChange={(e) => setDraft({ ...draft, dueDate: e.target.value || null })} />
          </div>
        </div>
        <div>
          <FieldLabel>Status</FieldLabel>
          <Select
            value={draft.status}
            onChange={(v) => setDraft({ ...draft, status: v })}
            options={[{ value: "pending", label: "Pending" }, { value: "submitted", label: "Submitted" }, { value: "graded", label: "Graded" }]}
          />
        </div>
        <div className="flex items-center justify-between mt-2">
          {onDelete ? (
            <GhostButton onClick={onDelete} className="flex items-center gap-1.5" style={{ color: "var(--felix-danger)" }}>
              <Trash2 size={13} /> Delete
            </GhostButton>
          ) : (
            <span />
          )}
          <PrimaryButton onClick={() => onSave(draft)} disabled={!draft.title.trim()}>Save</PrimaryButton>
        </div>
      </div>
    </Modal>
  );
}

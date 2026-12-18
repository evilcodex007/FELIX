import { useMemo, useState } from "react";
import { Plus, Trash2, GripVertical, CheckSquare, ChevronDown, ChevronUp } from "lucide-react";
import { useLifeOsStore } from "@/stores/lifeosStore";
import { TASK_CATEGORIES, type TaskRecord, type SubtaskRecord } from "@/services/lifeos";
import {
  Card,
  SectionHeader,
  SegmentedControl,
  Chip,
  EmptyState,
  Modal,
  FieldLabel,
  TextInput,
  TextArea,
  Select,
  PrimaryButton,
  GhostButton,
  PriorityBadge,
} from "../shared/ui";

type ViewFilter = "all" | "today" | "upcoming" | "overdue" | "completed";
const PRIORITIES = ["urgent", "high", "medium", "low"];

function isoToday(): string {
  return new Date().toISOString().slice(0, 10);
}

function emptyTask(): TaskRecord {
  return {
    id: crypto.randomUUID(),
    title: "",
    description: null,
    dueDate: null,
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
  };
}

export function TasksSection() {
  const tasks = useLifeOsStore((s) => s.tasks);
  const upsertTask = useLifeOsStore((s) => s.upsertTask);
  const removeTask = useLifeOsStore((s) => s.removeTask);

  const [view, setView] = useState<ViewFilter>("all");
  const [categoryFilter, setCategoryFilter] = useState<string | null>(null);
  const [priorityFilter, setPriorityFilter] = useState<string | null>(null);
  const [sortBy, setSortBy] = useState<"manual" | "priority" | "category">("manual");
  const [editing, setEditing] = useState<TaskRecord | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [dragId, setDragId] = useState<string | null>(null);

  const today = isoToday();

  const filtered = useMemo(() => {
    let list = tasks;
    if (view === "today") list = list.filter((t) => t.dueDate === today);
    else if (view === "upcoming") list = list.filter((t) => !t.completed && t.dueDate && t.dueDate > today);
    else if (view === "overdue") list = list.filter((t) => !t.completed && t.dueDate && t.dueDate < today);
    else if (view === "completed") list = list.filter((t) => t.completed);
    else list = list.filter((t) => !t.completed);

    if (categoryFilter) list = list.filter((t) => t.category === categoryFilter);
    if (priorityFilter) list = list.filter((t) => t.priority === priorityFilter);

    list = [...list];
    if (sortBy === "priority") {
      list.sort((a, b) => PRIORITIES.indexOf(a.priority) - PRIORITIES.indexOf(b.priority));
    } else if (sortBy === "category") {
      list.sort((a, b) => (a.category ?? "").localeCompare(b.category ?? ""));
    } else {
      list.sort((a, b) => a.sortOrder - b.sortOrder || a.createdAt.localeCompare(b.createdAt));
    }
    return list;
  }, [tasks, view, categoryFilter, priorityFilter, sortBy, today]);

  async function toggleComplete(task: TaskRecord) {
    await upsertTask({
      ...task,
      completed: !task.completed,
      completedAt: !task.completed ? new Date().toISOString() : null,
    });
  }

  function toggleSelect(id: string) {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  async function bulkComplete() {
    const ids = Array.from(selected);
    await Promise.all(
      ids.map((id) => {
        const t = tasks.find((x) => x.id === id);
        if (!t) return Promise.resolve();
        return upsertTask({ ...t, completed: true, completedAt: new Date().toISOString() });
      }),
    );
    setSelected(new Set());
  }

  function onDrop(targetId: string) {
    if (!dragId || dragId === targetId) return;
    const from = filtered.findIndex((t) => t.id === dragId);
    const to = filtered.findIndex((t) => t.id === targetId);
    if (from === -1 || to === -1) return;
    const reordered = [...filtered];
    const [moved] = reordered.splice(from, 1);
    reordered.splice(to, 0, moved);
    reordered.forEach((t, i) => {
      if (t.sortOrder !== i) upsertTask({ ...t, sortOrder: i });
    });
    setDragId(null);
  }

  return (
    <div className="flex flex-col gap-5">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <SectionHeader eyebrow="Get it done" title="Tasks" />
        <PrimaryButton onClick={() => setEditing(emptyTask())} className="flex items-center gap-1.5">
          <Plus size={14} /> New task
        </PrimaryButton>
      </div>

      <div className="flex items-center justify-between flex-wrap gap-3">
        <SegmentedControl
          value={view}
          onChange={setView}
          options={[
            { value: "all", label: "All" },
            { value: "today", label: "Today" },
            { value: "upcoming", label: "Upcoming" },
            { value: "overdue", label: "Overdue" },
            { value: "completed", label: "Completed" },
          ]}
        />
        <div className="flex items-center gap-2">
          <Select value={sortBy} onChange={(v) => setSortBy(v as typeof sortBy)} options={[
            { value: "manual", label: "Sort: Manual" },
            { value: "priority", label: "Sort: Priority" },
            { value: "category", label: "Sort: Category" },
          ]} className="w-auto" />
        </div>
      </div>

      <div className="flex items-center gap-2 flex-wrap">
        {TASK_CATEGORIES.map((c) => (
          <Chip key={c} active={categoryFilter === c} onClick={() => setCategoryFilter(categoryFilter === c ? null : c)}>
            {c}
          </Chip>
        ))}
        <div className="w-px h-4" style={{ background: "var(--felix-border)" }} />
        {PRIORITIES.map((p) => (
          <Chip key={p} active={priorityFilter === p} onClick={() => setPriorityFilter(priorityFilter === p ? null : p)}>
            {p}
          </Chip>
        ))}
      </div>

      {selected.size > 0 && (
        <div className="flex items-center gap-3 lifeos-surface-2 rounded-xl px-4 py-2.5">
          <span className="text-xs" style={{ color: "var(--felix-text-secondary)" }}>{selected.size} selected</span>
          <GhostButton onClick={bulkComplete} className="flex items-center gap-1.5 text-xs py-1">
            <CheckSquare size={12} /> Complete selected
          </GhostButton>
          <GhostButton onClick={() => setSelected(new Set())} className="text-xs py-1">Clear</GhostButton>
        </div>
      )}

      <Card level={1} className="p-3">
        {filtered.length === 0 ? (
          <EmptyState icon={CheckSquare} title="Nothing here" subtitle="Enjoy the quiet, or add something new." />
        ) : (
          <div className="flex flex-col divide-y" style={{ borderColor: "var(--felix-border)" }}>
            {filtered.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                selected={selected.has(task.id)}
                onToggleSelect={() => toggleSelect(task.id)}
                onToggleComplete={() => toggleComplete(task)}
                onEdit={() => setEditing(task)}
                draggable={sortBy === "manual"}
                onDragStart={() => setDragId(task.id)}
                onDrop={() => onDrop(task.id)}
              />
            ))}
          </div>
        )}
      </Card>

      {editing && (
        <TaskModal
          task={editing}
          onClose={() => setEditing(null)}
          onSave={async (t) => {
            await upsertTask(t);
            setEditing(null);
          }}
          onDelete={
            editing.createdAt
              ? async () => {
                  await removeTask(editing.id);
                  setEditing(null);
                }
              : undefined
          }
        />
      )}
    </div>
  );
}

function TaskRow({
  task,
  selected,
  onToggleSelect,
  onToggleComplete,
  onEdit,
  draggable,
  onDragStart,
  onDrop,
}: {
  task: TaskRecord;
  selected: boolean;
  onToggleSelect: () => void;
  onToggleComplete: () => void;
  onEdit: () => void;
  draggable: boolean;
  onDragStart: () => void;
  onDrop: () => void;
}) {
  const subtaskDone = task.subtasks.filter((s) => s.completed).length;
  return (
    <div
      className="flex items-center gap-3 py-2.5 px-2 group"
      draggable={draggable}
      onDragStart={onDragStart}
      onDragOver={(e) => draggable && e.preventDefault()}
      onDrop={onDrop}
    >
      {draggable && <GripVertical size={14} className="opacity-0 group-hover:opacity-40 flex-shrink-0 cursor-grab" color="var(--felix-text-muted)" />}
      <input type="checkbox" className="lifeos-checkbox" checked={selected} onChange={onToggleSelect} />
      <input
        type="checkbox"
        className="lifeos-checkbox"
        checked={task.completed}
        onChange={onToggleComplete}
        style={{ borderColor: "var(--felix-accent)" }}
      />
      <button onClick={onEdit} className="flex-1 min-w-0 text-left">
        <div
          className="text-sm truncate"
          style={{
            color: task.completed ? "var(--felix-text-muted)" : "var(--felix-text-primary)",
            textDecoration: task.completed ? "line-through" : "none",
          }}
        >
          {task.title}
        </div>
        <div className="flex items-center gap-2 mt-0.5">
          {task.dueDate && (
            <span className="text-[0.65rem]" style={{ color: "var(--felix-text-muted)" }}>
              {new Date(task.dueDate + "T00:00:00").toLocaleDateString(undefined, { month: "short", day: "numeric" })}
              {task.dueTime ? ` · ${task.dueTime}` : ""}
            </span>
          )}
          {task.category && <Chip>{task.category}</Chip>}
          {task.subtasks.length > 0 && (
            <span className="text-[0.65rem]" style={{ color: "var(--felix-text-muted)" }}>
              {subtaskDone}/{task.subtasks.length} subtasks
            </span>
          )}
          {task.recurringRule && <span className="text-[0.65rem]" style={{ color: "var(--felix-accent)" }}>↻ repeats</span>}
        </div>
      </button>
      <PriorityBadge priority={task.priority} />
    </div>
  );
}

function TaskModal({
  task,
  onClose,
  onSave,
  onDelete,
}: {
  task: TaskRecord;
  onClose: () => void;
  onSave: (t: TaskRecord) => void;
  onDelete?: () => void;
}) {
  const [draft, setDraft] = useState<TaskRecord>(task);
  const [newSubtask, setNewSubtask] = useState("");
  const [subtasksOpen, setSubtasksOpen] = useState(true);

  function addSubtask() {
    const title = newSubtask.trim();
    if (!title) return;
    const sub: SubtaskRecord = {
      id: crypto.randomUUID(),
      taskId: draft.id,
      title,
      completed: false,
      sortOrder: draft.subtasks.length,
    };
    setDraft({ ...draft, subtasks: [...draft.subtasks, sub] });
    setNewSubtask("");
  }

  function toggleSubtask(id: string) {
    setDraft({
      ...draft,
      subtasks: draft.subtasks.map((s) => (s.id === id ? { ...s, completed: !s.completed } : s)),
    });
  }

  function removeSubtask(id: string) {
    setDraft({ ...draft, subtasks: draft.subtasks.filter((s) => s.id !== id) });
  }

  return (
    <Modal title={task.createdAt ? "Edit task" : "New task"} onClose={onClose} width="max-w-lg">
      <div className="flex flex-col gap-3">
        <div>
          <FieldLabel>Title</FieldLabel>
          <TextInput autoFocus value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
        </div>
        <div>
          <FieldLabel>Description</FieldLabel>
          <TextArea rows={2} value={draft.description ?? ""} onChange={(e) => setDraft({ ...draft, description: e.target.value || null })} />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <FieldLabel>Due date</FieldLabel>
            <TextInput type="date" value={draft.dueDate ?? ""} onChange={(e) => setDraft({ ...draft, dueDate: e.target.value || null })} />
          </div>
          <div>
            <FieldLabel>Due time</FieldLabel>
            <TextInput type="time" value={draft.dueTime ?? ""} onChange={(e) => setDraft({ ...draft, dueTime: e.target.value || null })} />
          </div>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <FieldLabel>Priority</FieldLabel>
            <Select
              value={draft.priority}
              onChange={(v) => setDraft({ ...draft, priority: v })}
              options={PRIORITIES.map((p) => ({ value: p, label: p[0].toUpperCase() + p.slice(1) }))}
            />
          </div>
          <div>
            <FieldLabel>Category</FieldLabel>
            <Select
              value={draft.category ?? ""}
              onChange={(v) => setDraft({ ...draft, category: v || null })}
              options={[{ value: "", label: "None" }, ...TASK_CATEGORIES.map((c) => ({ value: c, label: c }))]}
            />
          </div>
        </div>

        <div>
          <button onClick={() => setSubtasksOpen((v) => !v)} className="flex items-center gap-1.5 text-xs font-semibold mb-2" style={{ color: "var(--felix-text-muted)" }}>
            Subtasks {subtasksOpen ? <ChevronUp size={12} /> : <ChevronDown size={12} />}
          </button>
          {subtasksOpen && (
            <div className="flex flex-col gap-1.5">
              {draft.subtasks.map((s) => (
                <div key={s.id} className="flex items-center gap-2">
                  <input type="checkbox" className="lifeos-checkbox" checked={s.completed} onChange={() => toggleSubtask(s.id)} />
                  <span
                    className="text-sm flex-1"
                    style={{
                      color: s.completed ? "var(--felix-text-muted)" : "var(--felix-text-primary)",
                      textDecoration: s.completed ? "line-through" : "none",
                    }}
                  >
                    {s.title}
                  </span>
                  <button onClick={() => removeSubtask(s.id)}><Trash2 size={12} color="var(--felix-text-muted)" /></button>
                </div>
              ))}
              <div className="flex items-center gap-2 mt-1">
                <TextInput
                  value={newSubtask}
                  onChange={(e) => setNewSubtask(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && addSubtask()}
                  placeholder="Add a subtask…"
                />
                <GhostButton onClick={addSubtask}>Add</GhostButton>
              </div>
            </div>
          )}
        </div>

        <div>
          <FieldLabel>Notes</FieldLabel>
          <TextArea rows={2} value={draft.notes ?? ""} onChange={(e) => setDraft({ ...draft, notes: e.target.value || null })} />
        </div>

        <div className="flex items-center justify-between mt-2">
          {onDelete ? (
            <GhostButton onClick={onDelete} className="flex items-center gap-1.5" style={{ color: "var(--felix-danger)" }}>
              <Trash2 size={13} /> Delete
            </GhostButton>
          ) : (
            <span />
          )}
          <PrimaryButton onClick={() => onSave(draft)} disabled={!draft.title.trim()}>Save task</PrimaryButton>
        </div>
      </div>
    </Modal>
  );
}

import { useEffect, useMemo, useState } from "react";
import { Sparkles, Plus, Trash2, GripVertical, Sun, Moon } from "lucide-react";
import { useLifeOsStore } from "@/stores/lifeosStore";
import type { SkincareRoutineRecord, SkincareStepRecord } from "@/services/lifeos";
import { Card, SectionHeader, EmptyState, Modal, FieldLabel, TextInput, PrimaryButton, GhostButton } from "../shared/ui";

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}

function emptyRoutine(timeOfDay: string): SkincareRoutineRecord {
  return { id: crypto.randomUUID(), name: timeOfDay === "morning" ? "Morning ritual" : "Evening ritual", timeOfDay, archived: false, sortOrder: 0, steps: [] };
}

export function SkincareSection() {
  const routines = useLifeOsStore((s) => s.skincareRoutines);
  const completionsByRoutine = useLifeOsStore((s) => s.routineCompletionsByRoutine);
  const upsertRoutine = useLifeOsStore((s) => s.upsertSkincareRoutine);
  const removeRoutine = useLifeOsStore((s) => s.removeSkincareRoutine);
  const loadCompletions = useLifeOsStore((s) => s.loadRoutineCompletions);
  const completeRoutine = useLifeOsStore((s) => s.completeRoutine);

  const [editing, setEditing] = useState<SkincareRoutineRecord | null>(null);
  const today = isoDate(new Date());
  const active = routines.filter((r) => !r.archived);

  useEffect(() => {
    active.forEach((r) => loadCompletions(r.id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [active.length]);

  async function toggleStep(routine: SkincareRoutineRecord, stepId: string) {
    const existing = (completionsByRoutine[routine.id] ?? []).find((c) => c.completedDate === today);
    const current: string[] = existing ? JSON.parse(existing.completedStepIds) : [];
    const next = current.includes(stepId) ? current.filter((id) => id !== stepId) : [...current, stepId];
    await completeRoutine(routine.id, today, next);
  }

  return (
    <div className="flex flex-col gap-6">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <SectionHeader eyebrow="Your beauty journal" title="Skincare" subtitle="A calm little ritual, twice a day." />
        <div className="flex gap-2">
          <GhostButton onClick={() => setEditing(emptyRoutine("morning"))} className="flex items-center gap-1.5">
            <Plus size={13} /> New routine
          </GhostButton>
        </div>
      </div>

      {active.length === 0 ? (
        <Card level={1} className="p-3">
          <EmptyState icon={Sparkles} title="No routines yet" subtitle="Set up a morning and evening ritual with the products you use." />
        </Card>
      ) : (
        <div className="grid grid-cols-2 gap-6">
          {active.map((routine) => {
            const todayCompletion = (completionsByRoutine[routine.id] ?? []).find((c) => c.completedDate === today);
            const doneIds: string[] = todayCompletion ? JSON.parse(todayCompletion.completedStepIds) : [];
            const history = (completionsByRoutine[routine.id] ?? []).slice(0, 7);
            return (
              <Card key={routine.id} level={1} className="p-5">
                <div className="flex items-center justify-between mb-1">
                  <button onClick={() => setEditing(routine)} className="flex items-center gap-2 text-left">
                    {routine.timeOfDay === "morning" ? (
                      <Sun size={15} color="var(--felix-accent)" />
                    ) : (
                      <Moon size={15} color="var(--felix-accent)" />
                    )}
                    <span className="text-sm font-medium" style={{ color: "var(--felix-text-primary)" }}>{routine.name}</span>
                  </button>
                  <span className="text-[0.65rem]" style={{ color: "var(--felix-text-muted)" }}>
                    {doneIds.length}/{routine.steps.length}
                  </span>
                </div>
                <div className="flex flex-col gap-1.5 mt-3">
                  {routine.steps.length === 0 ? (
                    <div className="text-xs italic" style={{ color: "var(--felix-text-muted)" }}>No steps yet — edit to add some.</div>
                  ) : (
                    routine.steps.map((step) => (
                      <label key={step.id} className="flex items-center gap-2.5 px-2.5 py-1.5 rounded-lg lifeos-surface-2 cursor-pointer">
                        <input
                          type="checkbox"
                          className="lifeos-checkbox"
                          checked={doneIds.includes(step.id)}
                          onChange={() => toggleStep(routine, step.id)}
                        />
                        <div className="min-w-0">
                          <div
                            className="text-xs truncate"
                            style={{
                              color: doneIds.includes(step.id) ? "var(--felix-text-muted)" : "var(--felix-text-primary)",
                              textDecoration: doneIds.includes(step.id) ? "line-through" : "none",
                            }}
                          >
                            {step.label}
                          </div>
                          {step.productName && (
                            <div className="text-[0.6rem]" style={{ color: "var(--felix-text-muted)" }}>{step.productName}</div>
                          )}
                        </div>
                      </label>
                    ))
                  )}
                </div>
                {history.length > 0 && (
                  <div className="flex gap-1 mt-4">
                    {history.map((h) => (
                      <div
                        key={h.id}
                        className="flex-1 h-1.5 rounded-full"
                        style={{ background: "var(--felix-success)", opacity: JSON.parse(h.completedStepIds).length === routine.steps.length ? 1 : 0.4 }}
                        title={h.completedDate}
                      />
                    ))}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {editing && (
        <RoutineModal
          routine={editing}
          onClose={() => setEditing(null)}
          onSave={async (r) => {
            await upsertRoutine(r);
            setEditing(null);
          }}
          onDelete={
            routines.some((r) => r.id === editing.id)
              ? async () => {
                  await removeRoutine(editing.id);
                  setEditing(null);
                }
              : undefined
          }
        />
      )}
    </div>
  );
}

function RoutineModal({
  routine,
  onClose,
  onSave,
  onDelete,
}: {
  routine: SkincareRoutineRecord;
  onClose: () => void;
  onSave: (r: SkincareRoutineRecord) => void;
  onDelete?: () => void;
}) {
  const [draft, setDraft] = useState<SkincareRoutineRecord>(routine);
  const [newLabel, setNewLabel] = useState("");
  const [newProduct, setNewProduct] = useState("");

  function addStep() {
    if (!newLabel.trim()) return;
    const step: SkincareStepRecord = {
      id: crypto.randomUUID(),
      routineId: draft.id,
      label: newLabel.trim(),
      productName: newProduct.trim() || null,
      sortOrder: draft.steps.length,
    };
    setDraft({ ...draft, steps: [...draft.steps, step] });
    setNewLabel("");
    setNewProduct("");
  }

  function removeStep(id: string) {
    setDraft({ ...draft, steps: draft.steps.filter((s) => s.id !== id) });
  }

  function moveStep(idx: number, dir: -1 | 1) {
    const steps = [...draft.steps];
    const target = idx + dir;
    if (target < 0 || target >= steps.length) return;
    [steps[idx], steps[target]] = [steps[target], steps[idx]];
    setDraft({ ...draft, steps: steps.map((s, i) => ({ ...s, sortOrder: i })) });
  }

  return (
    <Modal title="Edit routine" onClose={onClose} width="max-w-lg">
      <div className="flex flex-col gap-3">
        <div>
          <FieldLabel>Routine name</FieldLabel>
          <TextInput value={draft.name} onChange={(e) => setDraft({ ...draft, name: e.target.value })} />
        </div>
        <div>
          <FieldLabel>Time of day</FieldLabel>
          <div className="flex gap-2">
            {["morning", "evening"].map((t) => (
              <button
                key={t}
                onClick={() => setDraft({ ...draft, timeOfDay: t })}
                className="px-3 py-1.5 rounded-lg text-xs capitalize"
                style={draft.timeOfDay === t ? { background: "var(--felix-primary)", color: "white" } : { background: "var(--felix-surface-alt)", color: "var(--felix-text-muted)" }}
              >
                {t}
              </button>
            ))}
          </div>
        </div>
        <div>
          <FieldLabel>Steps</FieldLabel>
          <div className="flex flex-col gap-1.5">
            {draft.steps.map((s, idx) => (
              <div key={s.id} className="flex items-center gap-2 px-2 py-1.5 rounded-lg lifeos-surface-2">
                <div className="flex flex-col">
                  <button onClick={() => moveStep(idx, -1)} disabled={idx === 0}><GripVertical size={10} color="var(--felix-text-muted)" /></button>
                </div>
                <div className="flex-1 min-w-0">
                  <div className="text-xs" style={{ color: "var(--felix-text-primary)" }}>{s.label}</div>
                  {s.productName && <div className="text-[0.6rem]" style={{ color: "var(--felix-text-muted)" }}>{s.productName}</div>}
                </div>
                <button onClick={() => moveStep(idx, 1)} disabled={idx === draft.steps.length - 1}><GripVertical size={10} color="var(--felix-text-muted)" style={{ transform: "rotate(180deg)" }} /></button>
                <button onClick={() => removeStep(s.id)}><Trash2 size={12} color="var(--felix-text-muted)" /></button>
              </div>
            ))}
          </div>
          <div className="flex items-center gap-2 mt-2">
            <TextInput value={newLabel} onChange={(e) => setNewLabel(e.target.value)} placeholder="Cleanser" className="flex-1" />
            <TextInput value={newProduct} onChange={(e) => setNewProduct(e.target.value)} placeholder="Product (optional)" className="flex-1" />
            <GhostButton onClick={addStep}>Add</GhostButton>
          </div>
        </div>
        <div className="flex items-center justify-between mt-2">
          {onDelete ? (
            <GhostButton onClick={onDelete} className="flex items-center gap-1.5" style={{ color: "var(--felix-danger)" }}>
              <Trash2 size={13} /> Delete routine
            </GhostButton>
          ) : (
            <span />
          )}
          <PrimaryButton onClick={() => onSave(draft)} disabled={!draft.name.trim()}>Save routine</PrimaryButton>
        </div>
      </div>
    </Modal>
  );
}

import { useMemo, useState } from "react";
import { NotebookPen, Plus, Star, Trash2, Search, Lock } from "lucide-react";
import { useLifeOsStore } from "@/stores/lifeosStore";
import type { JournalEntryRecord } from "@/services/lifeos";
import { Card, SectionHeader, EmptyState, TextInput, TextArea, PrimaryButton, Chip } from "../shared/ui";

const MOODS = ["😊 Good", "😌 Calm", "😐 Neutral", "😔 Low", "😤 Stressed", "✨ Grateful"];

function isoDate(d: Date): string {
  return d.toISOString().slice(0, 10);
}
function emptyEntry(): JournalEntryRecord {
  return {
    id: crypto.randomUUID(),
    entryDate: isoDate(new Date()),
    title: null,
    mood: null,
    content: "",
    tags: "[]",
    favorite: false,
    createdAt: "",
    updatedAt: "",
  };
}

export function JournalSection() {
  const entries = useLifeOsStore((s) => s.journalEntries);
  const settings = useLifeOsStore((s) => s.settings);
  const upsertEntry = useLifeOsStore((s) => s.upsertJournalEntry);
  const removeEntry = useLifeOsStore((s) => s.removeJournalEntry);
  const updateSettings = useLifeOsStore((s) => s.updateSettings);

  const [selectedId, setSelectedId] = useState<string | null>(entries[0]?.id ?? null);
  const [draft, setDraft] = useState<JournalEntryRecord | null>(null);
  const [search, setSearch] = useState("");
  const [favoritesOnly, setFavoritesOnly] = useState(false);
  const [tagInput, setTagInput] = useState("");

  const filtered = useMemo(() => {
    let list = entries;
    if (favoritesOnly) list = list.filter((e) => e.favorite);
    if (search.trim()) {
      const q = search.toLowerCase();
      list = list.filter((e) => e.content.toLowerCase().includes(q) || (e.title ?? "").toLowerCase().includes(q));
    }
    return list;
  }, [entries, search, favoritesOnly]);

  const current = draft ?? entries.find((e) => e.id === selectedId) ?? null;
  const currentTags: string[] = current ? (() => {
    try { return JSON.parse(current.tags); } catch { return []; }
  })() : [];

  function select(entry: JournalEntryRecord) {
    setDraft(null);
    setSelectedId(entry.id);
  }

  function startNew() {
    const e = emptyEntry();
    setDraft(e);
    setSelectedId(e.id);
  }

  function update(patch: Partial<JournalEntryRecord>) {
    if (!current) return;
    setDraft({ ...current, ...patch });
  }

  function addTag() {
    if (!tagInput.trim() || !current) return;
    const tags = [...currentTags, tagInput.trim()];
    update({ tags: JSON.stringify(tags) });
    setTagInput("");
  }

  async function save() {
    if (!current || !current.content.trim()) return;
    await upsertEntry(current);
    setDraft(null);
  }

  return (
    <div className="flex flex-col gap-5 h-full">
      <div className="flex items-center justify-between flex-wrap gap-3">
        <SectionHeader eyebrow="Just for you" title="Journal" subtitle="Kept on this device, never sent anywhere automatically." />
        <PrimaryButton onClick={startNew} className="flex items-center gap-1.5">
          <Plus size={13} /> New entry
        </PrimaryButton>
      </div>

      <label className="flex items-center gap-2 text-xs lifeos-surface-2 rounded-xl px-3 py-2 w-fit" style={{ color: "var(--felix-text-secondary)" }}>
        <Lock size={12} />
        <input
          type="checkbox"
          className="lifeos-checkbox"
          checked={settings.journalAiContextEnabled}
          onChange={(e) => updateSettings({ journalAiContextEnabled: e.target.checked })}
        />
        Let FELIX AI read journal entries when I ask it to
      </label>

      <div className="grid gap-5 flex-1 min-h-0" style={{ gridTemplateColumns: "280px 1fr" }}>
        <div className="flex flex-col gap-3 min-h-0">
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <Search size={13} className="absolute left-2.5 top-1/2 -translate-y-1/2" color="var(--felix-text-muted)" />
              <TextInput value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search entries…" className="pl-8" />
            </div>
            <button onClick={() => setFavoritesOnly((v) => !v)}>
              <Star size={16} color={favoritesOnly ? "var(--felix-accent)" : "var(--felix-text-muted)"} fill={favoritesOnly ? "var(--felix-accent)" : "none"} />
            </button>
          </div>
          <Card level={1} className="p-2 flex-1 overflow-y-auto lifeos-scroll">
            {filtered.length === 0 ? (
              <EmptyState icon={NotebookPen} title="No entries" subtitle="Your first page is a good place to start." />
            ) : (
              <div className="flex flex-col gap-1">
                {filtered.map((e) => (
                  <button
                    key={e.id}
                    onClick={() => select(e)}
                    className="text-left px-3 py-2 rounded-lg"
                    style={selectedId === e.id && !draft ? { background: "var(--felix-surface-alt)" } : undefined}
                  >
                    <div className="flex items-center gap-1.5">
                      {e.favorite && <Star size={10} color="var(--felix-accent)" fill="var(--felix-accent)" />}
                      <span className="text-xs font-medium truncate" style={{ color: "var(--felix-text-primary)" }}>
                        {e.title || e.entryDate}
                      </span>
                    </div>
                    <div className="text-[0.65rem] truncate mt-0.5" style={{ color: "var(--felix-text-muted)" }}>
                      {e.mood ? `${e.mood} · ` : ""}{e.content.slice(0, 48)}
                    </div>
                  </button>
                ))}
              </div>
            )}
          </Card>
        </div>

        <Card level={1} className="p-5 min-h-0 overflow-y-auto lifeos-scroll">
          {!current ? (
            <EmptyState icon={NotebookPen} title="Select or start an entry" />
          ) : (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <TextInput
                  value={current.title ?? ""}
                  onChange={(e) => update({ title: e.target.value || null })}
                  placeholder="Untitled entry"
                  className="text-base font-medium border-none bg-transparent px-0"
                  style={{ background: "transparent", border: "none" }}
                />
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button onClick={() => update({ favorite: !current.favorite })}>
                    <Star size={16} color={current.favorite ? "var(--felix-accent)" : "var(--felix-text-muted)"} fill={current.favorite ? "var(--felix-accent)" : "none"} />
                  </button>
                  {entries.some((e) => e.id === current.id) && (
                    <button onClick={() => removeEntry(current.id)}>
                      <Trash2 size={14} color="var(--felix-text-muted)" />
                    </button>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-3 text-xs" style={{ color: "var(--felix-text-muted)" }}>
                <input
                  type="date"
                  value={current.entryDate}
                  onChange={(e) => update({ entryDate: e.target.value })}
                  className="bg-transparent outline-none"
                  style={{ color: "var(--felix-text-secondary)" }}
                />
              </div>
              <div className="flex flex-wrap gap-1.5">
                {MOODS.map((m) => (
                  <Chip key={m} active={current.mood === m} onClick={() => update({ mood: current.mood === m ? null : m })}>
                    {m}
                  </Chip>
                ))}
              </div>
              <TextArea
                rows={10}
                value={current.content}
                onChange={(e) => update({ content: e.target.value })}
                placeholder="How was your day?"
              />
              <div className="flex items-center gap-1.5 flex-wrap">
                {currentTags.map((t) => (
                  <Chip key={t} onClick={() => update({ tags: JSON.stringify(currentTags.filter((x) => x !== t)) })}>
                    #{t}
                  </Chip>
                ))}
                <TextInput
                  value={tagInput}
                  onChange={(e) => setTagInput(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && addTag()}
                  placeholder="Add tag…"
                  className="w-28 py-1 text-xs"
                />
              </div>
              <PrimaryButton onClick={save} className="self-end" disabled={!current.content.trim()}>
                Save entry
              </PrimaryButton>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

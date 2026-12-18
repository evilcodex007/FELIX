import { useMemo, useState } from "react";
import { Plus, Heart, Quote, BookText, Trash2 } from "lucide-react";
import { useBooksStore } from "@/stores/booksStore";
import type { JournalEntryRecord } from "@/services/books";
import {
  BooksSectionHeader,
  BooksEmptyState,
  PrimaryButton,
  GhostButton,
  Modal,
  FieldLabel,
  TextInput,
  TextArea,
  Select,
} from "../shared/ui";
import type { BooksSectionProps } from "../types";

const ENTRY_TYPE_ICON = { reflection: BookText, quote: Quote, review: BookText } as const;

export function JournalSection({ onShowDetail }: BooksSectionProps) {
  const entries = useBooksStore((s) => s.journalEntries);
  const books = useBooksStore((s) => s.books);
  const upsertJournalEntry = useBooksStore((s) => s.upsertJournalEntry);
  const removeJournalEntry = useBooksStore((s) => s.removeJournalEntry);

  const [composing, setComposing] = useState<Partial<JournalEntryRecord> | null>(null);
  const [filterType, setFilterType] = useState<"all" | "reflection" | "quote" | "review">("all");

  const bookTitle = (id: string) => books.find((b) => b.id === id)?.title ?? "Unknown book";

  const filtered = useMemo(() => {
    const list = filterType === "all" ? entries : entries.filter((e) => e.entryType === filterType);
    return list.slice().sort((a, b) => b.entryDate.localeCompare(a.entryDate));
  }, [entries, filterType]);

  function save() {
    if (!composing?.bookId || !composing?.content?.trim()) return;
    const entry: JournalEntryRecord = {
      id: composing.id ?? crypto.randomUUID(),
      bookId: composing.bookId,
      title: composing.title ?? null,
      entryType: (composing.entryType as JournalEntryRecord["entryType"]) ?? "reflection",
      content: composing.content,
      page: composing.page ?? null,
      tags: composing.tags ?? "[]",
      favorite: composing.favorite ?? false,
      entryDate: composing.entryDate ?? new Date().toISOString().slice(0, 10),
      createdAt: composing.createdAt ?? new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    void upsertJournalEntry(entry);
    setComposing(null);
  }

  return (
    <div className="flex flex-col gap-6 max-w-4xl">
      <BooksSectionHeader
        eyebrow="Your thoughts, your words"
        title="Reading Journal"
        subtitle="A personal notebook for reflections, favourite passages, and reviews — tied to the books you're reading."
        action={
          <PrimaryButton
            onClick={() =>
              setComposing({ bookId: books[0]?.id, entryType: "reflection", entryDate: new Date().toISOString().slice(0, 10) })
            }
            disabled={books.length === 0}
          >
            <Plus size={14} className="inline mr-1 -mt-0.5" /> New entry
          </PrimaryButton>
        }
      />

      <div className="flex gap-2">
        {(["all", "reflection", "quote", "review"] as const).map((t) => (
          <button
            key={t}
            className="book-chip"
            data-active={filterType === t}
            style={filterType === t ? { background: "var(--felix-primary)", color: "white", borderColor: "var(--felix-primary)" } : undefined}
            onClick={() => setFilterType(t)}
          >
            {t === "all" ? "All" : t[0].toUpperCase() + t.slice(1) + "s"}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <BooksEmptyState
          title="Your journal is empty"
          subtitle="Write a reflection, save a favourite quote, or draft a review — right from a book's detail page or here."
        />
      ) : (
        <div className="grid md:grid-cols-2 gap-4">
          {filtered.map((entry) => {
            const Icon = ENTRY_TYPE_ICON[entry.entryType];
            let tags: string[] = [];
            try {
              tags = JSON.parse(entry.tags || "[]");
            } catch {
              tags = [];
            }
            return (
              <div key={entry.id} className="book-journal-page p-5 pl-8 relative">
                <div className="flex items-start justify-between gap-2 mb-2">
                  <button className="text-left" onClick={() => onShowDetail(entry.bookId)}>
                    <div className="text-xs uppercase tracking-wide flex items-center gap-1" style={{ color: "var(--felix-accent)" }}>
                      <Icon size={11} /> {entry.entryType}
                    </div>
                    <div className="felix-heading text-sm mt-0.5">{entry.title || bookTitle(entry.bookId)}</div>
                    <div className="text-[0.68rem]" style={{ color: "var(--felix-text-muted)" }}>
                      {bookTitle(entry.bookId)}
                      {entry.page ? ` · p.${entry.page}` : ""} · {entry.entryDate}
                    </div>
                  </button>
                  <div className="flex items-center gap-1 flex-shrink-0">
                    {entry.favorite && <Heart size={12} fill="var(--felix-primary)" color="var(--felix-primary)" />}
                    <button onClick={() => removeJournalEntry(entry.id)}>
                      <Trash2 size={13} style={{ color: "var(--felix-text-muted)" }} />
                    </button>
                  </div>
                </div>
                <p className="text-sm whitespace-pre-wrap" style={{ color: "var(--felix-text-secondary)" }}>
                  {entry.content}
                </p>
                {tags.length > 0 && (
                  <div className="flex flex-wrap gap-1 mt-3">
                    {tags.map((t) => (
                      <span key={t} className="text-[0.65rem] px-2 py-0.5 rounded-full" style={{ background: "var(--felix-surface-alt)", color: "var(--felix-text-muted)" }}>
                        #{t}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {composing && (
        <Modal title={composing.id ? "Edit entry" : "New journal entry"} onClose={() => setComposing(null)} width="max-w-lg">
          <div className="flex flex-col gap-3">
            <div>
              <FieldLabel>Book</FieldLabel>
              <Select
                value={composing.bookId ?? ""}
                onChange={(v) => setComposing({ ...composing, bookId: v })}
                options={books.map((b) => ({ value: b.id, label: b.title }))}
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <FieldLabel>Type</FieldLabel>
                <Select
                  value={composing.entryType ?? "reflection"}
                  onChange={(v) => setComposing({ ...composing, entryType: v as JournalEntryRecord["entryType"] })}
                  options={[
                    { value: "reflection", label: "Reflection" },
                    { value: "quote", label: "Quote" },
                    { value: "review", label: "Review" },
                  ]}
                />
              </div>
              <div>
                <FieldLabel>Page (optional)</FieldLabel>
                <TextInput
                  type="number"
                  value={composing.page ?? ""}
                  onChange={(e) => setComposing({ ...composing, page: e.target.value ? Number(e.target.value) : null })}
                />
              </div>
            </div>
            <div>
              <FieldLabel>Title (optional)</FieldLabel>
              <TextInput value={composing.title ?? ""} onChange={(e) => setComposing({ ...composing, title: e.target.value })} />
            </div>
            <div>
              <FieldLabel>{composing.entryType === "quote" ? "The passage" : "Your words"}</FieldLabel>
              <TextArea
                rows={6}
                value={composing.content ?? ""}
                onChange={(e) => setComposing({ ...composing, content: e.target.value })}
                placeholder={composing.entryType === "quote" ? "Save a favourite passage…" : "What's on your mind about this book?"}
              />
            </div>
          </div>
          <div className="flex justify-end gap-2 mt-4">
            <GhostButton onClick={() => setComposing(null)}>Cancel</GhostButton>
            <PrimaryButton onClick={save} disabled={!composing.content?.trim()}>
              Save entry
            </PrimaryButton>
          </div>
        </Modal>
      )}
    </div>
  );
}

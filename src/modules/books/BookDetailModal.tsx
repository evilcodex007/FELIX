import { useState } from "react";
import { Heart, Star, Trash2, BookOpen, Edit3, X } from "lucide-react";
import { useBooksStore } from "@/stores/booksStore";
import type { BookRecord, BookStatus } from "@/services/books";
import {
  BookCover,
  ReadingProgressBar,
  BookChip,
  PrimaryButton,
  GhostButton,
  FieldLabel,
  TextInput,
  TextArea,
  Select,
  STATUS_LABELS,
} from "./shared/ui";
import type { BookInput } from "@/services/books";

function toInput(book: BookRecord, overrides: Partial<BookInput> = {}): BookInput {
  return {
    id: book.id,
    title: book.title,
    author: book.author,
    status: book.status,
    description: book.description,
    genre: book.genre,
    publicationYear: book.publicationYear,
    publisher: book.publisher,
    isbn: book.isbn,
    language: book.language,
    pageCount: book.pageCount,
    rating: book.rating,
    favorite: book.favorite,
    notes: book.notes,
    source: book.source,
    externalId: book.externalId,
    ...overrides,
  };
}

export function BookDetailModal({
  book,
  onClose,
  onRead,
}: {
  book: BookRecord;
  onClose: () => void;
  onRead: () => void;
}) {
  const setStatus = useBooksStore((s) => s.setStatus);
  const setFavorite = useBooksStore((s) => s.setFavorite);
  const setTags = useBooksStore((s) => s.setTags);
  const removeBook = useBooksStore((s) => s.removeBook);
  const upsertBook = useBooksStore((s) => s.upsertBook);
  const shelves = useBooksStore((s) => s.shelves);
  const setShelfMembership = useBooksStore((s) => s.setShelfMembership);

  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(book);
  const [confirmingDelete, setConfirmingDelete] = useState(false);

  async function saveEdits() {
    await upsertBook({
      id: draft.id,
      title: draft.title,
      author: draft.author,
      status: draft.status,
      description: draft.description,
      genre: draft.genre,
      publicationYear: draft.publicationYear,
      publisher: draft.publisher,
      isbn: draft.isbn,
      language: draft.language,
      pageCount: draft.pageCount,
      rating: draft.rating,
      favorite: draft.favorite,
      notes: draft.notes,
      source: draft.source,
      externalId: draft.externalId,
    });
    setEditing(false);
  }

  const onFavouriteShelf = book.shelfIds.includes("favourites");

  return (
    <div className="absolute inset-0 z-50 flex items-center justify-center p-6 books-fade-up" style={{ background: "rgba(10,6,6,0.6)", backdropFilter: "blur(2px)" }} onClick={onClose}>
      <div
        className="book-surface-2 w-full max-w-2xl rounded-2xl p-6 max-h-full overflow-y-auto books-scroll"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex justify-end">
          <button onClick={onClose} className="w-7 h-7 rounded-lg flex items-center justify-center hover:bg-white/10">
            <X size={15} color="var(--felix-text-secondary)" />
          </button>
        </div>

        {!editing ? (
          <div className="flex gap-5">
            <BookCover book={book} size="lg" />
            <div className="flex-1 min-w-0">
              <h2 className="felix-heading text-2xl leading-tight">{book.title}</h2>
              {book.author && <p className="text-sm mt-1" style={{ color: "var(--felix-text-secondary)" }}>{book.author}</p>}

              <div className="flex items-center gap-2 mt-3 flex-wrap">
                <BookChip active>{STATUS_LABELS[book.status]}</BookChip>
                {book.genre && <BookChip>{book.genre}</BookChip>}
                {book.publicationYear && <BookChip>{book.publicationYear}</BookChip>}
                {book.pageCount && <BookChip>{book.pageCount} pages</BookChip>}
              </div>

              {book.status === "reading" && book.progress && (
                <div className="mt-3 max-w-xs">
                  <ReadingProgressBar percent={book.progress.percentComplete} />
                  <div className="text-[0.68rem] mt-1" style={{ color: "var(--felix-text-muted)" }}>
                    {Math.round(book.progress.percentComplete)}% · page {book.progress.currentPage}
                    {book.progress.totalPages ? ` of ${book.progress.totalPages}` : ""}
                  </div>
                </div>
              )}

              <div className="flex items-center gap-2 mt-4 flex-wrap">
                {book.file ? (
                  <PrimaryButton onClick={onRead}>
                    <BookOpen size={14} className="inline mr-1.5 -mt-0.5" />
                    {book.status === "reading" ? "Continue Reading" : "Read Now"}
                  </PrimaryButton>
                ) : (
                  <GhostButton disabled title="No file imported yet — import a PDF and link it from the Library.">
                    No file imported
                  </GhostButton>
                )}
                {book.status === "want_to_read" && book.file && (
                  <GhostButton onClick={() => setStatus(book.id, "reading")}>Start reading</GhostButton>
                )}
                {book.status !== "completed" && (
                  <GhostButton onClick={() => setStatus(book.id, "completed")}>Mark Completed</GhostButton>
                )}
                {book.status !== "want_to_read" && !book.file && (
                  <GhostButton onClick={() => setStatus(book.id, "want_to_read")}>Move to Want to Read</GhostButton>
                )}
                <button
                  className="w-8 h-8 rounded-lg flex items-center justify-center"
                  style={{ background: "var(--felix-surface-alt)", border: "1px solid var(--felix-border)" }}
                  onClick={() => setFavorite(book.id, !book.favorite)}
                  title={book.favorite ? "Remove from favourites" : "Add to favourites"}
                >
                  <Heart size={14} fill={book.favorite ? "var(--felix-primary)" : "none"} color={book.favorite ? "var(--felix-primary)" : "var(--felix-text-muted)"} />
                </button>
                <button
                  className="w-8 h-8 rounded-lg flex items-center justify-center"
                  style={{ background: "var(--felix-surface-alt)", border: "1px solid var(--felix-border)" }}
                  onClick={() => setEditing(true)}
                  title="Edit details"
                >
                  <Edit3 size={13} color="var(--felix-text-muted)" />
                </button>
              </div>
            </div>
          </div>
        ) : (
          <EditForm draft={draft} setDraft={setDraft} onSave={saveEdits} onCancel={() => setEditing(false)} />
        )}

        {!editing && (
          <>
            {book.description && (
              <div className="mt-6">
                <h3 className="felix-heading text-sm mb-1.5">Description</h3>
                <p className="text-sm" style={{ color: "var(--felix-text-secondary)" }}>
                  {book.description}
                </p>
              </div>
            )}

            <div className="mt-6">
              <h3 className="felix-heading text-sm mb-2">Rating</h3>
              <div className="flex gap-1">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button key={n} onClick={() => upsertBook(toInput(book, { rating: book.rating === n ? null : n }))}>
                    <Star size={18} fill={(book.rating ?? 0) >= n ? "var(--felix-accent)" : "none"} color="var(--felix-accent)" />
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-6">
              <h3 className="felix-heading text-sm mb-2">Shelves</h3>
              <div className="flex flex-wrap gap-2">
                <BookChip active={onFavouriteShelf} onClick={() => setShelfMembership("favourites", book.id, !onFavouriteShelf)}>
                  Favourites
                </BookChip>
                {shelves
                  .filter((s) => !s.isSystem)
                  .map((s) => {
                    const on = book.shelfIds.includes(s.id);
                    return (
                      <BookChip key={s.id} active={on} onClick={() => setShelfMembership(s.id, book.id, !on)}>
                        {s.name}
                      </BookChip>
                    );
                  })}
              </div>
            </div>

            <div className="mt-6">
              <h3 className="felix-heading text-sm mb-2">Personal notes</h3>
              <TextArea
                rows={3}
                defaultValue={book.notes ?? ""}
                placeholder="Private notes about this book…"
                onBlur={(e) => upsertBook(toInput(book, { notes: e.target.value || null }))}
              />
            </div>

            <div className="mt-6 pt-4 flex items-center justify-between text-xs" style={{ borderTop: "1px solid var(--felix-border)", color: "var(--felix-text-muted)" }}>
              <span>Added {new Date(book.addedAt).toLocaleDateString()}</span>
              {!confirmingDelete ? (
                <button className="flex items-center gap-1 hover:text-red-400" onClick={() => setConfirmingDelete(true)}>
                  <Trash2 size={12} /> Remove from Library
                </button>
              ) : (
                <span className="flex items-center gap-2">
                  Delete the catalog entry{book.file ? " and the imported file" : ""}?
                  <button
                    className="font-medium"
                    style={{ color: "var(--felix-danger)" }}
                    onClick={async () => {
                      await removeBook(book.id);
                      onClose();
                    }}
                  >
                    Yes, remove
                  </button>
                  <button onClick={() => setConfirmingDelete(false)}>Cancel</button>
                </span>
              )}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

function EditForm({
  draft,
  setDraft,
  onSave,
  onCancel,
}: {
  draft: BookRecord;
  setDraft: (b: BookRecord) => void;
  onSave: () => void;
  onCancel: () => void;
}) {
  return (
    <div className="flex flex-col gap-3 mt-2">
      <div>
        <FieldLabel>Title</FieldLabel>
        <TextInput value={draft.title} onChange={(e) => setDraft({ ...draft, title: e.target.value })} />
      </div>
      <div className="grid grid-cols-2 gap-3">
        <div>
          <FieldLabel>Author</FieldLabel>
          <TextInput value={draft.author ?? ""} onChange={(e) => setDraft({ ...draft, author: e.target.value || null })} />
        </div>
        <div>
          <FieldLabel>Genre</FieldLabel>
          <TextInput value={draft.genre ?? ""} onChange={(e) => setDraft({ ...draft, genre: e.target.value || null })} />
        </div>
        <div>
          <FieldLabel>Publisher</FieldLabel>
          <TextInput value={draft.publisher ?? ""} onChange={(e) => setDraft({ ...draft, publisher: e.target.value || null })} />
        </div>
        <div>
          <FieldLabel>Publication year</FieldLabel>
          <TextInput
            type="number"
            value={draft.publicationYear ?? ""}
            onChange={(e) => setDraft({ ...draft, publicationYear: e.target.value ? Number(e.target.value) : null })}
          />
        </div>
        <div>
          <FieldLabel>ISBN</FieldLabel>
          <TextInput value={draft.isbn ?? ""} onChange={(e) => setDraft({ ...draft, isbn: e.target.value || null })} />
        </div>
        <div>
          <FieldLabel>Page count</FieldLabel>
          <TextInput
            type="number"
            value={draft.pageCount ?? ""}
            onChange={(e) => setDraft({ ...draft, pageCount: e.target.value ? Number(e.target.value) : null })}
          />
        </div>
        <div>
          <FieldLabel>Language</FieldLabel>
          <TextInput value={draft.language ?? ""} onChange={(e) => setDraft({ ...draft, language: e.target.value || null })} />
        </div>
        <div>
          <FieldLabel>Status</FieldLabel>
          <Select
            value={draft.status}
            onChange={(v) => setDraft({ ...draft, status: v as BookStatus })}
            options={Object.entries(STATUS_LABELS).map(([value, label]) => ({ value, label }))}
          />
        </div>
      </div>
      <div>
        <FieldLabel>Description</FieldLabel>
        <TextArea rows={4} value={draft.description ?? ""} onChange={(e) => setDraft({ ...draft, description: e.target.value || null })} />
      </div>
      <div className="flex justify-end gap-2 mt-2">
        <GhostButton onClick={onCancel}>Cancel</GhostButton>
        <PrimaryButton onClick={onSave}>Save changes</PrimaryButton>
      </div>
    </div>
  );
}

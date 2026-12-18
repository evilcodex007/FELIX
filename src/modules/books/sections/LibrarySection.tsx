import { useMemo, useState } from "react";
import { open as openDialog } from "@tauri-apps/plugin-dialog";
import {
  LayoutGrid,
  List as ListIcon,
  Search,
  FolderOpen,
  Plus,
  Heart,
  X,
  Info,
} from "lucide-react";
import { useBooksStore } from "@/stores/booksStore";
import type { BookRecord, BookShelfRecord } from "@/services/books";
import {
  BooksSectionHeader,
  BookCover,
  ReadingProgressBar,
  BooksEmptyState,
  BookSurface,
  BookChip,
  PrimaryButton,
  GhostButton,
  Modal,
  FieldLabel,
  TextInput,
  Select,
  STATUS_LABELS,
} from "../shared/ui";
import type { BooksSectionProps } from "../types";

type ShelfFilter = "all" | "want_to_read" | "reading" | "completed" | "on_hold" | "dnf" | "favourites" | string;
type SortKey = "recent" | "title" | "author" | "year" | "progress";

export function LibrarySection({ onOpenBook, onShowDetail }: BooksSectionProps) {
  const books = useBooksStore((s) => s.books);
  const shelves = useBooksStore((s) => s.shelves);
  const layout = useBooksStore((s) => s.layout);
  const setLayout = useBooksStore((s) => s.setLayout);
  const importFiles = useBooksStore((s) => s.importFiles);
  const upsertShelf = useBooksStore((s) => s.upsertShelf);
  const removeShelf = useBooksStore((s) => s.removeShelf);

  const [filter, setFilter] = useState<ShelfFilter>("all");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("recent");
  const [importing, setImporting] = useState(false);
  const [newShelfOpen, setNewShelfOpen] = useState(false);
  const [newShelfName, setNewShelfName] = useState("");

  const filtered = useMemo(() => {
    let list = books.slice();
    if (filter === "favourites") list = list.filter((b) => b.favorite);
    else if (["want_to_read", "reading", "completed", "on_hold", "dnf"].includes(filter)) {
      list = list.filter((b) => b.status === filter);
    } else if (filter !== "all") {
      list = list.filter((b) => b.shelfIds.includes(filter));
    }
    if (query.trim()) {
      const q = query.toLowerCase();
      list = list.filter(
        (b) =>
          b.title.toLowerCase().includes(q) ||
          (b.author ?? "").toLowerCase().includes(q) ||
          (b.genre ?? "").toLowerCase().includes(q) ||
          (b.publisher ?? "").toLowerCase().includes(q) ||
          (b.isbn ?? "").toLowerCase().includes(q) ||
          b.tags.some((t) => t.toLowerCase().includes(q)),
      );
    }
    list.sort((a, b) => {
      switch (sort) {
        case "title":
          return a.title.localeCompare(b.title);
        case "author":
          return (a.author ?? "").localeCompare(b.author ?? "");
        case "year":
          return (b.publicationYear ?? 0) - (a.publicationYear ?? 0);
        case "progress":
          return (b.progress?.percentComplete ?? 0) - (a.progress?.percentComplete ?? 0);
        default:
          return b.updatedAt.localeCompare(a.updatedAt);
      }
    });
    return list;
  }, [books, filter, query, sort]);

  async function handleImport() {
    const selected = await openDialog({ multiple: true, filters: [{ name: "PDF", extensions: ["pdf"] }] });
    if (!selected) return;
    const paths = Array.isArray(selected) ? selected : [selected];
    setImporting(true);
    try {
      await importFiles(paths);
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="flex flex-col gap-6 max-w-6xl">
      <BooksSectionHeader
        eyebrow="All your books, beautifully organized"
        title="Library"
        action={
          <PrimaryButton onClick={handleImport} disabled={importing}>
            <FolderOpen size={15} className="inline mr-1.5 -mt-0.5" />
            {importing ? "Importing…" : "Import PDF"}
          </PrimaryButton>
        }
      />

      {/* Shelf filter row */}
      <div className="flex flex-wrap items-center gap-2">
        <BookChip active={filter === "all"} onClick={() => setFilter("all")}>
          All Books ({books.length})
        </BookChip>
        {(["want_to_read", "reading", "completed", "on_hold", "dnf"] as const).map((s) => (
          <BookChip key={s} active={filter === s} onClick={() => setFilter(s)}>
            {STATUS_LABELS[s]} ({books.filter((b) => b.status === s).length})
          </BookChip>
        ))}
        <BookChip active={filter === "favourites"} onClick={() => setFilter("favourites")}>
          <Heart size={10} className="inline -mt-0.5 mr-0.5" /> Favourites ({books.filter((b) => b.favorite).length})
        </BookChip>
        {shelves
          .filter((s) => s.id !== "favourites")
          .map((s) => (
            <BookChip key={s.id} active={filter === s.id} onClick={() => setFilter(s.id)}>
              {s.name} ({s.bookCount})
            </BookChip>
          ))}
        <button
          className="book-chip"
          onClick={() => setNewShelfOpen(true)}
          title="New shelf"
        >
          <Plus size={11} className="inline -mt-0.5" /> New shelf
        </button>
      </div>

      {/* Search / sort / layout toolbar */}
      <div className="flex items-center gap-3 flex-wrap">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: "var(--felix-text-muted)" }} />
          <TextInput
            placeholder="Search title, author, genre, ISBN…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="pl-8"
          />
        </div>
        <Select
          value={sort}
          onChange={(v) => setSort(v as SortKey)}
          className="w-44"
          options={[
            { value: "recent", label: "Recently opened" },
            { value: "title", label: "Title (A–Z)" },
            { value: "author", label: "Author" },
            { value: "year", label: "Publication year" },
            { value: "progress", label: "Reading progress" },
          ]}
        />
        <div className="flex gap-1 ml-auto">
          <GhostButton
            className={layout === "grid" ? "opacity-100" : "opacity-60"}
            onClick={() => setLayout("grid")}
          >
            <LayoutGrid size={14} />
          </GhostButton>
          <GhostButton className={layout === "list" ? "opacity-100" : "opacity-60"} onClick={() => setLayout("list")}>
            <ListIcon size={14} />
          </GhostButton>
        </div>
      </div>

      {filtered.length === 0 ? (
        <BookSurface className="p-6">
          <BooksEmptyState
            title={books.length === 0 ? "Your library is empty" : "No books match this view"}
            subtitle={
              books.length === 0
                ? "Import a PDF to get started, or discover books to add to Want to Read."
                : "Try a different shelf or search term."
            }
          />
        </BookSurface>
      ) : layout === "grid" ? (
        <div className="books-grid">
          {filtered.map((b) => (
            <GridTile key={b.id} book={b} onOpen={() => (b.file ? onOpenBook(b.id) : onShowDetail(b.id))} onDetail={() => onShowDetail(b.id)} />
          ))}
        </div>
      ) : (
        <div className="flex flex-col gap-2">
          {filtered.map((b) => (
            <ListRow key={b.id} book={b} onOpen={() => (b.file ? onOpenBook(b.id) : onShowDetail(b.id))} onDetail={() => onShowDetail(b.id)} />
          ))}
        </div>
      )}

      {newShelfOpen && (
        <Modal title="Create a shelf" onClose={() => setNewShelfOpen(false)}>
          <FieldLabel>Shelf name</FieldLabel>
          <TextInput
            autoFocus
            value={newShelfName}
            onChange={(e) => setNewShelfName(e.target.value)}
            placeholder="e.g. Rainy Day Reads"
          />
          <div className="flex justify-end gap-2 mt-4">
            <GhostButton onClick={() => setNewShelfOpen(false)}>Cancel</GhostButton>
            <PrimaryButton
              disabled={!newShelfName.trim()}
              onClick={async () => {
                const shelf: BookShelfRecord = {
                  id: crypto.randomUUID(),
                  name: newShelfName.trim(),
                  color: null,
                  icon: null,
                  isSystem: false,
                  sortOrder: shelves.length,
                  createdAt: new Date().toISOString(),
                  bookCount: 0,
                };
                await upsertShelf(shelf);
                setNewShelfName("");
                setNewShelfOpen(false);
              }}
            >
              Create
            </PrimaryButton>
          </div>
          {shelves.filter((s) => !s.isSystem).length > 0 && (
            <div className="mt-5 pt-4" style={{ borderTop: "1px solid var(--felix-border)" }}>
              <FieldLabel>Your custom shelves</FieldLabel>
              <div className="flex flex-col gap-1.5">
                {shelves
                  .filter((s) => !s.isSystem)
                  .map((s) => (
                    <div key={s.id} className="flex items-center justify-between text-sm">
                      <span style={{ color: "var(--felix-text-secondary)" }}>{s.name}</span>
                      <button onClick={() => removeShelf(s.id)} title="Delete shelf">
                        <X size={13} style={{ color: "var(--felix-text-muted)" }} />
                      </button>
                    </div>
                  ))}
              </div>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}

function GridTile({ book, onOpen, onDetail }: { book: BookRecord; onOpen: () => void; onDetail: () => void }) {
  return (
    <button className="flex flex-col gap-2 text-left" onClick={onOpen} onDoubleClick={onDetail}>
      <div className="book-surface-interactive rounded-md relative">
        <BookCover book={book} />
        {book.favorite && (
          <Heart size={12} className="absolute top-1.5 right-1.5" fill="var(--felix-primary)" color="var(--felix-primary)" />
        )}
        <span
          role="button"
          tabIndex={0}
          title="Book details"
          className="absolute bottom-1.5 right-1.5 w-6 h-6 rounded-full flex items-center justify-center felix-focus-ring"
          style={{ background: "rgba(20,10,12,0.72)", color: "var(--felix-champagne, #e8c87e)" }}
          onClick={(e) => {
            e.stopPropagation();
            onDetail();
          }}
        >
          <Info size={13} />
        </span>
      </div>
      <div>
        <div className="text-xs font-medium leading-tight line-clamp-2" style={{ color: "var(--felix-text-primary)" }}>
          {book.title}
        </div>
        {book.author && (
          <div className="text-[0.68rem] mt-0.5 truncate" style={{ color: "var(--felix-text-muted)" }}>
            {book.author}
          </div>
        )}
        {book.status === "reading" && book.progress && <ReadingProgressBar percent={book.progress.percentComplete} />}
      </div>
    </button>
  );
}

function ListRow({ book, onOpen, onDetail }: { book: BookRecord; onOpen: () => void; onDetail: () => void }) {
  return (
    <BookSurface interactive className="p-2.5 flex items-center gap-3" onClick={onOpen} onDoubleClick={onDetail}>
      <BookCover book={book} size="sm" />
      <div className="flex-1 min-w-0">
        <div className="text-sm font-medium truncate" style={{ color: "var(--felix-text-primary)" }}>
          {book.title}
        </div>
        <div className="text-xs truncate" style={{ color: "var(--felix-text-muted)" }}>
          {book.author || "Unknown author"}
          {book.genre ? ` · ${book.genre}` : ""}
        </div>
      </div>
      <div className="text-xs w-32 flex-shrink-0" style={{ color: "var(--felix-text-muted)" }}>
        {STATUS_LABELS[book.status]}
      </div>
      <div className="w-28 flex-shrink-0">
        {book.status === "reading" && book.progress ? (
          <ReadingProgressBar percent={book.progress.percentComplete} />
        ) : null}
      </div>
      <button
        title="Book details"
        className="felix-focus-ring w-7 h-7 rounded-full flex items-center justify-center flex-shrink-0"
        style={{ color: "var(--felix-text-muted)" }}
        onClick={(e) => {
          e.stopPropagation();
          onDetail();
        }}
      >
        <Info size={14} />
      </button>
    </BookSurface>
  );
}

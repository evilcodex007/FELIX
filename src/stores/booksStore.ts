import { create } from "zustand";
import * as books from "@/services/books";
import { emitCompanionReaction } from "@/services/companionBridge";
import type {
  AnnotationRecord,
  BookInput,
  BookmarkRecord,
  BookRecord,
  BookShelfRecord,
  BookStatus,
  JournalEntryRecord,
  ReadingGoalRecord,
  ReadingSessionRecord,
  ReadingStats,
} from "@/services/books";

interface BooksState {
  loaded: boolean;
  books: BookRecord[];
  shelves: BookShelfRecord[];
  goals: ReadingGoalRecord[];
  stats: ReadingStats | null;
  bookmarksByBook: Record<string, BookmarkRecord[]>;
  annotationsByBook: Record<string, AnnotationRecord[]>;
  journalEntries: JournalEntryRecord[];
  layout: "grid" | "list";
  setLayout: (layout: "grid" | "list") => void;

  hydrate: () => Promise<void>;
  refreshStats: () => Promise<void>;

  importFiles: (paths: string[]) => Promise<books.ImportResult[]>;
  upsertBook: (input: BookInput) => Promise<BookRecord>;
  removeBook: (id: string) => Promise<void>;
  setStatus: (id: string, status: BookStatus) => Promise<void>;
  setFavorite: (id: string, favorite: boolean) => Promise<void>;
  setTags: (bookId: string, tags: string[]) => Promise<void>;

  upsertShelf: (shelf: BookShelfRecord) => Promise<void>;
  removeShelf: (id: string) => Promise<void>;
  setShelfMembership: (shelfId: string, bookId: string, onShelf: boolean) => Promise<void>;

  loadBookmarks: (bookId: string) => Promise<void>;
  addBookmark: (bookId: string, page: number, label?: string | null) => Promise<void>;
  removeBookmark: (bookId: string, id: string) => Promise<void>;

  loadAnnotations: (bookId: string) => Promise<void>;
  upsertAnnotation: (annotation: AnnotationRecord) => Promise<void>;
  removeAnnotation: (bookId: string, id: string) => Promise<void>;

  upsertJournalEntry: (entry: JournalEntryRecord) => Promise<void>;
  removeJournalEntry: (id: string) => Promise<void>;

  upsertGoal: (goal: ReadingGoalRecord) => Promise<void>;
  removeGoal: (id: string) => Promise<void>;

  logReadingSession: (session: Parameters<typeof books.logManualReadingSession>[0]) => Promise<void>;
}

function replaceById<T extends { id: string }>(list: T[], item: T): T[] {
  const idx = list.findIndex((x) => x.id === item.id);
  if (idx === -1) return [item, ...list];
  const next = list.slice();
  next[idx] = item;
  return next;
}

export const useBooksStore = create<BooksState>((set, get) => ({
  loaded: false,
  books: [],
  shelves: [],
  goals: [],
  stats: null,
  bookmarksByBook: {},
  annotationsByBook: {},
  journalEntries: [],
  layout: (localStorage.getItem("felix.books.layout") as "grid" | "list") || "grid",
  setLayout: (layout) => {
    localStorage.setItem("felix.books.layout", layout);
    set({ layout });
  },

  hydrate: async () => {
    try {
      const [list, shelves, goals, journalEntries, stats] = await Promise.all([
        books.listBooks(),
        books.listShelves(),
        books.listReadingGoals(),
        books.listBookJournalEntries(),
        books.getReadingStats(),
      ]);
      set({ books: list, shelves, goals, journalEntries, stats, loaded: true });
      void books.checkMissingFiles();
    } catch (err) {
      console.error("Failed to hydrate Books store", err);
      set({ loaded: true });
    }
  },

  refreshStats: async () => {
    try {
      const stats = await books.getReadingStats();
      set({ stats });
    } catch (err) {
      console.error("Failed to refresh reading stats", err);
    }
  },

  importFiles: async (paths) => {
    const results = await books.importBookFiles(paths);
    const imported = results.map((r) => r.book).filter((b): b is BookRecord => !!b);
    if (imported.length > 0) {
      let next = get().books;
      for (const b of imported) next = replaceById(next, b);
      set({ books: next });
      void get().refreshStats();
    }
    return results;
  },

  upsertBook: async (input) => {
    const saved = await books.saveBook(input);
    set({ books: replaceById(get().books, saved) });
    void get().refreshStats();
    return saved;
  },
  removeBook: async (id) => {
    set({ books: get().books.filter((b) => b.id !== id) });
    await books.deleteBook(id);
    void get().refreshStats();
  },
  setStatus: async (id, status) => {
    const was = get().books.find((b) => b.id === id)?.status;
    set({ books: get().books.map((b) => (b.id === id ? { ...b, status } : b)) });
    await books.setBookStatus(id, status);
    if (status === "completed" && was !== "completed") void emitCompanionReaction("celebrating");
    void get().refreshStats();
  },
  setFavorite: async (id, favorite) => {
    set({ books: get().books.map((b) => (b.id === id ? { ...b, favorite } : b)) });
    await books.setBookFavorite(id, favorite);
  },
  setTags: async (bookId, tags) => {
    set({ books: get().books.map((b) => (b.id === bookId ? { ...b, tags } : b)) });
    await books.setBookTags(bookId, tags);
  },

  upsertShelf: async (shelf) => {
    set({ shelves: replaceById(get().shelves, shelf) });
    await books.saveShelf(shelf);
  },
  removeShelf: async (id) => {
    set({ shelves: get().shelves.filter((s) => s.id !== id) });
    await books.deleteShelf(id);
  },
  setShelfMembership: async (shelfId, bookId, onShelf) => {
    set({
      books: get().books.map((b) =>
        b.id === bookId
          ? {
              ...b,
              shelfIds: onShelf
                ? Array.from(new Set([...b.shelfIds, shelfId]))
                : b.shelfIds.filter((s) => s !== shelfId),
            }
          : b,
      ),
    });
    await books.setShelfMembership(shelfId, bookId, onShelf);
    const shelves = await books.listShelves();
    set({ shelves });
  },

  loadBookmarks: async (bookId) => {
    const list = await books.listBookmarks(bookId);
    set({ bookmarksByBook: { ...get().bookmarksByBook, [bookId]: list } });
  },
  addBookmark: async (bookId, page, label) => {
    const bookmark = await books.addBookmark(bookId, page, label);
    const existing = get().bookmarksByBook[bookId] ?? [];
    set({ bookmarksByBook: { ...get().bookmarksByBook, [bookId]: [...existing, bookmark] } });
  },
  removeBookmark: async (bookId, id) => {
    const existing = get().bookmarksByBook[bookId] ?? [];
    set({ bookmarksByBook: { ...get().bookmarksByBook, [bookId]: existing.filter((b) => b.id !== id) } });
    await books.deleteBookmark(id);
  },

  loadAnnotations: async (bookId) => {
    const list = await books.listAnnotations(bookId);
    set({ annotationsByBook: { ...get().annotationsByBook, [bookId]: list } });
  },
  upsertAnnotation: async (annotation) => {
    const existing = get().annotationsByBook[annotation.bookId] ?? [];
    set({
      annotationsByBook: {
        ...get().annotationsByBook,
        [annotation.bookId]: replaceById(existing, annotation),
      },
    });
    await books.saveAnnotation(annotation);
  },
  removeAnnotation: async (bookId, id) => {
    const existing = get().annotationsByBook[bookId] ?? [];
    set({ annotationsByBook: { ...get().annotationsByBook, [bookId]: existing.filter((a) => a.id !== id) } });
    await books.deleteAnnotation(id);
  },

  upsertJournalEntry: async (entry) => {
    set({ journalEntries: replaceById(get().journalEntries, entry) });
    await books.saveBookJournalEntry(entry);
  },
  removeJournalEntry: async (id) => {
    set({ journalEntries: get().journalEntries.filter((e) => e.id !== id) });
    await books.deleteBookJournalEntry(id);
  },

  upsertGoal: async (goal) => {
    set({ goals: replaceById(get().goals, goal) });
    await books.saveReadingGoal(goal);
    void get().refreshStats();
  },
  removeGoal: async (id) => {
    set({ goals: get().goals.filter((g) => g.id !== id) });
    await books.deleteReadingGoal(id);
    void get().refreshStats();
  },

  logReadingSession: async (session) => {
    await books.logManualReadingSession(session);
    void get().refreshStats();
  },
}));

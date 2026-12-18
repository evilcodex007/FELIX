import { invoke } from "@tauri-apps/api/core";

/**
 * Thin, typed wrapper around every Phase 5 (Books) Tauri command —
 * following the same one-function-per-command pattern as `lifeos.ts`.
 * No component calls `invoke` directly; everything about the filesystem
 * and the database stays behind the Rust backend.
 */

export type BookStatus = "want_to_read" | "reading" | "completed" | "on_hold" | "dnf";

export interface BookFileRecord {
  filePath: string;
  originalName: string;
  fileHash: string;
  fileSizeBytes: number;
  format: string;
  coverPath: string | null;
  missing: boolean;
  importedAt: string;
}

export interface BookProgressRecord {
  currentPage: number;
  totalPages: number | null;
  percentComplete: number;
  lastReadAt: string | null;
  zoom: number | null;
  fitMode: string;
  scrollMode: string;
  readingMode: string;
}

export interface BookRecord {
  id: string;
  title: string;
  author: string | null;
  status: BookStatus;
  description: string | null;
  genre: string | null;
  publicationYear: number | null;
  publisher: string | null;
  isbn: string | null;
  language: string | null;
  pageCount: number | null;
  rating: number | null;
  favorite: boolean;
  notes: string | null;
  source: "manual" | "import" | "google_books";
  externalId: string | null;
  startedAt: string | null;
  completedAt: string | null;
  addedAt: string;
  updatedAt: string;
  file: BookFileRecord | null;
  progress: BookProgressRecord | null;
  shelfIds: string[];
  tags: string[];
}

export interface BookInput {
  id?: string;
  title: string;
  author?: string | null;
  status: BookStatus;
  description?: string | null;
  genre?: string | null;
  publicationYear?: number | null;
  publisher?: string | null;
  isbn?: string | null;
  language?: string | null;
  pageCount?: number | null;
  rating?: number | null;
  favorite: boolean;
  notes?: string | null;
  source: "manual" | "import" | "google_books";
  externalId?: string | null;
}

export interface BookShelfRecord {
  id: string;
  name: string;
  color: string | null;
  icon: string | null;
  isSystem: boolean;
  sortOrder: number;
  createdAt: string;
  bookCount: number;
}

export interface BookmarkRecord {
  id: string;
  bookId: string;
  page: number;
  label: string | null;
  createdAt: string;
}

export interface AnnotationRecord {
  id: string;
  bookId: string;
  page: number;
  kind: "highlight" | "note";
  excerpt: string;
  selectionText: string | null;
  color: string | null;
  note: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ReadingSessionRecord {
  id: string;
  bookId: string;
  startedAt: string;
  endedAt: string | null;
  pagesRead: number;
  startPage: number | null;
  endPage: number | null;
  durationSeconds: number;
  manual: boolean;
}

export type GoalPeriod = "daily" | "monthly" | "annual";
export type GoalMetric = "books" | "pages" | "minutes";

export interface ReadingGoalRecord {
  id: string;
  period: GoalPeriod;
  metric: GoalMetric;
  target: number;
  year: number;
  month: number | null;
}

export interface JournalEntryRecord {
  id: string;
  bookId: string;
  title: string | null;
  entryType: "reflection" | "quote" | "review";
  content: string;
  page: number | null;
  /** JSON-encoded string array — parse/stringify at the call site. */
  tags: string;
  favorite: boolean;
  entryDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface MonthCount {
  month: string;
  count: number;
}
export interface NameCount {
  name: string;
  count: number;
}
export interface GoalProgress {
  metric: string;
  target: number;
  progress: number;
}

export interface ReadingStats {
  totalBooks: number;
  completedBooks: number;
  currentlyReading: number;
  wantToRead: number;
  totalPagesRead: number;
  totalReadingSeconds: number;
  currentStreakDays: number;
  monthlyBooksCompleted: MonthCount[];
  favouriteGenres: NameCount[];
  frequentAuthors: NameCount[];
  annualGoalProgress: GoalProgress | null;
}

export interface ImportResult {
  originalName: string;
  outcome: "imported" | "duplicate" | "error";
  book: BookRecord | null;
  error: string | null;
}

export interface DiscoveryResult {
  externalId: string;
  title: string;
  author: string | null;
  description: string | null;
  publisher: string | null;
  publicationYear: number | null;
  isbn: string | null;
  pageCount: number | null;
  coverUrl: string | null;
  genre: string | null;
}

// ---------------------------------------------------------------------
// Catalog
// ---------------------------------------------------------------------

export async function listBooks(): Promise<BookRecord[]> {
  return invoke<BookRecord[]>("list_books");
}
export async function getBook(id: string): Promise<BookRecord | null> {
  return invoke<BookRecord | null>("get_book", { id });
}
export async function saveBook(book: BookInput): Promise<BookRecord> {
  return invoke<BookRecord>("save_book", { book });
}
export async function deleteBook(id: string): Promise<void> {
  return invoke("delete_book", { id });
}
export async function setBookStatus(id: string, status: BookStatus): Promise<void> {
  return invoke("set_book_status", { id, status });
}
export async function setBookFavorite(id: string, favorite: boolean): Promise<void> {
  return invoke("set_book_favorite", { id, favorite });
}
export async function setBookTags(bookId: string, tags: string[]): Promise<void> {
  return invoke("set_book_tags", { bookId, tags });
}

// ---------------------------------------------------------------------
// Import / files
// ---------------------------------------------------------------------

export async function importBookFiles(paths: string[]): Promise<ImportResult[]> {
  return invoke<ImportResult[]>("import_book_files", { paths });
}
export async function checkMissingFiles(): Promise<string[]> {
  return invoke<string[]>("check_missing_files");
}
/** Base64-encoded PDF bytes, for pdf.js to load directly in-process. */
export async function readBookFile(bookId: string): Promise<string> {
  return invoke<string>("read_book_file", { bookId });
}

// ---------------------------------------------------------------------
// Reading progress
// ---------------------------------------------------------------------

export async function saveBookProgress(args: {
  bookId: string;
  currentPage: number;
  totalPages?: number | null;
  zoom?: number | null;
  fitMode: string;
  scrollMode: string;
  readingMode: string;
}): Promise<void> {
  return invoke("save_book_progress", args);
}

// ---------------------------------------------------------------------
// Shelves
// ---------------------------------------------------------------------

export async function listShelves(): Promise<BookShelfRecord[]> {
  return invoke<BookShelfRecord[]>("list_shelves");
}
export async function saveShelf(shelf: BookShelfRecord): Promise<void> {
  return invoke("save_shelf", { shelf });
}
export async function deleteShelf(id: string): Promise<void> {
  return invoke("delete_shelf", { id });
}
export async function setShelfMembership(shelfId: string, bookId: string, onShelf: boolean): Promise<void> {
  return invoke("set_shelf_membership", { shelfId, bookId, onShelf });
}

// ---------------------------------------------------------------------
// Bookmarks + annotations
// ---------------------------------------------------------------------

export async function listBookmarks(bookId: string): Promise<BookmarkRecord[]> {
  return invoke<BookmarkRecord[]>("list_bookmarks", { bookId });
}
export async function addBookmark(bookId: string, page: number, label?: string | null): Promise<BookmarkRecord> {
  return invoke<BookmarkRecord>("add_bookmark", { bookId, page, label: label ?? null });
}
export async function deleteBookmark(id: string): Promise<void> {
  return invoke("delete_bookmark", { id });
}

export async function listAnnotations(bookId: string): Promise<AnnotationRecord[]> {
  return invoke<AnnotationRecord[]>("list_annotations", { bookId });
}
export async function saveAnnotation(annotation: AnnotationRecord): Promise<void> {
  return invoke("save_annotation", { annotation });
}
export async function deleteAnnotation(id: string): Promise<void> {
  return invoke("delete_annotation", { id });
}

// ---------------------------------------------------------------------
// Reading tracker
// ---------------------------------------------------------------------

export async function listReadingSessions(bookId?: string): Promise<ReadingSessionRecord[]> {
  return invoke<ReadingSessionRecord[]>("list_reading_sessions", { bookId: bookId ?? null });
}
export async function startReadingSession(bookId: string, startPage?: number | null): Promise<ReadingSessionRecord> {
  return invoke<ReadingSessionRecord>("start_reading_session", { bookId, startPage: startPage ?? null });
}
export async function endReadingSession(id: string, endPage?: number | null): Promise<void> {
  return invoke("end_reading_session", { id, endPage: endPage ?? null });
}
export async function logManualReadingSession(args: {
  bookId: string;
  pagesRead: number;
  durationMinutes: number;
  occurredOn?: string | null;
}): Promise<void> {
  return invoke("log_manual_reading_session", { ...args, occurredOn: args.occurredOn ?? null });
}
export async function deleteReadingSession(id: string): Promise<void> {
  return invoke("delete_reading_session", { id });
}

// ---------------------------------------------------------------------
// Goals
// ---------------------------------------------------------------------

export async function listReadingGoals(): Promise<ReadingGoalRecord[]> {
  return invoke<ReadingGoalRecord[]>("list_reading_goals");
}
export async function saveReadingGoal(goal: ReadingGoalRecord): Promise<void> {
  return invoke("save_reading_goal", { goal });
}
export async function deleteReadingGoal(id: string): Promise<void> {
  return invoke("delete_reading_goal", { id });
}

// ---------------------------------------------------------------------
// Reading journal
// ---------------------------------------------------------------------

export async function listBookJournalEntries(bookId?: string): Promise<JournalEntryRecord[]> {
  return invoke<JournalEntryRecord[]>("list_book_journal_entries", { bookId: bookId ?? null });
}
export async function saveBookJournalEntry(entry: JournalEntryRecord): Promise<void> {
  return invoke("save_book_journal_entry", { entry });
}
export async function deleteBookJournalEntry(id: string): Promise<void> {
  return invoke("delete_book_journal_entry", { id });
}

// ---------------------------------------------------------------------
// Statistics
// ---------------------------------------------------------------------

export async function getReadingStats(): Promise<ReadingStats> {
  return invoke<ReadingStats>("get_reading_stats");
}

// ---------------------------------------------------------------------
// Discovery (Google Books — metadata only, never a file source)
// ---------------------------------------------------------------------

export async function searchBookMetadata(query: string): Promise<DiscoveryResult[]> {
  return invoke<DiscoveryResult[]>("search_book_metadata", { query });
}
export async function addDiscoveredBook(result: DiscoveryResult): Promise<BookRecord> {
  return invoke<BookRecord>("add_discovered_book", { result });
}

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  Bookmark as BookmarkIcon,
  BookmarkCheck,
  ChevronLeft,
  ChevronRight,
  Highlighter,
  Maximize2,
  Minimize2,
  Minus,
  NotebookPen,
  Plus,
  Rows,
  Search,
  StickyNote,
  X,
} from "lucide-react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { pdfjsLib, base64ToUint8Array } from "./pdfWorker";
import { applyHighlight, clearHighlightMarks, getSelectionTextWithin } from "./textHighlight";
import * as booksApi from "@/services/books";
import { useBooksStore } from "@/stores/booksStore";
import type { BookRecord, AnnotationRecord } from "@/services/books";
import "./reader.css";

type FitMode = "fit-width" | "fit-page" | "custom";
type ScrollMode = "single" | "continuous";
type ReadingMode = "theme" | "light" | "dark" | "warm" | "sepia";

const HIGHLIGHT_COLORS = [
  { id: "gold", value: "rgba(212, 162, 76, 0.55)" },
  { id: "forest", value: "rgba(76, 154, 106, 0.5)" },
  { id: "rose", value: "rgba(193, 70, 47, 0.42)" },
  { id: "sky", value: "rgba(96, 150, 196, 0.45)" },
];

const READING_MODE_STYLES: Record<Exclude<ReadingMode, "theme">, { pageBg: string; filter: string }> = {
  light: { pageBg: "#ffffff", filter: "none" },
  dark: { pageBg: "#1a1a1a", filter: "invert(0.92) hue-rotate(180deg)" },
  warm: { pageBg: "#f3e9d7", filter: "sepia(0.15)" },
  sepia: { pageBg: "#e9dcc3", filter: "sepia(0.45) contrast(0.95)" },
};

interface PageRenderState {
  canvas: HTMLCanvasElement | null;
  textLayerDiv: HTMLDivElement | null;
  width: number;
  height: number;
  rendered: boolean;
}

export function PdfReader({ book, onClose }: { book: BookRecord; onClose: () => void }) {
  const annotationsByBook = useBooksStore((s) => s.annotationsByBook);
  const bookmarksByBook = useBooksStore((s) => s.bookmarksByBook);
  const loadAnnotations = useBooksStore((s) => s.loadAnnotations);
  const loadBookmarks = useBooksStore((s) => s.loadBookmarks);
  const upsertAnnotation = useBooksStore((s) => s.upsertAnnotation);
  const removeAnnotation = useBooksStore((s) => s.removeAnnotation);
  const addBookmarkAction = useBooksStore((s) => s.addBookmark);
  const removeBookmarkAction = useBooksStore((s) => s.removeBookmark);

  const annotations = annotationsByBook[book.id] ?? [];
  const bookmarks = bookmarksByBook[book.id] ?? [];

  const [pdf, setPdf] = useState<PDFDocumentProxy | null>(null);
  const [numPages, setNumPages] = useState(0);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [page, setPage] = useState(book.progress?.currentPage || 1);
  const [zoom, setZoom] = useState(book.progress?.zoom || 1.1);
  const [fitMode, setFitMode] = useState<FitMode>((book.progress?.fitMode as FitMode) || "fit-width");
  const [scrollMode, setScrollMode] = useState<ScrollMode>((book.progress?.scrollMode as ScrollMode) || "single");
  const [readingMode, setReadingMode] = useState<ReadingMode>((book.progress?.readingMode as ReadingMode) || "theme");
  const [fullscreen, setFullscreen] = useState(false);
  const [sidebar, setSidebar] = useState<"none" | "bookmarks" | "annotations" | "search">("none");
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState<{ page: number; snippet: string }[]>([]);
  const [searching, setSearching] = useState(false);
  const [noSelectableText, setNoSelectableText] = useState(false);
  const [selectionToolbar, setSelectionToolbar] = useState<{ x: number; y: number; text: string } | null>(null);
  const [noteDraft, setNoteDraft] = useState<{ page: number; content: string } | null>(null);
  const [sessionId, setSessionId] = useState<string | null>(null);

  const containerRef = useRef<HTMLDivElement>(null);
  const pageRefs = useRef<Map<number, PageRenderState>>(new Map());
  const pageTextCache = useRef<Map<number, string>>(new Map());
  const startPageRef = useRef(page);

  // --- Load the document -------------------------------------------------
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const base64 = await booksApi.readBookFile(book.id);
        const bytes = base64ToUint8Array(base64);
        const task = pdfjsLib.getDocument({ data: bytes });
        const doc = await task.promise;
        if (cancelled) return;
        setPdf(doc);
        setNumPages(doc.numPages);
      } catch (err) {
        if (!cancelled) setLoadError(err instanceof Error ? err.message : String(err));
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [book.id]);

  // --- Reading session + bookmarks/annotations ---------------------------
  useEffect(() => {
    void loadAnnotations(book.id);
    void loadBookmarks(book.id);
    booksApi.startReadingSession(book.id, page).then((s) => setSessionId(s.id));
    return () => {
      // Fire-and-forget on unmount; the session row still gets an end time.
      setSessionId((id) => {
        if (id) void booksApi.endReadingSession(id, startPageRef.current);
        return id;
      });
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [book.id]);

  useEffect(() => {
    startPageRef.current = page;
  }, [page]);

  // --- Save progress (debounced) -----------------------------------------
  useEffect(() => {
    if (!pdf) return;
    const t = setTimeout(() => {
      void booksApi.saveBookProgress({
        bookId: book.id,
        currentPage: page,
        totalPages: numPages,
        zoom,
        fitMode,
        scrollMode,
        readingMode,
      });
    }, 600);
    return () => clearTimeout(t);
  }, [book.id, page, numPages, zoom, fitMode, scrollMode, readingMode, pdf]);

  // --- Fullscreen ----------------------------------------------------------
  useEffect(() => {
    if (fullscreen) containerRef.current?.requestFullscreen?.().catch(() => {});
    else if (document.fullscreenElement) document.exitFullscreen?.().catch(() => {});
  }, [fullscreen]);

  // --- Keyboard shortcuts --------------------------------------------------
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if (noteDraft) return;
      if (e.key === "ArrowRight" || e.key === "PageDown") goTo(page + 1);
      else if (e.key === "ArrowLeft" || e.key === "PageUp") goTo(page - 1);
      else if (e.key === "+" || e.key === "=") setZoom((z) => Math.min(3, z + 0.1));
      else if (e.key === "-") setZoom((z) => Math.max(0.4, z - 0.1));
      else if (e.key.toLowerCase() === "f") setFullscreen((f) => !f);
      else if (e.key === "Escape") {
        if (fullscreen) setFullscreen(false);
        else onClose();
      }
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, numPages, fullscreen, noteDraft]);

  const goTo = useCallback(
    (p: number) => setPage(Math.min(numPages || 1, Math.max(1, p))),
    [numPages],
  );

  // --- Render a page's canvas + text layer --------------------------------
  const renderPage = useCallback(
    async (pageNum: number, canvas: HTMLCanvasElement, textLayerDiv: HTMLDivElement) => {
      if (!pdf) return;
      const pdfPage = await pdf.getPage(pageNum);
      const baseViewport = pdfPage.getViewport({ scale: 1 });
      let scale = zoom;
      const containerWidth = containerRef.current?.clientWidth ?? 800;
      if (fitMode === "fit-width") scale = (containerWidth - 64) / baseViewport.width;
      else if (fitMode === "fit-page") {
        const containerHeight = containerRef.current?.clientHeight ?? 900;
        scale = Math.min((containerHeight - 64) / baseViewport.height, (containerWidth - 64) / baseViewport.width);
      }
      const viewport = pdfPage.getViewport({ scale });
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      canvas.style.width = `${viewport.width}px`;
      canvas.style.height = `${viewport.height}px`;
      await pdfPage.render({ canvasContext: ctx, viewport }).promise;

      textLayerDiv.innerHTML = "";
      textLayerDiv.style.width = `${viewport.width}px`;
      textLayerDiv.style.height = `${viewport.height}px`;
      const textContent = await pdfPage.getTextContent();
      // Only the currently-viewed page should drive the banner — in
      // continuous mode several pages render in the background, and an
      // off-screen page's text layer shouldn't flip the banner for the
      // page the user is actually looking at.
      if (pageNum === startPageRef.current) {
        setNoSelectableText(textContent.items.length === 0);
      }
      if (textContent.items.length > 0) {
        const layer = new pdfjsLib.TextLayer({
          textContentSource: textContent,
          container: textLayerDiv,
          viewport,
        });
        await layer.render();
      }

      // Re-apply any saved highlights for this page.
      const pageAnnotations = annotations.filter((a) => a.page === pageNum && a.kind === "highlight" && a.selectionText);
      clearHighlightMarks(textLayerDiv);
      for (const a of pageAnnotations) {
        if (a.selectionText) applyHighlight(textLayerDiv, a.selectionText, a.color || HIGHLIGHT_COLORS[0].value);
      }

      return { width: viewport.width, height: viewport.height };
    },
    [pdf, zoom, fitMode, annotations],
  );

  // --- Single-page render --------------------------------------------------
  const singleCanvasRef = useRef<HTMLCanvasElement>(null);
  const singleTextLayerRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (scrollMode !== "single" || !pdf || !singleCanvasRef.current || !singleTextLayerRef.current) return;
    void renderPage(page, singleCanvasRef.current, singleTextLayerRef.current);
  }, [scrollMode, pdf, page, renderPage]);

  // --- Continuous-mode lazy rendering via IntersectionObserver -----------
  const continuousRefs = useRef<Map<number, { wrapper: HTMLDivElement; canvas: HTMLCanvasElement; text: HTMLDivElement }>>(
    new Map(),
  );
  useEffect(() => {
    if (scrollMode !== "continuous" || !pdf) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const pageNum = Number((entry.target as HTMLElement).dataset.page);
          if (entry.isIntersecting) {
            const refs = continuousRefs.current.get(pageNum);
            if (refs && !pageRefs.current.get(pageNum)?.rendered) {
              void renderPage(pageNum, refs.canvas, refs.text).then(() => {
                pageRefs.current.set(pageNum, { canvas: refs.canvas, textLayerDiv: refs.text, width: 0, height: 0, rendered: true });
              });
            }
            if (entry.intersectionRatio > 0.5) setPage(pageNum);
          }
        }
      },
      { root: containerRef.current, threshold: [0, 0.5] },
    );
    continuousRefs.current.forEach((refs) => observer.observe(refs.wrapper));
    return () => observer.disconnect();
  }, [scrollMode, pdf, numPages, renderPage]);

  // --- Text selection -> highlight toolbar --------------------------------
  const activeTextLayer = scrollMode === "single" ? singleTextLayerRef.current : null;
  const handleMouseUp = useCallback(() => {
    const layer = activeTextLayer;
    if (!layer) return;
    const text = getSelectionTextWithin(layer);
    if (!text) {
      setSelectionToolbar(null);
      return;
    }
    const selection = window.getSelection();
    const rect = selection?.getRangeAt(0).getBoundingClientRect();
    const containerRect = containerRef.current?.getBoundingClientRect();
    if (rect && containerRect) {
      setSelectionToolbar({
        x: rect.left - containerRect.left + rect.width / 2,
        y: rect.top - containerRect.top - 44,
        text,
      });
    }
  }, [activeTextLayer]);

  const createHighlight = useCallback(
    (color: string) => {
      if (!selectionToolbar) return;
      const annotation: AnnotationRecord = {
        id: crypto.randomUUID(),
        bookId: book.id,
        page,
        kind: "highlight",
        excerpt: selectionToolbar.text.slice(0, 280),
        selectionText: selectionToolbar.text,
        color,
        note: null,
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      void upsertAnnotation(annotation);
      if (activeTextLayer) applyHighlight(activeTextLayer, selectionToolbar.text, color);
      window.getSelection()?.removeAllRanges();
      setSelectionToolbar(null);
    },
    [selectionToolbar, book.id, page, upsertAnnotation, activeTextLayer],
  );

  const openNoteFromSelection = useCallback(() => {
    if (!selectionToolbar) return;
    setNoteDraft({ page, content: "" });
    setSelectionToolbar(null);
  }, [selectionToolbar, page]);

  // --- Search within document ----------------------------------------------
  const runSearch = useCallback(
    async (query: string) => {
      setSearchQuery(query);
      if (!pdf || !query.trim()) {
        setSearchResults([]);
        return;
      }
      setSearching(true);
      const results: { page: number; snippet: string }[] = [];
      const needle = query.toLowerCase();
      for (let p = 1; p <= numPages; p++) {
        let text = pageTextCache.current.get(p);
        if (text === undefined) {
          const pdfPage = await pdf.getPage(p);
          const content = await pdfPage.getTextContent();
          text = content.items.map((it) => ("str" in it ? it.str : "")).join(" ");
          pageTextCache.current.set(p, text);
        }
        const idx = text.toLowerCase().indexOf(needle);
        if (idx !== -1) {
          const start = Math.max(0, idx - 40);
          const snippet = `${start > 0 ? "…" : ""}${text.slice(start, idx + needle.length + 40)}…`;
          results.push({ page: p, snippet });
        }
        if (results.length >= 40) break;
      }
      setSearchResults(results);
      setSearching(false);
    },
    [pdf, numPages],
  );

  const bookmarkedOnThisPage = bookmarks.find((b) => b.page === page);
  const annotationsOnPage = useMemo(() => annotations.filter((a) => a.page === page), [annotations, page]);

  const modeStyle = readingMode === "theme" ? null : READING_MODE_STYLES[readingMode];

  if (loadError) {
    return (
      <div className="reader-shell flex items-center justify-center">
        <div className="felix-surface rounded-[var(--felix-radius-lg)] p-8 max-w-md text-center">
          <p className="felix-heading text-lg mb-2">This file couldn't be opened</p>
          <p className="text-sm mb-4" style={{ color: "var(--felix-text-secondary)" }}>
            {loadError}
          </p>
          <button className="felix-focus-ring px-4 py-2 rounded-[var(--felix-radius-md)]" style={{ background: "var(--felix-primary)", color: "white" }} onClick={onClose}>
            Back to library
          </button>
        </div>
      </div>
    );
  }

  return (
    <div ref={containerRef} className="reader-shell flex flex-col h-full" style={modeStyle ? { background: modeStyle.pageBg } : undefined}>
      <header className="reader-toolbar flex items-center gap-2 px-4 py-2 flex-wrap">
        <button className="reader-btn" onClick={onClose} title="Back to library">
          <ArrowLeft size={16} />
        </button>
        <div className="min-w-0 mr-2">
          <div className="text-sm font-medium truncate max-w-[220px]" style={{ color: "var(--felix-text-primary)" }}>
            {book.title}
          </div>
        </div>

        <div className="flex items-center gap-1 reader-group">
          <button className="reader-btn" onClick={() => goTo(page - 1)} disabled={page <= 1} title="Previous page">
            <ChevronLeft size={16} />
          </button>
          <input
            className="reader-page-input"
            value={page}
            onChange={(e) => {
              const n = Number(e.target.value.replace(/[^0-9]/g, ""));
              if (n) goTo(n);
            }}
          />
          <span className="text-xs opacity-70">/ {numPages || "…"}</span>
          <button className="reader-btn" onClick={() => goTo(page + 1)} disabled={page >= numPages} title="Next page">
            <ChevronRight size={16} />
          </button>
        </div>

        <div className="flex items-center gap-1 reader-group">
          <button className="reader-btn" onClick={() => { setFitMode("custom"); setZoom((z) => Math.max(0.4, z - 0.1)); }} title="Zoom out">
            <Minus size={14} />
          </button>
          <span className="text-xs w-10 text-center opacity-70">{Math.round(zoom * 100)}%</span>
          <button className="reader-btn" onClick={() => { setFitMode("custom"); setZoom((z) => Math.min(3, z + 0.1)); }} title="Zoom in">
            <Plus size={14} />
          </button>
          <select className="reader-select" value={fitMode} onChange={(e) => setFitMode(e.target.value as FitMode)}>
            <option value="fit-width">Fit width</option>
            <option value="fit-page">Fit page</option>
            <option value="custom">Custom zoom</option>
          </select>
        </div>

        <div className="flex items-center gap-1 reader-group">
          <button
            className="reader-btn"
            onClick={() => setScrollMode((m) => (m === "single" ? "continuous" : "single"))}
            title="Toggle continuous scroll"
          >
            <Rows size={16} style={{ opacity: scrollMode === "continuous" ? 1 : 0.5 }} />
          </button>
          <select className="reader-select" value={readingMode} onChange={(e) => setReadingMode(e.target.value as ReadingMode)}>
            <option value="theme">Theme</option>
            <option value="light">Light</option>
            <option value="dark">Dark</option>
            <option value="warm">Warm</option>
            <option value="sepia">Sepia</option>
          </select>
        </div>

        <div className="flex items-center gap-1 reader-group ml-auto">
          <button
            className="reader-btn"
            onClick={() => {
              if (bookmarkedOnThisPage) void removeBookmarkAction(book.id, bookmarkedOnThisPage.id);
              else void addBookmarkAction(book.id, page);
            }}
            title={bookmarkedOnThisPage ? "Remove bookmark" : "Bookmark this page"}
          >
            {bookmarkedOnThisPage ? <BookmarkCheck size={16} /> : <BookmarkIcon size={16} />}
          </button>
          <button className="reader-btn" onClick={() => setSidebar(sidebar === "bookmarks" ? "none" : "bookmarks")} title="Bookmarks">
            <NotebookPen size={16} style={{ opacity: sidebar === "bookmarks" ? 1 : 0.6 }} />
          </button>
          <button className="reader-btn" onClick={() => setSidebar(sidebar === "annotations" ? "none" : "annotations")} title="Highlights & notes">
            <Highlighter size={16} style={{ opacity: sidebar === "annotations" ? 1 : 0.6 }} />
          </button>
          <button className="reader-btn" onClick={() => setSidebar(sidebar === "search" ? "none" : "search")} title="Search">
            <Search size={16} style={{ opacity: sidebar === "search" ? 1 : 0.6 }} />
          </button>
          <button className="reader-btn" onClick={() => setFullscreen((f) => !f)} title="Fullscreen / distraction-free">
            {fullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </button>
        </div>
      </header>

      <div className="flex flex-1 min-h-0">
        <div className="flex-1 overflow-auto reader-scroll relative" onMouseUp={handleMouseUp}>
          {!pdf && (
            <div className="flex items-center justify-center h-full">
              <div className="felix-skeleton" style={{ width: 480, height: 640 }} />
            </div>
          )}

          {pdf && scrollMode === "single" && (
            <div className="reader-page-wrapper">
              <div className="reader-page-stack">
                <canvas ref={singleCanvasRef} className="reader-canvas" />
                <div ref={singleTextLayerRef} className="reader-text-layer" />
              </div>
            </div>
          )}

          {pdf && scrollMode === "continuous" && (
            <div className="reader-page-wrapper flex flex-col gap-6 py-6">
              {Array.from({ length: numPages }, (_, i) => i + 1).map((p) => (
                <div
                  key={p}
                  data-page={p}
                  className="reader-page-stack"
                  ref={(el) => {
                    if (!el) return;
                    const canvas = el.querySelector("canvas") as HTMLCanvasElement;
                    const text = el.querySelector(".reader-text-layer") as HTMLDivElement;
                    continuousRefs.current.set(p, { wrapper: el, canvas, text });
                  }}
                >
                  <canvas className="reader-canvas" />
                  <div className="reader-text-layer" />
                </div>
              ))}
            </div>
          )}

          {selectionToolbar && (
            <div
              className="reader-selection-toolbar"
              style={{ left: selectionToolbar.x, top: Math.max(8, selectionToolbar.y) }}
            >
              {HIGHLIGHT_COLORS.map((c) => (
                <button
                  key={c.id}
                  className="reader-swatch"
                  style={{ background: c.value }}
                  onClick={() => createHighlight(c.value)}
                  title={`Highlight ${c.id}`}
                />
              ))}
              <button className="reader-btn" onClick={openNoteFromSelection} title="Add a note instead">
                <StickyNote size={14} />
              </button>
              <button className="reader-btn" onClick={() => setSelectionToolbar(null)} title="Dismiss">
                <X size={14} />
              </button>
            </div>
          )}

          {noSelectableText && (
            <div className="reader-limitation-banner">
              This page doesn't have selectable text (likely a scanned image), so highlighting isn't available
              here — bookmarks and notes still work.
            </div>
          )}
        </div>

        {sidebar !== "none" && (
          <aside className="reader-sidebar">
            <div className="flex items-center justify-between mb-3">
              <h3 className="felix-heading text-sm">
                {sidebar === "bookmarks" ? "Bookmarks" : sidebar === "annotations" ? "Highlights & notes" : "Search in this book"}
              </h3>
              <button className="reader-btn" onClick={() => setSidebar("none")}>
                <X size={14} />
              </button>
            </div>

            {sidebar === "bookmarks" && (
              <div className="flex flex-col gap-2">
                {bookmarks.length === 0 && <p className="reader-empty">No bookmarks yet. Use the bookmark icon while reading.</p>}
                {bookmarks
                  .slice()
                  .sort((a, b) => a.page - b.page)
                  .map((b) => (
                    <button key={b.id} className="reader-list-item" onClick={() => goTo(b.page)}>
                      <span>Page {b.page}</span>
                      {b.label && <span className="opacity-60 truncate">{b.label}</span>}
                    </button>
                  ))}
              </div>
            )}

            {sidebar === "annotations" && (
              <div className="flex flex-col gap-2">
                {annotations.length === 0 && (
                  <p className="reader-empty">Select text while reading to highlight it, or add a standalone note.</p>
                )}
                {annotations
                  .slice()
                  .sort((a, b) => a.page - b.page)
                  .map((a) => (
                    <div key={a.id} className="reader-annotation-card">
                      <button className="text-left flex-1" onClick={() => goTo(a.page)}>
                        {a.kind === "highlight" && <span className="reader-swatch-inline" style={{ background: a.color || "" }} />}
                        <span className="text-xs opacity-60 mr-1">p.{a.page}</span>
                        <span className="text-sm">{a.excerpt}</span>
                        {a.note && <div className="text-xs opacity-70 mt-1">{a.note}</div>}
                      </button>
                      <button className="reader-btn" onClick={() => void removeAnnotation(book.id, a.id)}>
                        <X size={12} />
                      </button>
                    </div>
                  ))}
              </div>
            )}

            {sidebar === "search" && (
              <div className="flex flex-col gap-2">
                <input
                  className="reader-search-input"
                  placeholder="Search this document…"
                  value={searchQuery}
                  onChange={(e) => void runSearch(e.target.value)}
                  autoFocus
                />
                {searching && <p className="reader-empty">Searching…</p>}
                {!searching &&
                  searchResults.map((r, i) => (
                    <button key={i} className="reader-list-item items-start" onClick={() => goTo(r.page)}>
                      <span className="text-xs opacity-60">p.{r.page}</span>
                      <span className="text-xs opacity-90">{r.snippet}</span>
                    </button>
                  ))}
                {!searching && searchQuery && searchResults.length === 0 && (
                  <p className="reader-empty">No matches found.</p>
                )}
              </div>
            )}
          </aside>
        )}
      </div>

      <footer className="reader-toolbar px-4 py-1.5 flex items-center justify-between text-xs opacity-70">
        <span>
          {annotationsOnPage.length > 0
            ? `${annotationsOnPage.length} highlight${annotationsOnPage.length > 1 ? "s" : ""}/note${annotationsOnPage.length > 1 ? "s" : ""} on this page`
            : ""}
        </span>
        <span>{numPages ? `${Math.round((page / numPages) * 100)}% through` : ""}</span>
      </footer>

      {noteDraft && (
        <div className="reader-note-modal-backdrop" onClick={() => setNoteDraft(null)}>
          <div className="reader-note-modal felix-surface-raised" onClick={(e) => e.stopPropagation()}>
            <h3 className="felix-heading text-sm mb-2">Add a note — page {noteDraft.page}</h3>
            <textarea
              autoFocus
              className="reader-note-textarea"
              placeholder="Write a thought about this page…"
              value={noteDraft.content}
              onChange={(e) => setNoteDraft({ ...noteDraft, content: e.target.value })}
            />
            <div className="flex justify-end gap-2 mt-3">
              <button className="reader-btn" onClick={() => setNoteDraft(null)}>
                Cancel
              </button>
              <button
                className="reader-btn-primary"
                disabled={!noteDraft.content.trim()}
                onClick={() => {
                  void upsertAnnotation({
                    id: crypto.randomUUID(),
                    bookId: book.id,
                    page: noteDraft.page,
                    kind: "note",
                    excerpt: noteDraft.content.slice(0, 280),
                    selectionText: null,
                    color: null,
                    note: noteDraft.content,
                    createdAt: new Date().toISOString(),
                    updatedAt: new Date().toISOString(),
                  });
                  setNoteDraft(null);
                }}
              >
                Save note
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

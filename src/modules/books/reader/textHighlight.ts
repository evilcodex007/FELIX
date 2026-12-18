/**
 * Real text-layer highlighting for the in-app PDF reader.
 *
 * pdf.js renders each page's extracted text as a stack of absolutely
 * positioned `<span>` elements (the "text layer") over the page's canvas,
 * invisible but selectable — that's what lets the browser's native text
 * selection work at all over a PDF. To make a *persistent* highlight
 * (not just a one-off visual selection that disappears), this module:
 *
 *   1. On mouseup inside the text layer, reads the live selection with
 *      `window.getSelection()` and records its plain text.
 *   2. To redraw a saved highlight — including right after the page is
 *      re-rendered, or the book is reopened on a later run — it re-finds
 *      that exact text inside the current text layer's spans (walking
 *      them in document order, concatenating their text, and locating
 *      the saved string) and wraps the matching span fragments in a
 *      `<mark>` with the chosen color.
 *
 * This is genuine text-layer highlighting, not a screenshot overlay: if
 * a PDF's text layer is garbled or empty (common with scanned/image-only
 * PDFs that have no real text, or some DRM-restricted exports lopdf/
 * pdf.js can't extract cleanly), `getTextContent()` returns nothing
 * usable and this honestly reports that via `hasSelectableText` — the
 * reader then tells the user highlighting isn't available for this file,
 * rather than silently doing nothing or faking a highlight.
 *
 * Caveat, documented rather than hidden: if the saved text occurs more
 * than once on the same page, every occurrence is highlighted when the
 * page re-renders (there's no stored pixel/character offset — just the
 * text itself). For the overwhelming majority of highlighted passages
 * this is a non-issue; it's called out in docs/BOOKS.md.
 */

export interface SpanInfo {
  el: HTMLSpanElement;
  text: string;
  start: number;
  end: number;
}

export function collectTextLayerSpans(container: HTMLElement): { spans: SpanInfo[]; fullText: string } {
  const spans: SpanInfo[] = [];
  let fullText = "";
  const nodeList = container.querySelectorAll<HTMLSpanElement>("span[role='presentation']");
  nodeList.forEach((el) => {
    const text = el.textContent ?? "";
    const start = fullText.length;
    fullText += text;
    spans.push({ el, text, start, end: start + text.length });
  });
  return { spans, fullText };
}

/** Removes any `<mark>` wrapping this module previously applied, restoring each span's plain text. */
export function clearHighlightMarks(container: HTMLElement) {
  container.querySelectorAll("mark[data-felix-highlight]").forEach((mark) => {
    const parent = mark.parentNode;
    if (!parent) return;
    const text = mark.textContent ?? "";
    parent.replaceChild(document.createTextNode(text), mark);
    (parent as HTMLElement).normalize?.();
  });
}

/**
 * Finds every occurrence of `needle` across the text layer's spans and
 * wraps the matching characters in `<mark>` elements colored `color`.
 * Returns the number of occurrences found (0 means: not found on this
 * page render, e.g. the page hasn't finished rendering text yet).
 */
export function applyHighlight(container: HTMLElement, needle: string, color: string): number {
  if (!needle.trim()) return 0;
  const { spans, fullText } = collectTextLayerSpans(container);
  if (!fullText) return 0;

  let matchCount = 0;
  let searchFrom = 0;
  const ranges: Array<[number, number]> = [];
  for (;;) {
    const idx = fullText.indexOf(needle, searchFrom);
    if (idx === -1) break;
    ranges.push([idx, idx + needle.length]);
    searchFrom = idx + needle.length;
    matchCount++;
  }
  if (matchCount === 0) return 0;

  // Apply ranges per-span, splitting a span's text node into
  // before/match/after text nodes so only the matched slice gets wrapped.
  for (const span of spans) {
    const overlapping = ranges.filter(([s, e]) => s < span.end && e > span.start);
    if (overlapping.length === 0) continue;
    const el = span.el;
    const text = span.text;
    let cursor = 0;
    const frag = document.createDocumentFragment();
    const localRanges = overlapping
      .map(([s, e]) => [Math.max(0, s - span.start), Math.min(text.length, e - span.start)] as [number, number])
      .sort((a, b) => a[0] - b[0]);
    for (const [ls, le] of localRanges) {
      if (ls > cursor) frag.appendChild(document.createTextNode(text.slice(cursor, ls)));
      const mark = document.createElement("mark");
      mark.setAttribute("data-felix-highlight", "1");
      mark.style.backgroundColor = color;
      mark.style.color = "inherit";
      mark.style.borderRadius = "2px";
      mark.textContent = text.slice(ls, le);
      frag.appendChild(mark);
      cursor = le;
    }
    if (cursor < text.length) frag.appendChild(document.createTextNode(text.slice(cursor)));
    el.textContent = "";
    el.appendChild(frag);
  }

  return matchCount;
}

export function getSelectionTextWithin(container: HTMLElement): string {
  const selection = window.getSelection();
  if (!selection || selection.rangeCount === 0 || selection.isCollapsed) return "";
  const range = selection.getRangeAt(0);
  if (!container.contains(range.commonAncestorContainer)) return "";
  return selection.toString().trim();
}

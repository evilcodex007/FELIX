import { describe, expect, it } from "vitest";
import { applyHighlight, clearHighlightMarks, collectTextLayerSpans } from "@/modules/books/reader/textHighlight";

function buildTextLayer(words: string[]): HTMLDivElement {
  const container = document.createElement("div");
  for (const word of words) {
    const span = document.createElement("span");
    span.setAttribute("role", "presentation");
    span.textContent = word;
    container.appendChild(span);
  }
  return container;
}

describe("textHighlight", () => {
  it("collectTextLayerSpans concatenates span text in document order", () => {
    const container = buildTextLayer(["The ", "quick ", "fox"]);
    const { fullText, spans } = collectTextLayerSpans(container);
    expect(fullText).toBe("The quick fox");
    expect(spans).toHaveLength(3);
    expect(spans[1].start).toBe(4);
    expect(spans[1].end).toBe(10);
  });

  it("applyHighlight wraps a match that falls within a single span", () => {
    const container = buildTextLayer(["The quick brown fox"]);
    const count = applyHighlight(container, "quick", "yellow");
    expect(count).toBe(1);
    const mark = container.querySelector("mark[data-felix-highlight]");
    expect(mark?.textContent).toBe("quick");
    expect((mark as HTMLElement).style.backgroundColor).toBe("yellow");
  });

  it("applyHighlight wraps a match that spans multiple spans", () => {
    const container = buildTextLayer(["The qui", "ck brown", " fox"]);
    const count = applyHighlight(container, "quick brown", "gold");
    expect(count).toBe(1);
    const marks = Array.from(container.querySelectorAll("mark[data-felix-highlight]"));
    expect(marks.map((m) => m.textContent).join("")).toBe("quick brown");
  });

  it("applyHighlight highlights every occurrence of the text on the page", () => {
    const container = buildTextLayer(["cat cat cat"]);
    const count = applyHighlight(container, "cat", "red");
    expect(count).toBe(3);
    expect(container.querySelectorAll("mark[data-felix-highlight]")).toHaveLength(3);
  });

  it("applyHighlight returns 0 when the text has no selectable content", () => {
    const container = buildTextLayer([]);
    expect(applyHighlight(container, "anything", "red")).toBe(0);
  });

  it("applyHighlight returns 0 when the needle isn't found", () => {
    const container = buildTextLayer(["nothing to see here"]);
    expect(applyHighlight(container, "missing", "red")).toBe(0);
  });

  it("clearHighlightMarks restores the original plain text", () => {
    const container = buildTextLayer(["The quick brown fox"]);
    applyHighlight(container, "quick", "yellow");
    expect(container.querySelector("mark[data-felix-highlight]")).not.toBeNull();
    clearHighlightMarks(container);
    expect(container.querySelector("mark[data-felix-highlight]")).toBeNull();
    expect(container.textContent).toBe("The quick brown fox");
  });
});

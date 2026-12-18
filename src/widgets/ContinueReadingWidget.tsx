import { useEffect, useMemo } from "react";
import { BookOpen } from "lucide-react";
import { useBooksStore } from "@/stores/booksStore";

export function ContinueReadingWidget() {
  const books = useBooksStore((s) => s.books);
  const loaded = useBooksStore((s) => s.loaded);
  const hydrate = useBooksStore((s) => s.hydrate);

  useEffect(() => {
    if (!loaded) void hydrate();
  }, [loaded, hydrate]);

  const current = useMemo(
    () =>
      books
        .filter((b) => b.status === "reading" && b.file)
        .sort((a, b) => (b.progress?.lastReadAt || "").localeCompare(a.progress?.lastReadAt || ""))[0],
    [books],
  );

  return (
    <div
      className="rounded-2xl px-4 py-3.5 backdrop-blur-md w-52 select-none"
      style={{ background: "var(--felix-widget-bg)", border: "1px solid var(--felix-widget-border)" }}
    >
      <div className="flex items-center gap-1.5 mb-2">
        <BookOpen size={13} color="var(--felix-accent)" />
        <span className="text-xs font-semibold" style={{ color: "var(--felix-text-primary)" }}>
          Continue Reading
        </span>
      </div>
      {current ? (
        <>
          <div className="text-sm font-display truncate" style={{ color: "var(--felix-text-primary)", fontFamily: "var(--felix-font-display)" }}>
            {current.title}
          </div>
          <div className="text-[0.65rem] mt-0.5 truncate" style={{ color: "var(--felix-text-secondary)" }}>
            {current.author || " "}
          </div>
          <div className="h-1.5 rounded-full overflow-hidden mt-2" style={{ background: "var(--felix-border)" }}>
            <div
              className="h-full rounded-full"
              style={{ width: `${current.progress?.percentComplete ?? 0}%`, background: "var(--felix-accent)" }}
            />
          </div>
          <div className="text-[0.6rem] mt-1" style={{ color: "var(--felix-text-muted)" }}>
            {Math.round(current.progress?.percentComplete ?? 0)}% complete
          </div>
        </>
      ) : (
        <div className="text-[0.7rem]" style={{ color: "var(--felix-text-muted)" }}>
          Nothing in progress — open Books to start reading.
        </div>
      )}
    </div>
  );
}

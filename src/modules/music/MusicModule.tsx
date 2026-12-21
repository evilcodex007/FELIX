import { useEffect, useState } from "react";
import { Library, ListMusic } from "lucide-react";
import { useMusicStore } from "@/stores/musicStore";
import { LibrarySection } from "./sections/LibrarySection";
import { PlaylistsSection } from "./sections/PlaylistsSection";
import { MusicPlayerBar } from "./MusicPlayerBar";
import "./music.css";

type MusicSectionId = "library" | "playlists";

const NAV: { id: MusicSectionId; label: string; icon: React.ElementType }[] = [
  { id: "library", label: "Library", icon: Library },
  { id: "playlists", label: "Playlists", icon: ListMusic },
];

export function MusicModule() {
  const hydrate = useMusicStore((s) => s.hydrate);
  const loaded = useMusicStore((s) => s.loaded);
  const [section, setSection] = useState<MusicSectionId>("library");

  useEffect(() => {
    if (!loaded) void hydrate();
  }, [loaded, hydrate]);

  return (
    <div className="music-root h-full flex flex-col relative overflow-hidden">
      <div className="flex-1 min-h-0 flex overflow-hidden">
        <aside
          className="w-[172px] flex-shrink-0 flex flex-col gap-1 p-3 overflow-y-auto music-scroll"
          style={{ background: "var(--felix-surface)", borderRight: "1px solid var(--felix-border)" }}
        >
          <div className="px-2 pt-2 pb-4">
            <div className="felix-heading text-base">Music</div>
            <div className="text-[0.65rem] mt-0.5" style={{ color: "var(--felix-text-muted)" }}>
              Your listening room
            </div>
          </div>
          {NAV.map(({ id, label, icon: Icon }) => (
            <button key={id} onClick={() => setSection(id)} className={`music-nav-item ${section === id ? "active" : ""}`}>
              <Icon size={16} />
              <span className="flex-1 text-left">{label}</span>
            </button>
          ))}
        </aside>

        <main className="flex-1 min-w-0 overflow-y-auto music-scroll">
          <div key={section} className="music-fade-up p-7 min-h-full">
            {section === "library" && <LibrarySection />}
            {section === "playlists" && <PlaylistsSection />}
          </div>
        </main>
      </div>

      <MusicPlayerBar />
    </div>
  );
}

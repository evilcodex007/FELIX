import type { AppId } from "@/types";

/**
 * Every interactive object in the room maps to a real, already-registered
 * app id — never a dead click. Objects with no entry here (the plant, the
 * fairy lights, the wall art, the rug) are deliberately left out: they're
 * decoration, and the spec explicitly forbids presenting decorative
 * furniture as if it were interactive.
 */
export interface RoomHotspotDef {
  id: string;
  appId: AppId;
  label: string;
}

export const ROOM_HOTSPOTS: Record<string, RoomHotspotDef> = {
  desk: { id: "desk", appId: "felix-ai", label: "Talk to FELIX" },
  bookshelf: { id: "bookshelf", appId: "books", label: "Books" },
  musicCorner: { id: "musicCorner", appId: "music", label: "Music" },
  corkboard: { id: "corkboard", appId: "planner", label: "LifeOS" },
  daybed: { id: "daybed", appId: "wellness", label: "Wellness" },
  toyChest: { id: "toyChest", appId: "arcade", label: "Arcade" },
};

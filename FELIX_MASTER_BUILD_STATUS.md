# FELIX — Master Build Status

Living status document for the "ULTIMATE MASTER BUILD / Complete Desktop
Universe" effort. Updated as work proceeds. Read `DEVELOPMENT_STATUS.md`
and `ARCHITECTURE.md` for the pre-master-build history (Phases 1–5,
already merged to `main`); this file tracks only the master-build work
on top of that baseline.

## Current milestone

**Milestones A, B and C — done** (repository audit; 3D-room architecture
decision, made with the user; the immersive cozy room itself, built and
interactive). **Milestone F (Music Universe — local library + player) —
done**, pulled forward ahead of D since the user said "Keep going" and
Music needed no architectural decision from the user. **Milestone D
(deeper desktop/companion integration with the room) — not started.**
One Milestone-D-adjacent item (dock-hover removal) was already pulled
forward and completed, since it was explicit, unambiguous and low-risk.

## Completed tasks

### Milestone A — Repository audit

Verified, by direct inspection rather than trusting prior docs:

- Desktop shell was **100% flat 2D** before this effort: `Desktop.tsx`
  composed a static raster wallpaper image + floating `react-rnd`
  windows + `Dock` + `AppLauncher` + context menu. No 3D or even
  pseudo-3D/parallax room existed anywhere in the codebase, and
  `package.json` had no 3D rendering library.
- Module registry (`src/modules/registry.ts`): `home`, `felix-ai`,
  `books`, `planner` (LifeOS), `wellness`, `settings` are
  `status: "available"`. `music`, `arcade`, `study`, `creative`,
  `instruments`, `stray-kids` are `status: "placeholder"`, and their
  module folders are **completely empty** — confirmed genuinely
  unimplemented, not partially built.
- Git history audited (`git log --all`, `git branch -a`): linear
  history, Phase 1 → Phase 2 → Phase 3 (FELIX AI) → Phase 4 (LIFEOS) →
  Phase 4b (visual overhaul + audit) → Phase 5 (BOOKS) → two
  post-Phase-5 bugfixes, all merged via PR. `main` was clean at
  `c3778de` as of the start of this effort.
- Companion ("Felix") is a genuinely separate OS-level transparent
  Tauri window, talking to the main window only via Tauri cross-window
  events — never shared React state. Established precedent (Phase 4b)
  for missing final character art: a documented, swappable asset
  pipeline (`docs/MASCOT_PIPELINE.md`) with a clearly-labeled procedural
  SVG placeholder in the interim.

### Felix dock-hover-reaction removal (Section 2.6 of the spec)

Explicit, non-negotiable, overrides any earlier behavior. Traced and
removed the entire subsystem end-to-end across `DockIcon.tsx`,
`dockExpressions.ts` (deleted), `companionBridge.ts`,
`CompanionApp.tsx`, `companionStore.ts`, `types/index.ts`,
`animations.ts`, `CompanionPlaceholderArt.tsx`, `CompanionRenderer.tsx`,
and `docs/MASCOT_PIPELINE.md`. **Verified live under Xvfb**: the
companion window's screen position did not change when a dock icon was
hovered, while the icon's own hover state (tooltip, scale) correctly
activated.

### Milestone B — Room architecture decision

Posed the real tradeoff to the user directly (no image-generation or
3D-art-asset tool is available to this agent, so the reference image's
hand-illustrated look cannot be produced): stylized low-poly 3D
(code-only) vs. 2.5D placeholder layers vs. user-supplied art. **The
user chose stylized low-poly 3D (React Three Fiber), code-only.**

### Milestone C — The cozy room, built

- Added `three`, `@react-three/fiber@^8` and `@react-three/drei@^9`
  pinned to versions compatible with the project's React 18 (the
  latest majors require React 19 and failed `npm install` with an
  ERESOLVE conflict — confirmed by testing the install, not guessed).
- New `src/desktop/room/` module:
  - `roomPieces.tsx` — stylized low-poly furniture built from Three.js
    primitives (desk+laptop, chair, bookshelf with procedurally-varied
    books, round window with curtains, potted plants, a fairy-light
    string along a `CatmullRomCurve3`, a corkboard with pinned notes, a
    music console with a spinning turntable platter and a pair of
    speakers, a daybed, a toy chest). Deliberately code-built, not a
    claim of illustrated-art fidelity.
  - `RoomScene.tsx` — assembles the furniture into the room layout.
  - `RoomHotspot.tsx` — wraps only furniture that opens a **real,
    already-registered** app id (`roomHotspots.ts`): desk → FELIX AI,
    bookshelf → Books, music console → Music, corkboard → LifeOS,
    daybed → Wellness, toy chest → Arcade. Decorative-only objects
    (plants, fairy lights, window) are deliberately **not** wrapped —
    per the spec's no-fake-functionality rule, nothing decorative is
    presented as interactive.
  - `useWebGLSupport.ts` — real feature detection (tries to create a
    WebGL2/WebGL context), not an assumption.
  - `RoomErrorBoundary.tsx` — catches a runtime failure in the room and
    falls back to the classic wallpaper instead of crashing the
    desktop.
  - `CozyRoom.tsx` — the `<Canvas>`, warm lighting, and a gentle idle
    camera sway for coziness.
- `Desktop.tsx` now picks the cozy room or the classic flat wallpaper
  based on a new, persisted setting (`desktopEnvironment: "room" |
  "classic"`), falling back to classic automatically when WebGL isn't
  available or the room throws. Added to both `src/types/index.ts` and
  the Rust-side `AppSettings` (`src-tauri/src/types.rs`), with
  `#[serde(default = ...)]` so an existing settings row from before
  this field existed still deserializes instead of erroring.
- `roomGraphicsQuality: "auto" | "high" | "low"` controls shadows and
  the fairy-light string; `"auto"` is a real check (WebGL2 present vs.
  not), not a guess.

**Verified, not just code-reviewed:**

- `npx tsc -b`, `npx vitest run` (24/24), `cargo test` (35/35),
  `npx vite build`, `cargo build --features custom-protocol` — all
  clean (same 3 pre-existing, unrelated Rust warnings as the whole
  session; main JS chunk grew as expected from adding three.js).
- Live-verified under Xvfb with software GL (`llvmpipe`, confirmed
  present on this machine): the room renders correctly end to end.
- **Every one of the 6 hotspots was clicked and confirmed to open the
  correct real app**, verified by reading the app's own SQLite
  `window_states` table after each click (not just a visual guess):
  desk → `felix-ai`, bookshelf → `books`, music console → `music`,
  corkboard → `planner`, daybed → `wellness`, toy chest → `arcade`.
  `arcade`/`music` correctly show the existing honest "On the roadmap"
  placeholder, not fake content.
- The `desktopEnvironment: "classic"` fallback was forced in the
  settings DB and confirmed to render the original flat wallpaper
  correctly — the toggle works both ways, not just one.
- One debugging dead-end worth recording: early click tests on the
  room appeared to silently fail. The cause was mundane (clicks were
  landing on an already-open floating window sitting on top of the
  canvas, not a bug in the 3D click handling) — caught by checking the
  actual persisted window state, not by trusting a screenshot alone.

### Milestone F — Music Universe (local library + player)

Scoped deliberately to **what can be built real, with no fabricated
functionality**: a genuine local music library and player. Explicitly
**out of scope** (needs API keys/ToS review this agent cannot do, or is
additive polish, not core function — consistent with "fewer things done
to a high standard" over many done poorly):
- Online streaming-service integrations (would need real API keys and
  ToS review the agent cannot obtain or do).
- Lyrics display (same reason — a real lyrics provider needs a key).
- The "Music Studio" songwriting tool.
- Extending the FELIX AI tool-bridge to control music (Books/LifeOS
  have this; Music does not yet — noted as a gap below, not faked).

What was built, all genuinely functional and verified:
- **Fixed a real, pre-existing bug while enabling this**: `tauri.conf.json`
  had no `assetProtocol` configuration at all, so `asset://localhost/`
  (already used — unreachably, since nothing populated `coverPath` yet —
  by Books' `BookCover` component) was non-functional, and the hardcoded
  `asset://localhost/` prefix would have been wrong on Windows anyway
  (Tauri uses `https://asset.localhost/` there). Fixed by enabling
  `app.security.assetProtocol` with a scope covering `$APPDATA/books/**`
  and `$APPDATA/music/**`, adding the `protocol-asset` Cargo feature, and
  switching `BookCover` to the cross-platform `convertFileSrc()` helper.
  This is what lets Music stream real local audio files to `<audio>`
  directly from disk (no base64 round-trip, real seeking) instead of
  copying the PDF-reader's less efficient whole-file-base64 pattern.
- `migrations/0007_music.sql`: extended the pre-existing bare `music_tracks`
  / `playlists` / `playlist_tracks` / `playback_history` skeleton tables
  (from `0002_future_modules.sql`, never previously used by any code —
  same situation Books was in before `0006`) with `file_hash` (dedupe),
  `track_no`, `year`, `genre`, `favorite`, `play_count`, and a playlist
  `description`.
- `src-tauri/src/commands/music.rs` + `src/music_types.rs`: real
  commands — `import_tracks` (copies files into
  `$APPDATA/music/`, hashes for duplicate detection, extracts **real**
  tag/duration metadata via the `lofty` crate; a file `lofty` can't parse
  yields `None`s and the title falls back to the filename — never
  fabricated metadata), `list_tracks`, `delete_track`,
  `set_track_favorite`, `record_track_played` (real play-count +
  playback-history logging, driven only by the `<audio>` element's own
  `ended` event — not a fake "popularity" number), and full playlist
  CRUD + track-membership commands.
- `src/stores/musicStore.ts` + `src/services/music.ts`: typed
  Tauri-command wrapper and a zustand store, mirroring the established
  `booksStore.ts` pattern, plus real player state (queue, shuffle,
  repeat-off/all/one, volume persisted to `localStorage`).
- `src/modules/music/`: `MusicModule.tsx` (Library/Playlists nav shell,
  same structural pattern as `BooksModule.tsx`), `LibrarySection.tsx`
  (search/sort/favorites filter, import, per-track add-to-playlist/
  favorite/delete), `PlaylistsSection.tsx` (create/rename/delete,
  per-playlist track view), `AddToPlaylistMenu.tsx`, `MusicPlayerBar.tsx`
  (a real `<audio>` element driven by the store — play/pause, seek,
  volume, shuffle, repeat, next/prev, favorite), and `music.css`
  (same `--felix-*` token system as every other module — no parallel
  theme).
- Registry flip: `music` status changed from `"placeholder"` to
  `"available"` in `src/modules/registry.ts`; `ModuleContent.tsx` now
  routes `music` to `MusicModule`.
- **One real bug found and fixed during visual QA**: the
  add-to-playlist dropdown (an absolutely-positioned element inside the
  track list, which lives in a scrollable `overflow-y-auto` container)
  was clipped when the triggering track was near the bottom of the
  visible list — confirmed by screenshot (the "New playlist…" option was
  cut off). Fixed by rendering the dropdown through a `createPortal` into
  `document.body` with `position: fixed`, anchored to the trigger
  button's own `getBoundingClientRect()`. Re-verified by screenshot:
  fully visible.
- **Design-consistency fix made during the same QA pass**: the dropdown's
  original "create a new playlist" flow used `window.prompt()`, which
  renders as a generic unstyled browser/OS dialog — inconsistent with
  the rest of the app's design system and below the mandated visual
  standard. Replaced with an inline styled input + Create/Cancel buttons
  using the same design tokens as the rest of the app, matching how
  Books' own "new shelf" flow uses a proper `Modal` rather than a native
  prompt.
- **Live verification under Xvfb, ground-truthed against SQLite, not
  just screenshots** (same methodology established in Milestone C):
  generated a real 2-second WAV test file; imported it through the
  actual native GTK file-picker dialog (typed the path via the dialog's
  own location bar, confirmed by screenshot); confirmed the resulting
  `music_tracks` row has the correct real duration (`2.0`, extracted by
  `lofty`, not a placeholder `0`) and a real file copied to
  `$APPDATA/music/<uuid>.wav`; played it via the UI and confirmed real
  HTML5 audio playback (pause icon while playing, live seek-bar
  progress, natural end-of-track stop); confirmed `play_count` went
  from `0` → `1` and a real `playback_history` row was inserted, both
  only after the track **actually** finished playing (not on click);
  confirmed the favorite toggle updates both the library row and the
  player bar instantly and persists; created a playlist through the
  fixed dropdown, confirmed the `playlists` and `playlist_tracks` rows
  in SQLite, confirmed it renders correctly in the Playlists section;
  deleted the track and confirmed `music_tracks` returned to empty
  (including its copied file) — nothing left behind from testing.
- `npx tsc -b`, `npx vite build`, `cargo build` and `cargo build --release`
  all clean; `cargo test` 35/35 and `npx vitest run` 24/24 still passing
  (no regressions; no new automated tests were added for Music in this
  pass — the verification above was functional/live instead, consistent
  with how much of Books' own depth was verified).

## Remaining tasks (not started)

Milestone D (deeper desktop/companion integration — e.g. Felix
appearing to sit/stand in the room rather than floating as a separate
OS window over it) and Milestones E, G–J: Games/Entertainment, STAY
SPACE, Learning Hub & Creative Studio, Personalization (room
decoration mode, wardrobe, seasonal re-skins of the room, day/night
cycle, weather), and final integration/polish/packaging. Music's own
deferred items (online streaming, lyrics, Music Studio, AI tool-bridge
integration) are listed under Milestone F above, not repeated here.

## Important decisions

- **Room art direction: stylized low-poly 3D, code-only** (the user's
  explicit choice — see Milestone B above). This will not visually
  match the hand-illustrated reference image; that tradeoff was made
  knowingly.
- **Dock-hover removal and the room were both built ahead of strict
  milestone order** where doing so was low-risk and unblocked by nothing
  else.
- **No merge to `main` without a fresh, explicit per-merge go-ahead.**
  Earlier in this session the user granted permission for one exact,
  narrowly-scoped merge command; that grant does not extend to future
  merges. This branch is a PR, not a merge, until the user says
  otherwise.

## Files changed (this branch: `master-build-audit-and-dock-hover-removal`)

Dock-hover removal (9 files, see git history) + the room (new
`src/desktop/room/` module, `Desktop.tsx`, `src/types/index.ts`,
`src-tauri/src/types.rs`, `package.json`/`package-lock.json` for the
three.js dependencies) + Music Universe: `migrations/0007_music.sql`,
`src-tauri/src/music_types.rs`, `src-tauri/src/commands/music.rs`,
`src-tauri/Cargo.toml` (added `lofty`, added the `protocol-asset`
Tauri feature), `src-tauri/tauri.conf.json` (enabled `assetProtocol`),
`src/services/music.ts`, `src/stores/musicStore.ts`,
`src/modules/music/` (new module), `src/modules/registry.ts` and
`src/modules/ModuleContent.tsx` (music flipped to `"available"`),
`src/modules/books/shared/ui.tsx` (cover image now uses
`convertFileSrc()` instead of a hardcoded, Windows-incompatible
`asset://localhost/` prefix). No SQL migration was needed for the room;
Music's migration only extends pre-existing unused skeleton tables.

## Tests performed

- `npx tsc -b` — clean.
- `npx vitest run` — 24/24 passing (4 files), unchanged from baseline.
- `cargo test` (in `src-tauri/`) — 35/35 passing, unchanged from baseline.
- `npx vite build` — clean (pre-existing chunk-size warning, now also
  covering the three.js addition — expected, not a regression).
- `cargo build` and `cargo build --release` — both clean (3 pre-existing,
  unrelated dead-code warnings, unchanged from baseline).
- Live visual QA under Xvfb with software GL: all 6 room hotspots
  individually clicked and verified via the persisted window-state
  table; both `"room"` and `"classic"` desktop-environment settings
  confirmed to render correctly; Music's full import → play → favorite →
  playlist → delete flow exercised live and ground-truthed against
  SQLite (see Milestone F above for the exact steps).

## Known issues

- The room's camera is fixed with a gentle idle sway; it is not yet
  draggable/orbitable, and there's no in-room day/night or seasonal
  re-skin yet (planned for the Personalization milestone).
- Felix (the companion) still floats as an independent OS window over
  the room rather than visually "living" inside it (e.g. sitting at the
  desk) — that deeper integration is Milestone D, not yet started.
- Existing desktop widgets (clock, habits, tasks) render as flat DOM
  cards on top of the 3D room. **Addressed in "Widget overlap fix" below**:
  widget-vs-widget overlap now has real collision avoidance, and room-mode
  cards get a pinned-to-the-wall visual treatment instead of looking like a
  flat tile floating over the scene. A widget can still be dragged onto
  furniture if the user chooses to — that's unchanged free placement, not
  a bug.
- Music has no online streaming, no lyrics, and no "Music Studio"
  songwriting tool — deliberately deferred, see Milestone F above.
  Music is also not yet wired into the FELIX AI tool-bridge the way
  Books and LifeOS are (e.g. "play something upbeat" isn't a real
  AI-callable tool yet).
- No embedded-cover-art extraction for tracks yet (the `artworkPath`
  field exists in the schema but nothing populates it); the library
  shows a generic music-note icon per track instead of real album art.

## Visual Redesign Pass (response to "CRITICAL VISUAL REDESIGN DIRECTIVE")

The user reviewed an actual screenshot on their own Windows machine and
judged the room/companion/windows well below the intended quality bar,
pointing at the second reference image (anime study room) as the real
target. This section is an honest account of what changed in response,
what the hard ceiling of this environment is, and what still falls
short of that reference.

**What actually changed (verified: `tsc`, `vite build`, `cargo build`
+ `cargo build --release`, `cargo test` 35/35, `vitest` 24/24, and live
Xvfb/software-GL screenshots — all clean):**

- **Companion window transparency** (`src-tauri/tauri.conf.json`): added
  `backgroundColor: [0,0,0,0]` and `noRedirectionBitmap: true` to the
  `companion` window, per Tauri's own documented Windows-specific
  transparency requirements (traced through `tauri-utils`' own source).
  **This cannot be visually verified from this Linux/Xvfb sandbox** —
  Xvfb has no ARGB/compositor support at all, so every screenshot taken
  here still shows the companion as an opaque black square regardless
  of this fix. The fix is sound per Tauri's documented behavior, but it
  is unverified until someone runs the real Windows build and confirms
  the square is gone.
- **Procedural canvas textures** (`src/desktop/room/textures.ts`, new):
  wood grain, woven fabric, cork, a sunset/moonlit glass gradient, and a
  concentric-ring rug pattern, all drawn with `<canvas>` 2D and uploaded
  as `THREE.CanvasTexture`. Zero external assets, zero network calls,
  zero licensing exposure — the honest code-only answer to "rich
  material textures," since this agent has no image-generation tool and
  no network access to any 3D-asset marketplace.
- **Richer furniture geometry** (`src/desktop/room/roomPieces.tsx`):
  purple upholstered armchair (curved cushion/backrest/rolled arms,
  replacing the old flat slab), a desk with a real drawer stack
  (handles included), a desk lamp, mug, keyboard and loose books as
  clutter, a fuller bookshelf with trinkets, a round window with
  sunset/moonlit gradient glass and a soft light shaft, layered plants
  with optional hanging vines, two new wall-art frames with
  code-drawn abstract art, and a ring-patterned rug.
- **Lighting/post-processing** (`src/desktop/room/CozyRoom.tsx`): PCF
  soft shadows, ACES Filmic tone mapping, a hemisphere + ambient + key
  light rig, `ContactShadows` for grounded furniture, and bloom +
  vignette via `@react-three/postprocessing@2.19.1` (pinned to the
  project's React 18 / `@react-three/fiber` v8 line — the newer 3.x
  line requires React 19 and was deliberately not used).
- **A real day/night cycle** (`src/desktop/room/useDayPhase.ts`, new):
  the room's lighting now reads the system clock (day 07:00–17:00,
  sunset 17:00–20:00, night otherwise) and re-checks it once a minute —
  colors, exposure, bloom strength and the window's own glass tint all
  genuinely change with it; this was a real gap in the first version of
  this pass (the window's glass texture didn't change with lighting
  phase, so it looked like a mid-day-bright sunset disc even at
  "night" — fixed during this same QA pass once spotted). A
  `?felixRoomPhase=day|sunset|night` query param exists purely so the
  three phases can be screenshotted on demand; it is never read outside
  that one QA hook and nothing in normal use sets it.
- **Shared app-window chrome** (`src/windows/FloatingWindow.tsx`): a
  frosted, warm-gradient title bar instead of a flat opaque one, a
  gold-accent border + glow on the focused window, and refined button
  hover states — the one piece of chrome genuinely shared by every
  module window (Music, Books, LifeOS, AI chat). The per-module design
  systems themselves (`src/modules/*/shared/ui.tsx`) were **not**
  rebuilt in this pass: they already came out of the Phase 4b visual
  overhaul as a real, consistent, on-brand component kit (buttons,
  inputs, empty states, cards) using the `--felix-*` tokens — they are
  not "a generic web dashboard" at the component level. What *is* a
  real, disclosed gap: those tokens default to the dark burgundy/gold
  Christmas theme, a different material language than the room's warm
  cream/wood/purple study palette, so an open app window still doesn't
  feel materially "cut from the same room" the way the reference image
  implies. Fully re-theming every module to the room's palette (while
  preserving the separate seasonal-theme picker) is real, scoped work
  this pass did not attempt — flagged here rather than silently left
  out of the report.

**Verified live under Xvfb with software GL** (`LIBGL_ALWAYS_SOFTWARE=1`,
screenshots sent to the user): room with no app window open, room with
Music/Books/LifeOS each open, and the room in all three lighting phases
(day/sunset/night, the last two via the QA-only override). Two real
defects were found and fixed during this same pass, not just reported:
the window-glass-ignores-day-phase bug above, and (pre-existing, not
caused by this pass, left as a known issue because fixing it is a
separate feature) desktop widgets (clock/habits/tasks/water) still
render as flat DOM cards that can overlap room furniture depending on
where the user has placed them — unchanged by this redesign, visible in
the screenshots, and worth a dedicated pass of its own.

**What this pass explicitly did NOT achieve, stated plainly rather than
implied as done:**

- **No professionally modeled or professionally sourced 3D assets**,
  and **no AI-illustrated character artwork.** This agent has no
  image/3D-asset generation tool, and this container's network
  allowlist does not include any 3D-asset marketplace or stock-art
  host. The user chose "Stylized 3D (code-only)" earlier in this build
  when given this exact tradeoff; this pass is the highest-quality
  version of that same code-only ceiling, not a break from it. The
  companion character is still the same procedural SVG placeholder it
  has always been (`CompanionPlaceholderArt.tsx`) — every animation
  clip's `asset` is still `null`. If real illustrated character art or
  licensed 3D models are wanted, that requires either supplying asset
  files directly, connecting an asset marketplace/image-generation
  service this environment can reach, or commissioning real artwork —
  none of which this agent can do unprompted.
- **Felix still doesn't "live inside" the room** (sit at the desk,
  react physically to app windows opening) — that is Milestone D,
  explicitly not started in this pass, which was scoped to visual
  quality of the room/windows, not character/room integration logic.
- **No per-module re-theming** to the room's warm palette, as noted
  above.
- The companion-transparency fix is applied but **not visually
  confirmed on real Windows** — only confirmed to compile and to match
  Tauri's documented config contract.

## Exact next actions

1. Commit this branch's changes (dock-hover removal + the cozy room +
   Music Universe + this visual redesign pass + this status file) and
   push (same open PR #8 — do not merge).
2. If the user wants Milestone D (Felix living in the room) next,
   continue there. If they want the per-module re-theming or the
   desktop-widget/room-overlap issue addressed first, that's a shorter,
   well-scoped follow-up flagged above.

## Milestone D: Felix Living Inside the Room

The directive's section 4 was explicit: "The current black rectangular
character overlay is unacceptable... Do not attach Felix to dock icons.
Felix belongs in the environment." This milestone moves Felix from a
separate, always-on-top OS window into the 3D room itself.

**What changed (verified: `tsc`, `vite build`, `cargo build`, `cargo
test` 35/35, `vitest` 24/24, live Xvfb screenshots sent to the user):**

- **`src/desktop/room/RoomFelix.tsx`** (new): renders Felix inside the
  `Canvas` via `@react-three/drei`'s `<Html>`, anchored at the desk
  chair's 3D position. It reuses the *exact same* interaction system as
  the old companion window — `companionStore`, `useIdleBehavior`
  (drowsy/asleep scheduler), `CompanionRenderer` (same character art),
  and `InteractionPanel` (click-to-open menu) — only where it's
  rendered changed, not what it is or how it behaves.
- **`Desktop.tsx`**: when the room is shown and Felix is enabled, the
  separate companion OS window is now hidden (`set_companion_visible`,
  the real Tauri command from an earlier phase) and `RoomFelix` is
  rendered instead. Switching back to classic wallpaper, or losing
  WebGL support, restores the old floating-window behavior exactly as
  it worked before — this preserves existing functionality (directive
  section 8) rather than deleting the fallback path.
- **Real bug found and fixed along the way, not just reported:** the
  interaction panel's "Talk to Felix", "Show today's tasks", "Check
  reminders" etc. buttons emitted a `felix://open-app` event that
  **nothing in the codebase ever listened for** — `appLaunchedFromCompanion()`
  in `companionBridge.ts` existed only as a placeholder with an empty
  callback. Every one of those buttons was a silent no-op. Fixed by
  wiring it to `useWindowStore.getState().open(appId)` in `Desktop.tsx`
  and verified live: clicking "Show today's tasks" now genuinely opens
  the LifeOS window (screenshot sent to the user).
- **Two more dead buttons removed, not left in place:** "Change
  outfit" and "Change expressions" emitted a `felix://companion-action`
  event that also had no listener anywhere, and no outfit/expression
  picker UI exists in the app at all. Rather than wire them to
  something that doesn't exist, they were removed from the panel —
  adding a fake listener just to make them "do something" would have
  been new fake functionality, not a fix.

**Honest simplification, stated plainly:** Felix's character art is
still the same bust-style placeholder (head/torso, no legs) used
everywhere else in the app — there is no new "seated" pose. He's
positioned so the art's existing base lines up with the chair seat,
which reads as "sitting at the desk" without inventing a leg-bend pose
this agent has no way to actually draw. If a real seated illustration
is ever supplied, `RoomFelix` needs no changes — it just renders
whatever `CompanionRenderer` gives it.

**Still not done at the time:** Felix didn't yet react physically to app
windows opening/closing — **addressed in "Felix window reactions" below**.
There's still no real outfit/expression system for those two removed
menu actions to eventually control — **addressed in "Outfit/expression
system" below**.

## Window re-theme: "Cozy Study" (2026-12-20)

User instruction: **"Re-theme windows"** — the app-window chrome (Music,
Books, LifeOS, dock, widgets) still used the "Christmas Wonderland"
burgundy/gold theme by default, which clashed visually with the warm
wood/cream/purple cozy room built in the visual-redesign pass. This
milestone adds a new built-in theme that matches the room and makes it
the default, without removing the existing seasonal themes.

**What was built:**
- A new `cozy-study` theme (`src/themes/cozy-study.ts`), added to the
  existing `ThemeId` union and registered in `THEME_REGISTRY`/
  `THEME_ORDER` — the theme engine is fully data-driven
  (`applyThemeToDocument` writes `--felix-*` CSS custom properties that
  every module already reads), so no component code had to change.
  Its palette reuses the room's own established colors: `#c17a53`
  (terracotta, primary) and `#9b7fc2` (the room's purple accent chair)
  for the accent, `#6b8e5a` (the room's plant green) for secondary, and
  `#f3e6d8` (the room's cream, already shared with Christmas's
  `textPrimary`) for text — so window chrome now reads as "cut from the
  same room" instead of a mismatched dashboard pasted on top of it.
- A matching code-drawn SVG wallpaper (`public/wallpapers/cozy-study/cozy-study.svg`)
  for classic (non-room) desktop mode, in the same inline-gradient/shape
  style as the existing seasonal wallpapers — a plum wall, wood floor,
  bookshelf and plant silhouette, warm window glow.
- `ambientEffect: "fireflies"` — checked first that `ParticleField.tsx`
  actually implements fireflies as a real option (it does); not a stub.
  `ambientSound: null`, following `minimal-dark`'s precedent, because a
  pre-existing (not introduced here) issue was found: 4 of the 5 other
  themes point `ambientSound` at `/themes/<name>/ambient.mp3` files that
  do not exist anywhere in `public/`, and the field is never read by any
  audio-playing code in the app at all — it's already dead data. This
  theme doesn't repeat that; it's disclosed here rather than quietly
  fixed, since fixing it wasn't part of this task.
- `DEFAULT_SETTINGS.activeTheme` in `src/types/index.ts` set to
  `"cozy-study"` so the re-theme is visible out of the box. All existing
  themes (Christmas, Halloween, Diwali, Spring, etc.) are untouched and
  still fully selectable from the theme switcher — nothing was removed
  (directive section 8, preserve existing functionality).

**A real bug found during verification, not just a styling pass:** the
new default did nothing when first tested live — Books/Music/LifeOS
windows still rendered in the old burgundy/gold palette. The frontend
default (`src/types/index.ts`) was correct, but the **Rust backend's own
`AppSettings::default()`** (`src-tauri/src/types.rs`) independently
hardcoded `active_theme: "christmas".into()`, and that's the value
actually written to SQLite for a fresh install — the frontend constant
is only used before the first settings load completes. Fixed by updating
that Rust default to `"cozy-study"` too, and added `"cozy-study"` to the
`change_theme` AI tool's enum (`src-tauri/src/ai/tools.rs`), which had
the same closed list and would have rejected the new theme id. Caught by
actually wiping the dev SQLite db and re-launching under Xvfb rather than
assuming a passing `tsc`/build meant the theme was live — the build was
green the whole time; only the live screenshot caught this.

**Verification actually performed, not assumed:**
- `npx tsc --noEmit`: clean.
- `npx vite build`: clean.
- `cargo build` (src-tauri): clean (3 pre-existing warnings, unrelated).
- `cargo test` (src-tauri): 35/35 passing, including after the Rust
  default-theme fix.
- `npx vitest run`: 24/24 passing.
- **Live Xvfb verification** (software GL, `LIBGL_ALWAYS_SOFTWARE=1`),
  with the dev SQLite db wiped so a fresh install's real defaults were
  exercised, not a settings row left over from earlier testing:
  - Cozy room view: dock and clock widget now read as warm plum/terracotta,
    not the old burgundy/gold.
  - Books window: "Import PDF" primary button and nav now terracotta,
    window chrome plum — readable, matches the room.
  - Music window: same palette, library/search UI readable.
  - LifeOS window: dashboard, nav, "Ask FELIX" card, streak icon, quick-add
    button all re-themed and readable — no contrast regressions found
    against the dark-surface/light-text layout these modules were built for.
  - Screenshots sent to the user.

**What this does not attempt:** it keeps the same lightness/contrast
structure as Christmas (dark surfaces, light cream text) rather than
flipping to a full light theme that would exactly match the reference
image's bright cream room. A full light-mode flip would require a
dedicated visual QA pass across every screen of three large modules
(Music/Books/LifeOS), which were built and tested only against dark
surfaces — some code (e.g. `hover:bg-white/10`-style overlays) would
likely read poorly or invisibly on a light background. This was a
deliberate scope decision to ship a real, verified improvement now
rather than gamble on an untested full light-mode pass; a true
light-theme option remains a reasonable future milestone.

## Widget overlap fix (2026-12-20)

User instruction: **"Fix widget overlap"**, the previously-flagged known
issue ("Existing desktop widgets... can visually overlap room furniture
depending on where the user has placed them"). Investigating turned up a
second, more concrete overlap bug alongside the one already on record.

**Bug found and fixed, not just the cosmetic ask:** testing this live
under Xvfb (dev server, React 18 `StrictMode`) showed **two identical
Clock widgets** seeded on a fresh install, stacked exactly on top of each
other — indistinguishable as "one card" until you looked closely, but two
separate SQLite rows. Root cause: `WidgetLayer`'s one-time fresh-install
seeding effect guarded itself with `if (!hydrated || widgets.length > 0)
return`, but `widgets` there is a render-time closure value, not a live
store read — `StrictMode`'s dev-only double effect invocation can fire
the effect twice against the *same* `widgets: []` snapshot before the
first `addWidget` call's state update has caused a re-render, so the
length check doesn't stop a second seed. Fixed with a `useRef` one-shot
guard (`seeded.current`) that is independent of render timing, in
`src/widgets/WidgetLayer.tsx`. (This specific failure mode is dev-only —
`StrictMode`'s double-invoke behavior doesn't run in a production build —
but the underlying fragility was real, and the fix makes the seed
correctly idempotent regardless.)

**The literal "overlap" fix:** added real collision avoidance to
`useWidgetStore.addWidget` (`src/widgets/widgetStore.ts`) — a
`findFreePosition` helper that, when a new widget's requested rect would
overlap an existing widget's, cascades its position in 32px steps
(Windows/macOS "cascade new window" pattern) until it lands clear, instead
of ever planting one widget directly on top of another. This fires for
every `addWidget` call site: the gallery ("Add widget" context menu, at
the right-clicked point), the legacy-clock migration, and the fresh-install
seed. **Verified live, not just by reading the code**: the StrictMode
double-seed above hit this exact path — the second Clock widget cascaded
to a clean non-overlapping position instead of stacking, which is how the
bug was caught in the first place. After the `useRef` fix, a fresh
install now seeds exactly one Clock widget (screenshot below).

**The room-furniture half of the original complaint:** rather than try to
fence widgets out of the 3D room's furniture (the camera isn't
draggable, but furniture position is still only approximately knowable in
screen space, and users can deliberately drag a widget anywhere — that's
normal desktop-widget behavior, not a bug), widgets in room mode now get
a small visual treatment tying them into the room's own
corkboard-and-pinned-note language (there's a literal pinboard on the
wall already): a short rotated washi-tape strip in the theme's accent
color at the top of the card, plus a stronger, more contact-shadow-like
drop shadow. This makes a floating card read as something intentionally
pinned up in the room rather than a flat dashboard tile pasted over a 3D
photo. Classic (non-room) wallpaper mode is unchanged — that flat
background never had this visual mismatch. This is a styling change, not
a positioning/exclusion-zone system; a widget can still be dragged onto
furniture if the user chooses to, same as before.

**Verification performed:**
- `npx tsc --noEmit`: clean.
- `npx vitest run`: 24/24 passing.
- `npx vite build`: clean.
- `cargo test` (src-tauri, unchanged by this fix): 35/35 passing.
- **Live Xvfb verification**, dev SQLite db wiped for a true fresh
  install: confirmed exactly one Clock widget seeds (no duplicate), with
  the new pin/tape accent and stronger shadow visible and matching the
  room's palette. Screenshots sent to the user.

**Not attempted, stated plainly:** no furniture-exclusion-zone system —
a widget dragged onto the bookshelf or desk will still render over it, by
design (free placement is the point of a desktop widget). The room's
camera also still isn't draggable (unrelated, pre-existing, tracked
separately).

## Felix window reactions (2026-12-20)

User instruction: **"Felix window reactions"**, the previously-flagged gap
("Felix doesn't yet react physically to app windows opening/closing — e.g.
glancing toward a newly opened window"). Felix already had a one-shot
reaction pipeline (`emitCompanionReaction` → `felix://companion-react` →
`CompanionRenderer`) used for task completion and AI chat states; this
wires the same pipeline to window open/close, which nothing called before.

**What was built:**
- `reactionForAppOpen(appId)` in `src/services/companionBridge.ts`: maps
  each app to the reaction that actually matches what that app does —
  `books` → `"reading"`, `music` → `"listening-music"`, `planner`
  (LifeOS) → `"working"`, `study` → `"studying"`, `instruments` →
  `"dancing"`, `wellness` → `"happy"`, `felix-ai` → `"talking"`, and a
  generic `"surprised"` fallback for anything not explicitly mapped
  (`arcade`, `creative`, `stray-kids`, etc.) rather than guessing a
  reaction that would misrepresent an app Felix has no real opinion on.
- `src/stores/windowStore.ts`: `open()` now calls `emitCompanionReaction`
  with that mapped state, but only on the branch that creates a genuinely
  new window — re-focusing an app that's already open (the existing
  `existing` early-return) does **not** re-fire the reaction, so clicking
  back to an already-open Music window doesn't repeatedly make Felix
  "react" to something that isn't new. `close()` now fires a `"waving"`
  reaction.
- Nothing needed to change in `RoomFelix.tsx` or the classic-mode
  `CompanionApp.tsx` — both already listened for `felix://companion-react`
  from the earlier AI/task-completion work, so this reaches Felix
  identically whether he's living in the room or (classic wallpaper / no
  WebGL) still the separate floating OS window.

**Real automated test coverage added, not just manual checking:**
- `tests/companionBridge.test.ts` (new): asserts the per-app mapping for
  the apps that have a specific reaction, and the generic fallback for one
  that doesn't.
- `tests/windowStore.test.ts`: new cases asserting `open()` emits the
  correctly-mapped reaction event, that re-focusing an already-open window
  does **not** emit a second one, and that `close()` emits `"waving"` —
  using a mocked `@tauri-apps/api/event` so these run in the Vitest/jsdom
  suite without a real Tauri runtime.
- `tests/widgetStore.test.ts` also picked up two tests that should have
  shipped with the earlier widget-overlap fix (task before this one):
  cascading away from an exact-overlap add, and leaving a
  genuinely-non-overlapping placement untouched. Added now since they
  were missing.

**Verified live, with an honest caveat found along the way:** under Xvfb,
closing a window and screenshotting within the 1.6s reaction window shows
a real, visible change in Felix's rendered pose/expression versus the idle
baseline — the reaction pipeline genuinely fires end-to-end, not just in
the unit tests. **Opening** a window is harder to visually confirm the
same way: app windows open roughly centered over the viewport
(`cascadedRect` in `windowStore.ts`), and Felix's desk sits close to that
same central area, so a freshly-opened window (Books, Music, LifeOS — all
900–1040px wide) visually covers him within the same render as the
reaction fires. The reaction is still real — confirmed by the passing
`windowStore.test.ts` assertions on the actual emitted event — it's just
that, in the room, you mostly see it on the *next* glance rather than the
literal instant the window appears, since the window itself is what's
in front. This is a pre-existing composition fact (window centering from
Phase 2, Felix's desk position from Milestone D), not something this
task changed or could cleanly fix without redesigning one of those two —
disclosed here rather than quietly working around it.

**Verification performed:**
- `npx tsc --noEmit`: clean.
- `npx vitest run`: 31/31 passing (up from 24 — 7 new tests for this and
  the widget-overlap fix).
- `npx vite build`: clean.
- `cargo test` (src-tauri, untouched by this change): 35/35 passing.
- Live Xvfb: confirmed the close→"waving" reaction visibly changes
  Felix's rendered art within the reaction window (screenshots compared
  pixel-region before/after); confirmed via `windowStore.test.ts` that
  opening Books/Music/etc. emits the correctly-mapped state and that
  re-focusing an open window does not double-fire.

**Not attempted:** no change to window-open centering or Felix's desk
position to avoid the occlusion described above; no "glance toward" head
or eye-tracking behavior — the reaction is Felix's whole-body animation
state, the same mechanism already used for task-completion celebrations,
not a new look-at system.

## Outfit/expression system (2026-12-20)

User instruction: **"Outfit/expression system"** — the second of the two
gaps left behind when "Change outfit"/"Change expressions" were removed
from the interaction panel in Milestone D for pointing at nothing real.

**Dead data found and fixed, not just a new feature bolted on:**
- `companionStore.outfit` had `setOutfit()` defined but **never called
  anywhere in the codebase** (confirmed by grep) — Felix's outfit was
  permanently stuck at its hardcoded initial value regardless of theme.
- Every theme file (`christmas.ts`, `diwali.ts`, `halloween.ts`,
  `spring.ts`, `cozy-study.ts`, `minimal-dark.ts`, `planned-themes.ts`)
  defines a `companionOutfit` field, but **`theme.companionOutfit` was
  never read anywhere outside the theme files themselves** — write-only,
  dead data, the same pattern as the previously-found dead `ambientSound`
  fields.
- `CompanionPlaceholderArt`'s outfit logic was a single binary ternary
  (`outfit === "christmas-sweater" ? red : purple`), so 4 of the 5
  defined outfit ids (`diwali-kurta`, `halloween-cloak`,
  `spring-cardigan`, `default`) all rendered as the exact same generic
  purple look.

**What was built:**
- `CompanionOutfitId` and `CompanionExpression` types added to
  `src/types/index.ts`; `ThemeDefinition.companionOutfit` is now typed
  to that union instead of a loose `string` (would have caught a typo in
  any theme file at compile time).
- `companionStore.ts` now subscribes to both `useThemeStore` and
  `useSettingsStore` (one-way: neither of those stores imports this one,
  so no circular import) and keeps `outfit`/`expression` genuinely in
  sync: `theme.companionOutfit` now actually drives what Felix wears
  whenever the theme changes, unless the user has set an explicit
  override (`AppSettings.companionOutfit: "auto" | CompanionOutfitId`,
  persisted through the existing generic `settingsStore.update()` →
  `save_settings` path, same as every other setting).
- `src-tauri/src/types.rs`'s `AppSettings` struct got matching
  `companion_outfit`/`companion_expression` fields with `#[serde(default
  = ...)]`, so settings rows saved before this change still deserialize.
- `CompanionPlaceholderArt.tsx`: replaced the binary ternary with a real
  `OUTFIT_STYLES` lookup — all five outfits now have distinct
  base/deep/trim colors (purple hoodie, red-and-gold Christmas sweater,
  marigold-and-gold Diwali kurta, black-and-orange Halloween cloak,
  sage-and-pink spring cardigan) plus a small outfit-specific chest
  accent (snowflake, diya, bat, flower — `default` has none, matching
  its "nothing special" concept).
- A real **expression** system, distinct from the already-exhaustive
  `CompanionAnimationState` reactive overlays (which still always win
  when one is active): a `CompanionExpression` (`calm` / `cheerful` /
  `sleepy-eyed` / `focused`) applies only while `state === "idle"`,
  tweaking the same eyes/mouth derivation the reactive states already
  use (`cheerful` → happy eyes, `sleepy-eyed` → closed/droopy eyes,
  `focused` → a small pursed mouth), persisted the same way as outfit.
- "Change outfit" and "Change expression" are **back** in
  `InteractionPanel.tsx` — this time as real submenus (6 outfit options
  including "Match the season (theme)", 4 expression options) with a
  checkmark on the current choice, each selection calling
  `useSettingsStore.update(...)` and immediately visible on Felix. This
  directly closes the loop on the Milestone D removal: the buttons were
  pulled because nothing backed them, and now something real does.

**Verification performed:**
- `npx tsc --noEmit`: clean.
- `npx vite build`: clean.
- `cargo build` / `cargo test` (src-tauri): clean, 35/35 passing.
- `npx vitest run`: 35/35 passing (up from 31 — added
  `tests/companionOutfit.test.ts` with 4 new cases: theme-driven outfit
  when the override is "auto", an explicit override beating the theme,
  switching the override back to "auto" re-deriving from the current
  theme, and an explicit expression choice reaching the companion store).
- Live Xvfb, fresh-install db: confirmed the default cozy-study/"auto"
  look is unchanged from before this change (no regression). Opened the
  interaction panel on Felix in the 3D room, confirmed "Change outfit"
  and "Change expression" appear with working back-navigation. Selected
  "Halloween cloak" from the outfit submenu and screenshotted a zoomed
  crop of Felix: his hoodie visibly switched to the black/plum base with
  orange drawstrings, orange headphone pads, and the small bat accent on
  his chest — a genuinely different outfit, not a recolored sliver.
  Separately selected "Sleepy-eyed" from the expression submenu and
  screenshotted Felix at idle: his eyes are now closed/drooping with a
  soft smile, distinct from the default calm look, confirming the
  expression system changes his resting face for real.

**Not attempted:** no AI tool (`change_theme` etc. in
`src-tauri/src/ai/tools.rs`) to let the assistant change Felix's outfit
or expression via chat — nothing asked for that, and the manual picker
in the interaction panel is a complete, real implementation of what was
requested on its own.

## Outfit accents during dancing/celebrating — follow-up fix (2026-12-20)

User instruction: **"Try the dancing/celebrating outfit accents in the
room too"** — a follow-up check on the outfit/expression system above.

**A real bug found by actually looking, not just by code review:** the
outfit's chest accent (snowflake/diya/bat/flower) was drawn *before*
`<ArmsAndAccessories>` in `CompanionPlaceholderArt.tsx`, so in any pose
whose arms cross or rise over the chest — `dancing`, `celebrating`,
`waving`, `excited` — the arm shapes painted over the accent and hid it
completely. It only ever showed in poses with arms down at the sides.

**How this was actually caught:** triggering `dancing`/`celebrating`
live through the real app requires a precisely-timed screenshot inside
a 1.6s one-shot reaction window (the same timing difficulty already
documented in "Felix window reactions" above), and several attempts to
catch it that way were too unreliable to trust. Instead of giving up on
a careful look, a temporary, uncommitted preview harness
(`dev-preview.html` + `src/dev-preview.tsx`, deleted immediately after)
rendered every outfit × `{idle, dancing, celebrating}` combination at
once via the Vite dev server, screenshotted with the sandbox's
pre-installed Playwright Chromium. That grid made the bug immediately
obvious: every outfit's accent vanished in the two raised-arm columns.

**Fix:** moved the accent's JSX to render *after*
`<ArmsAndAccessories>` instead of before, so it's always the topmost
layer on the torso and is never covered by an arm, in any pose.

**Verification performed:**
- `npx tsc --noEmit`: clean.
- `npx vite build`: clean.
- `npx vitest run`: 35/35 passing (unaffected — this is a pure rendering
  order fix, no logic/state change).
- Re-ran the same preview-grid screenshot after the fix: zoomed crops
  confirm the diya (diwali-kurta), bat (halloween-cloak) and flower
  (spring-cardigan) accents are now clearly visible in `idle`,
  `dancing`, and `celebrating` alike, for every outfit that has one.
- The preview harness files were deleted right after use — they were
  never committed and aren't part of the shipped app.

**Not attempted:** no live in-app Xvfb screenshot of the exact
`dancing`/`celebrating` moment — the component-level grid above tests
the identical shipped component (`CompanionPlaceholderArt`) across every
outfit/state combination at once, which is more thorough than racing
one 1.6s reaction window for a lucky single frame, and is the reason
this bug was found in the first place.

---

## Frontend redesign, phase 1 — real photo room + time/weather engine (2026-12-21)

A separate, much larger "ULTIMATE FRONTEND TRANSFORMATION" directive asked
for the desktop's home screen to become a full-screen illustrated/2.5D room
with real local-time and real-weather atmosphere, a more present Felix, and
a full restyle of every module. That is too large to land in one pass; this
entry covers what actually shipped in this phase, and what's still open.

### What shipped

**Real photo backgrounds, not a code-drawn room.** The user supplied six
reference images and, after an initial SVG-illustrated room was built and
rejected ("STOP RECREATING THE ROOM — USE THE ACTUAL SUPPLIED REFERENCE
IMAGES"), confirmed they hold the rights to use those exact files. They are
now bundled as real assets under `src/assets/rooms/`:
- `forest/day.webp`, `forest/night.webp`, `forest/rain.webp` — three
  genuinely distinct supplied photos of the "Forest Sanctuary" room (round
  window onto a forest, fireplace, bookshelves), one each for day, a real
  night shot, and a real rainy shot.
- `sunset-music/day.webp` — the "Sunset Music Room" reference (desk, vinyl,
  keyboard, sunset city skyline). Only one photo was supplied for this room.

The previous Three.js/`@react-three/fiber`-based 3D room (`CozyRoom.tsx`,
`RoomScene.tsx`, `roomPieces.tsx`, `textures.ts`, `useDayPhase.ts`,
`useWebGLSupport.ts`, the old `RoomFelix.tsx`/`RoomHotspot.tsx`) is deleted —
replaced end to end, per the Final Non-Negotiable Directive's "stylized,
code-only" clause no longer applying once real licensed artwork was
available. An earlier SVG-illustrated-room attempt in this same phase was
also discarded for the same reason and never committed as a final version.

**Real time-of-day engine** (`src/desktop/room/roomEnvironment.ts`,
`useRoomEnvironment.ts`): six phases — early-morning, late-morning,
afternoon, sunset, dusk, night — derived from the actual system clock
(re-checked every minute), never hardcoded. `?felixRoomPhase=`/
`?felixRoomWeather=` URL overrides exist purely for visual QA.

**Real weather, via Open-Meteo** (`src/services/weather.ts`): no API key
required, so there's no secret to leak from the frontend. Supports
`fetchWeather` (current condition + temperature for a lat/lon),
`searchCities` (geocoding for manual city selection), and
`requestBrowserLocation` (asks permission only when the user explicitly
clicks "Use my location" in Settings — never on app start). Weather codes
collapse to `clear | cloudy | rain | storm | snow | unknown`; `unknown` is
the honest state while loading or on failure — nothing is invented.
**Not independently verified live** from this sandboxed dev session: the
sandbox's network proxy doesn't allow `api.open-meteo.com`/
`geocoding-api.open-meteo.com`, so the actual HTTP round-trip couldn't be
exercised here. The failure path (`weatherError` surfaced in the Weather
widget and Settings, never a crash) was verified by code review and the
settings-store's existing try/catch pattern, not a live failed call.

**Photo resolution + atmosphere layering**
(`src/desktop/room/roomBackgrounds.ts`, `IllustratedRoom.tsx`): for each
room, `resolveBackground(room, phase, condition)` picks whichever real
supplied photo is closest to the current time/weather (e.g. the room's own
night photo for night/dusk, its own rain photo for rain/storm during a
daylit phase), and reports whether that choice is an exact match. Where no
real photo was supplied for the current condition (sunset/dusk when no
night photo exists, any rain state for the Sunset Music Room), a
color-grade scrim (a tinted `mix-blend-multiply` layer, strength and color
from the time-of-day palette) and, for rain/snow, a lightweight CSS
particle overlay carry the rest of the atmosphere — layered *on top of* the
real photo, never replacing it or fabricating new content inside it.

**Felix** (`RoomFelix2D.tsx`) now renders as a plain positioned HTML element
instead of needing `@react-three/fiber`'s `<Html>` bridge, since the room
itself is no longer a 3D canvas. Same character art, same idle/drowsy/sleep
scheduler, same reaction system as before — only the host scene changed.
Position is tuned per room (`felixPosition` in `roomBackgrounds.ts`) to sit
naturally in empty space rather than overlapping a character already
present in the supplied artwork (both reference photos have one).

**Settings additions** (`SettingsModule.tsx`, new
`WeatherSettingsSection.tsx`): a Room picker (thumbnail + name, persisted
via `settings.activeRoom`), a Room & Weather section (enable/disable real
weather, "Use my location" / manual city search, automatic vs. manual room
atmosphere with a time-of-day override). A new `WeatherWidget` was added to
the desktop widget gallery, with explicit "weather off" / "no location set"
/ "unavailable" states — never a placeholder reading.

**New/changed settings fields** (`AppSettings`, mirrored in
`src-tauri/src/types.rs` with `#[serde(default = ...)]` so existing rows
keep deserializing): `roomAtmosphereMode`, `manualRoomTimePhase`,
`weatherLocationMode`, `weatherLocation`, `weatherEnabled`, `activeRoom`.

### Verification performed

- `npx tsc --noEmit`: clean.
- `npx vitest run`: 35/35 passing (unchanged — no existing test touched
  this surface).
- `npx vite build`: clean; the four room photos bundle as real asset files
  (confirmed in `dist/assets/`).
- `cargo build` (src-tauri): clean (same three pre-existing warnings,
  unrelated to this change).
- Live-rendered and screenshotted (Vite dev server + the sandbox's
  pre-installed Playwright Chromium, since the sandbox's network proxy
  blocks Open-Meteo but not localhost): Forest Sanctuary in day/sunset
  (scrim)/night (real photo)/rain (real photo), Sunset Music Room in
  sunset, the Settings → Room picker switching rooms live, and the Books
  module window opening correctly on top of the photo background.
- Fixed one real bug found during this verification: the sunset phase was
  initially treated as "exact" for a room with no dedicated sunset photo,
  so it silently showed the plain daytime shot with no tint at all;
  `resolveBackground` now only treats early-morning/late-morning/afternoon
  as exact matches for the day photo, so sunset/dusk get the warm scrim.
- Fixed a second real bug: Felix's initial position in both rooms directly
  overlapped the character already drawn into the supplied artwork,
  reading as two overlapping characters; repositioned per room.

### Known limitations / not attempted

- Only two rooms exist (Forest Sanctuary, Sunset Music Room), from the
  images actually supplied. The full seasonal set (Christmas, Halloween,
  Diwali, spring, summer, autumn, winter) from the original theme system
  (`src/themes/`) still drives the **UI's** color palette, but has no
  matching **room photo** yet — picking one of those themes currently
  changes dock/widget colors but not the room photo. Needs either more
  supplied photos per season or an explicit decision to keep the two rooms
  theme-agnostic.
- The Sunset Music Room has only one real photo; its night/rain/dusk
  "versions" are entirely scrim-based, not distinct photography. If that
  isn't convincing enough in practice, it needs either additional supplied
  photos for that room or an explicit sign-off that the scrim approach is
  acceptable there.
- Weather was not exercised against the real Open-Meteo API from this
  session (network-blocked here); it will make real calls once run outside
  this sandbox, but that first real call hasn't been observed.
- No ambient audio (Part 9 of the redesign directive) was touched in this
  phase.
- Modules (LifeOS, Music, Books, etc.) were not restyled in this phase —
  only the desktop's room/background/weather/Felix layer changed. Their
  existing window chrome renders correctly on top of the new background
  (verified via the Books screenshot above) but wasn't otherwise touched.
- PR #8 (`master-build-audit-and-dock-hover-removal`) remains open and
  unmerged, per standing instruction — reconfirmed via `gh api` after this
  phase's push.

## Frontend redesign, phase 2 — room-matched window chrome (2026-12-21)

After the photo-room phase above shipped, opening the Music module over the
Sunset Music Room exposed a real style mismatch: the module's window chrome
(title bar, sidebar, panel) used the dark cool-toned "Cozy Study" seasonal
theme palette, which visually clashed with the warm amber/orange sunset
room photo behind it. Asked how to resolve this, the user chose "Tie theme
to room" — each room gets its own matching window palette that overrides
the seasonal theme's colors (not its font or ambient effects) whenever
that room is active.

### What shipped

- `RoomPalette` interface added to `roomBackgrounds.ts`: a `palette`
  (same shape as `ThemePalette`), `dockStyle`, and `widgetStyle`, carried
  as a new required `roomPalette` field on `RoomDefinition`.
- Forest Sanctuary got a warm wood/brown palette (background `#2b2118`,
  accent `#e0a85c`); Sunset Music Room got a warm amber/maroon palette
  (background `#2e1c22`, accent `#f4a25e`).
- `applyRoomPaletteToDocument(room)` writes the same `--felix-*` CSS
  custom properties the seasonal theme engine uses (`applyThemeToDocument`
  in `src/themes/index.ts`), sourced from the room's palette instead —
  deliberately omitting `--felix-font-display`, since rooms don't carry a
  font choice.
- Wired into `src/stores/settingsStore.ts`: called once in `hydrate()`
  using the persisted `activeRoom`, and re-applied in `update()` whenever
  either `activeRoom` or `activeTheme` changes in the same patch — the
  room's colors must be re-applied after a theme switch too, since
  `setTheme` rewrites the exact same CSS variables and would otherwise
  silently wipe the active room's override back to the theme's own colors.

### Verification performed

- `npx tsc --noEmit`: clean.
- `npx vitest run`: 35/35 passing, untouched by this change.
- `npx vite build`: clean production build.
- `cargo build` (src-tauri): clean, only the same pre-existing unrelated
  warnings as before.
- Live Playwright verification against the Vite dev server: switched to
  Sunset Music Room, opened the Music module, read the live computed
  `--felix-bg`/`--felix-surface`/`--felix-accent` values from the DOM
  (`#2e1c22` / `#432a2c` / `#f4a25e` — the Sunset Music Room's own
  values, not Cozy Study's) and screenshotted it: the Music window now
  reads as warm amber, matching the room photo. Repeated for Forest
  Sanctuary (`#2b2118` / `#3a2c1e` / `#e0a85c`) with the same module:
  the window now reads as warm wood-brown instead of the old cool purple
  in both cases.
- Confirmed (no code change needed) that the Books and LifeOS module
  windows also pick up the room palette correctly: both already read the
  same shared `--felix-*` CSS custom properties as Music, which
  `applyRoomPaletteToDocument` writes globally on `document.documentElement`.
  Live-screenshotted both over Sunset Music Room (warm amber) and Forest
  Sanctuary (warm wood-brown) to verify.

### Known limitations / not attempted

- Only Forest Sanctuary and Sunset Music Room have a `roomPalette`
  defined (the only two rooms that exist). Adding a new room requires
  defining one.
- The seasonal `ThemeId` system (Christmas, Halloween, etc.) still exists
  and still drives font/ambient-effect choices; this phase only makes the
  *room* win for color while it's active. Switching themes with no room
  override (if one is ever added) still falls back to the theme's own
  colors as before.
- PR #8 remains open and unmerged, per standing instruction.

## Bug fix — floating window content not filling window height (2026-12-21)

Reported: the Music window's outer border extended well past its actual
content, leaving a large block of empty dark background below the real
interface, making the window look broken/unfinished.

### Root cause

`src/windows/FloatingWindow.tsx` renders each app window via `react-rnd`'s
`<Rnd>`, with a `className` of `"...flex flex-col shadow-window"` meant to
make the title bar and content area stack as a flex column filling the
window. But `react-rnd` sets its own inline `style` on that same root
element (`position`, `width`, `height`, `transform`, and critically
`display: inline-block`) — and inline styles always beat CSS classes, so
`react-rnd`'s `display: inline-block` silently defeated the `flex`/`flex-col`
classes. With no real flex container, the title bar and content div just
stacked at their own natural (block) heights instead of being stretched to
fill the window — so any module whose content was shorter than the
window's `defaultSize` height (Music's empty-library state, for example)
left a visible gap of flat background below it, down to the window's
actual border. This affected every app window, not just Music.

### Fix

Added `display: "flex"` and `flexDirection: "column"` to the `style` object
already passed to `<Rnd>` in `FloatingWindow.tsx` (merged in after
react-rnd's own style, so it takes effect the same way the existing
`border`/`boxShadow` overrides already did). No module-level CSS or
markup changed — the existing `flex flex-col` classes, `min-h-0`/`flex-1`
wrappers and `min-h-full` content divs in Music/Books/LifeOS/FELIX AI were
already correct; they just needed a real flex container to stretch
against.

### Verification performed

- `npx tsc --noEmit`, `npx vitest run` (35/35), `npx vite build`: all clean.
- Live Playwright diagnostic against the dev server: before the fix, the
  Music window's Rnd computed `display: block` and its content area
  measured 422.5px tall inside a 660px-tall window (≈190px of dead space).
  After the fix, computed `display: flex` and the content area correctly
  measures 613px — exactly the window's content area (660px window minus
  the 45px title bar and 2px border), with zero dead space.
- Screenshotted Music, Books, LifeOS and FELIX AI after the fix: in every
  case the sidebar and main content now share the full window height and
  the window's border sits exactly at the content's edge.
- Confirmed dragging the window by its title bar still works correctly
  and the content continues to fill the window afterward (resize handles
  are react-rnd's own absolutely-positioned overlay elements, unaffected
  by this change).

## Music desktop widget + global audio engine (2026-12-21)

**What was built:** A real, functional Music desktop widget (`src/widgets/MusicWidget.tsx`),
selected by the user as the first item to implement from `FELIX_COMPLETE_FEATURE_AUDIT.md`'s
prioritized next-steps list (that audit had flagged Music as "the single clearest
'named but missing' feature in the whole audit" — no music widget existed at all).

**Architectural fix required first:** Before the audit, Music's `<audio>` element and
all of its play/pause/volume/seek logic lived entirely inside `MusicPlayerBar.tsx`,
which only renders while the Music app window is open. That meant closing the Music
window silently stopped playback even though `musicStore.isPlaying` still reported
`true` — so a desktop widget built on top of that store would have shown fake "still
playing" state. Per the project's "no fake functionality" rule, this was fixed properly
rather than worked around:

- Extracted the real `<audio>` element into a new always-mounted component,
  `src/desktop/GlobalMusicAudio.tsx`, mounted once at the desktop root in
  `Desktop.tsx` (not conditional on any window being open). Playback now survives
  opening/closing the Music module window.
- `musicStore.ts` gained `currentTime`/`duration` state (kept in sync by the global
  audio engine's `onTimeUpdate`/`onLoadedMetadata`), a `setPlaybackPosition` action,
  a `seekTo` action, and a module-level `bindMusicAudioElement` so `seekTo` can
  imperatively set `audioEl.currentTime` without putting a DOM node into Zustand state.
- `MusicPlayerBar.tsx` was refactored to read `currentTime`/`duration` from the store
  and call `seekTo` instead of owning its own `<audio>` ref — its own UI and styling
  are unchanged.

**The widget:** `MusicWidget.tsx` reads the real `musicStore` (current track, artwork,
artist, play/pause, prev/next, live progress) and renders a compact widget matching
the existing widget visual language (`--felix-widget-bg`/`--felix-widget-border`,
pinned-to-wall treatment in room mode). With no track queued, it shows an honest
empty state — "Nothing playing — open Music to start listening." — rather than
placeholder/fake content, consistent with every other widget in the app.
Registered as widget type `"music"` in `widgetTypes.ts` / `widgetRegistry.ts`, so it
is addable from the desktop right-click → "Add widget" gallery like any other widget.

**Verification:**
- `npx tsc --noEmit`, `npx vitest run` (35/35), `npx vite build`, and `cargo build`
  (src-tauri) all pass clean — no new warnings beyond the pre-existing unrelated ones.
- Live Xvfb/Playwright run: added the Music widget via the desktop context menu,
  confirmed it renders the correct empty state, styled consistently with the room
  (Forest Sanctuary), positioned and sized like other widgets. Opened the Music
  module window afterward and confirmed it still renders normally (Library view,
  import button, search, empty-library state) — the `MusicPlayerBar` refactor did
  not change its behavior or appearance.
- **Honest limitation:** end-to-end live playback persistence (play a real track,
  close the Music window, confirm the widget keeps showing it playing) could not be
  tested in this sandbox — there is no real Tauri runtime here (`convertFileSrc` and
  other `@tauri-apps/api` calls throw when invoked outside a compiled Tauri binary),
  and no real audio file to import. This was verified structurally instead: confirmed
  via grep that exactly one `<audio>` element exists in the whole codebase, now in
  `GlobalMusicAudio.tsx`, and that `MusicPlayerBar.tsx` no longer references
  `audioRef`/`<audio` at all — i.e. the only `<audio>` element left is the one mounted
  at the desktop root, independent of the Music window's lifecycle. Real end-to-end
  verification needs a real Windows/macOS/Linux Tauri build with an actual audio file.

**Next from the audit's prioritized list:** room hotspots (notably a Music hotspot
in Sunset Music Room, which currently has none), ambient effects, then the
remaining per-module work in the order the audit lays out.

## Music hotspot in Sunset Music Room (2026-12-21)

**What was built:** `FELIX_COMPLETE_FEATURE_AUDIT.md` had flagged that the
Sunset Music Room — visually a music room (turntable, synth, vinyl shelf) —
had no way to open Music by clicking the room itself; its only hotspot was
`desk` (FELIX AI). Added a new `turntable` hotspot (`src/desktop/room/
roomHotspots.ts`) mapped to the real, already-registered `music` app id, and
positioned it (`src/desktop/room/roomBackgrounds.ts`) over the turntable and
vinyl-record shelf in the bottom-left of the Sunset Music Room photo, clear
of the existing `desk` hotspot's box (no overlap).

**Verification:**
- `npx tsc --noEmit` and `npx vitest run` (35/35) both clean.
- Live Xvfb/Playwright run: switched the active room to Sunset Music Room
  via Settings, confirmed the new hotspot hovers with a "MUSIC" label over
  the turntable/vinyl-shelf area (not overlapping the desk hotspot or
  Felix), and clicking it opens the real Music module window. Screenshots:
  room before hover, room with hotspot hover highlight + label, and the
  Music module open after the click.
- The only console errors observed (`Cannot read properties of undefined
  (reading 'invoke')`) are the same pre-existing sandbox limitation noted
  throughout this project — no real Tauri `invoke` bridge exists when
  running via plain `vite` in a browser — not a regression from this change.

**Next from the audit's prioritized list:** ambient effects (fireplace
flicker/lamp glow/floating particles + a disable toggle), then the rest of
the per-module work in the order the audit lays out.

## Room ambient effects + disable toggle (2026-12-21)

**What was built:** The audit had flagged that the illustrated room, while
driven by real time/weather, had no ambient life of its own — no fireplace
flicker, no lamp glow, no floating particles, and no way to turn any of it
off. Added `src/desktop/room/RoomAmbientEffects.tsx`, rendered inside
`IllustratedRoom.tsx` (between the weather overlay and the vignette, below
the hotspots so they stay clickable), with two effects:

- **Fixture flicker glow**: a soft, slowly pulsing radial-gradient glow
  (reusing the existing `animate-flicker-glow` Tailwind animation) laid over
  each room's own real light fixtures — the hanging lantern + lit candle in
  Forest Sanctuary's day photo, the lantern + fire pit in its night photo,
  and the desk lamp in Sunset Music Room — only shown when the room is
  actually dim (`sunset`/`dusk`/`night`/`early-morning`; daylight phases get
  no glow, since the photo already reads as bright). `RoomDefinition.
  ambientGlows` is now keyed by which actual photo is on screen (`day` vs
  `night`) since the day and night photos show different fixtures in
  different places — picking one set blindly would have put the glow in the
  wrong spot on whichever photo wasn't used to position it.
- **Floating dust motes**: ~16 small warm specks drifting slowly upward
  (new `felix-dust-float` keyframe in `index.css`), always present
  regardless of time of day (subtle, not gated on phase) when the toggle is
  on.

**Disable toggle**: added `roomAmbientEffectsEnabled` (default `true`) to
`AppSettings`/`DEFAULT_SETTINGS` and its Rust mirror
(`src-tauri/src/types.rs`, with a `#[serde(default = ...)]` so existing
persisted settings rows keep deserializing), and a real toggle in
Settings → Room: "Ambient effects (lamp/candle glow, floating dust motes)".

**Verification:**
- `npx tsc --noEmit`, `npx vitest run` (35/35), `npx vite build`, and
  `cargo build` (src-tauri) all pass clean.
- Live Xvfb/Playwright run across both rooms and multiple phases (using the
  existing `?felixRoomPhase=` QA override):
  - Forest Sanctuary, night phase: fire pit + lantern glow confirmed
    positioned correctly over the night photo's own light sources.
  - Forest Sanctuary, afternoon (bright) phase: no glow shown (correct —
    DIM_PHASES excludes daylight), dust motes still visible.
  - Sunset Music Room, night phase: desk lamp glow + dust motes clearly
    visible drifting across the scene.
  - Same room/phase with the new Settings toggle switched off: both the
    glow and the dust motes disappear entirely, confirming the toggle
    actually gates rendering rather than just lowering opacity.
- The only console errors seen are the same pre-existing sandbox limitation
  noted throughout this project (no real Tauri `invoke` bridge when running
  via plain `vite` in a browser) — not a regression from this change.

**Next from the audit's prioritized list:** wiring LifeOS's Pomodoro timer
start/stop to a "focused" Felix reaction, then the remaining per-module work
in the order the audit lays out.

## Felix focus-session reaction (2026-12-21)

**What was built:** The audit's priority list item 4 asked to wire LifeOS's
existing Pomodoro timer to a Felix companion reaction. `CompanionAnimationState`
has no literal `"focused"` member (it's a closed union), and the reaction
system is inherently one-shot — both `CompanionApp.tsx` and `RoomFelix2D.tsx`
auto-revert any emitted reaction back to `idle` after a hardcoded 1600ms —
so rather than invent a new state (which would also need new companion art
in `CompanionPlaceholderArt.tsx`), this reuses the existing `"studying"`
state, which is already visually distinct (book + pencil accessory) and
already used for `APP_OPEN_REACTIONS.study`.

In `src/modules/lifeos/sections/StudySection.tsx`'s `PomodoroTimer`:
- A `useEffect` re-emits `emitCompanionReaction("studying")` every 1400ms
  for as long as `running && phase === "focus"` — shorter than the 1600ms
  auto-revert window, so the reaction stays "on" continuously while a focus
  session is actually counting down, and simply stops re-emitting (letting
  the existing auto-revert take over) the moment the session is paused,
  reset, or finishes.
- `handlePhaseComplete()` now also fires a one-shot
  `emitCompanionReaction("celebrating")` right when a focus phase completes
  (before advancing to the break phase).
- Deliberately **no** explicit "emit idle on stop" was added: that would
  race with the "celebrating" one-shot above, since both `running` and
  `phase` change together in the same completion call, which would
  re-trigger the running/phase effect's cleanup at nearly the same instant.
  Relying solely on the pre-existing 1.6s auto-revert avoids that race
  entirely — at most one reaction is ever actively emitted per "stop" case.

**Verification:**
- `npx tsc --noEmit`, `npx vitest run` (35/35), `npx vite build`, and
  `cargo build` (src-tauri) all pass clean.
- **Sandbox limitation discovered and worked around**: the entire companion
  emit/listen bridge (`@tauri-apps/api/event`'s `emit`/`listen`) does not
  function at all in this plain-`vite`-in-browser sandbox, for any reaction
  (not just this new one) — `listen()` calls `transformCallback()` which
  needs `window.__TAURI_INTERNALS__`, which doesn't exist here, so the
  listener in `CompanionApp.tsx`/`RoomFelix2D.tsx` never actually registers.
  This was true before this change too; it just hadn't been traced to its
  root cause until now. Confirmed by reading `@tauri-apps/api/core.js` and
  `event.js` directly.
- To get genuine live verification despite that, this session used Tauri's
  own officially-shipped test utility, `mockIPC`/`shouldMockEvents` from
  `@tauri-apps/api/mocks.js` (not a fake of this project's own logic — it's
  Tauri's own test harness), injected via Playwright's `page.addInitScript`,
  configured so only `plugin:event|*` commands are handled for real and
  every other `invoke()` call still rejects exactly as it did before (so
  settings/window/widget hydration still falls back to defaults exactly as
  it always has in this sandbox — nothing about that behavior changed).
- With the mock active: clicked the Pomodoro Play button (timer counted
  down live, 25:00 → 24:58), waited 800ms, screenshotted Felix, clicked
  Pause, waited 2200ms (past the 1.6s auto-revert window), screenshotted
  again. Cropped tightly to Felix's sprite in all three shots (before /
  during / after-pause): the "during" screenshot visibly shows the gray
  book accessory on Felix's torso that both the "before" and "after-pause"
  screenshots lack — confirming the `"studying"` reaction fires while the
  focus session runs and correctly reverts to idle once it's paused. Zero
  page errors were logged during this run.
- **Real end-to-end verification still outstanding**: this sandbox can only
  exercise the bridge via Tauri's test mock, not the real IPC transport. A
  genuine compiled Tauri build (real desktop app, not this sandbox) would
  exercise the actual `emit`/`listen` bridge directly with no mock needed,
  and should be checked there too before fully trusting this in production.

**Next from the audit's prioritized list:** remaining room hotspots
(Calendar/wardrobe), then new modules in priority order (Learning Hub →
Creative Studio → Games → STAY SPACE → Instruments), then backup/restore.

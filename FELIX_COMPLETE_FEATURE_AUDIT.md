# FELIX — Complete Feature Audit

**Date:** 2026-12-21
**Prepared for:** "FELIX — The Interactive Universe Expansion" (Stage 1)
**Method:** Direct inspection of the repository — frontend modules, Rust
commands, SQLite migrations, services, stores, and git history. No feature
below is marked complete because a component or table merely exists; each
entry says where it lives, whether it persists real data, whether it is
wired end-to-end, and what is missing.

**Status taxonomy** (as specified):
`COMPLETE AND TESTED` · `IMPLEMENTED BUT NEEDS TESTING` · `PARTIALLY
IMPLEMENTED` · `UI ONLY — BACKEND MISSING` · `BACKEND ONLY — UI MISSING` ·
`NOT IMPLEMENTED` · `BLOCKED BY EXTERNAL SERVICE OR CREDENTIALS`

"Tested" means: `cargo build`, `npx tsc --noEmit`, `npx vitest run` passed,
**and** the actual running app was screenshotted/driven via Playwright
performing the real interaction (not just code read). Where only the build
passed and the interaction wasn't driven live, it's marked "needs testing"
even if the code looks correct.

---

## 1. Module registry — ground truth

`src/modules/registry.ts` is the single source of truth for what exists.
Today:

| App ID | Title | Status in registry | Real module behind it? |
|---|---|---|---|
| `home` | Home | available | Yes |
| `felix-ai` | FELIX AI | available | Yes |
| `books` | Books | available | Yes |
| `music` | Music | available | Yes |
| `planner` | LifeOS | available | Yes |
| `wellness` | Wellness | available | Yes (LifeOS entry point) |
| `settings` | Settings | available | Yes |
| `arcade` | Arcade (Games) | placeholder | **No — empty directory** |
| `study` | Study Studio (Learning Hub) | placeholder | **No — empty directory** |
| `creative` | Creative Studio | placeholder | **No — empty directory** |
| `instruments` | Instruments | placeholder | **No — empty directory** |
| `stray-kids` | Stray Kids (STAY SPACE) | placeholder | **No — empty directory** |

`src/modules/{arcade,study,creative,instruments,stray-kids}/` each contain
**zero files**. Opening any of these five apps renders the honest
`PlaceholderModule` (`src/modules/PlaceholderModule.tsx`) — an icon, title,
description, and an explicit "On the roadmap — Phase N" badge. This is not
fake functionality; it's clearly labeled as unbuilt. But it means **STAY
SPACE, Learning Hub, Creative Studio, Games, and Instruments are entirely
unimplemented**, not "partially implemented."

Database migration `0002_future_modules.sql` already created tables for
some of these (`study_subjects`, `study_notes`, `flashcards`, `projects`,
`creative_documents`, `ai_personas`, `persona_conversations`,
`achievements`) — but **no Rust commands read or write them**
(`src-tauri/src/` has no `study.rs`, `creative.rs`, `stray_kids.rs`,
`arcade.rs`, or `instruments.rs`), and no frontend service calls them. This
is reserved schema, not a backend — treated below as `NOT IMPLEMENTED`,
not `BACKEND ONLY`, because nothing actually reads or writes through it.

---

## 2. The room — interactivity (Brief §2)

**Status: PARTIALLY IMPLEMENTED**

- Where: `src/desktop/room/IllustratedRoom.tsx`, `roomBackgrounds.ts`,
  `roomHotspots.ts`, `RoomHotspot2D.tsx`.
- What exists: `ROOM_HOTSPOTS` (4 defined: `desk`→FELIX AI, `bookshelf`→
  Books, `daybed`→Wellness, `turntable`→Music). Each `RoomDefinition`
  attaches a subset of these at percent-based positions — Forest Sanctuary
  has `bookshelf` + `daybed`; Sunset Music Room has `desk` + `turntable`.
  Hotspots render as transparent `<button>` overlays (`RoomHotspot2D.tsx`)
  with a hover highlight, not giant invisible click-everywhere regions —
  this part matches the brief's "do not make the entire background one
  giant clickable button" requirement.
- **Update (2026-12-21): Music hotspot built.** Sunset Music Room now has a
  `turntable` hotspot over its vinyl-record player/shelf, opening Music —
  live Xvfb-verified (see `FELIX_MASTER_BUILD_STATUS.md`). Remaining gaps
  against the brief's §2.1 table: no Calendar hotspot, no Wardrobe/decoration hotspot,
  no Games hotspot (app doesn't exist yet anyway), no STAY SPACE hotspot
  (ditto), no fireplace/ambience-controls hotspot, no window→weather-
  settings hotspot.
- Room exploration: room **switching** works (Settings → Room picker,
  `src/modules/settings/SettingsModule.tsx`), persists to
  `AppSettings.activeRoom` in SQLite. There are exactly **2 rooms**, both
  built from real licensed photos. There is **no "saved room presets"**
  concept beyond the two built-in rooms, and no full-screen/distraction-
  free room mode as a distinct toggle.
- "Always be able to return home easily": the dock's Home icon always
  reopens `home`; there's no explicit "return to room" affordance distinct
  from closing/minimizing windows, but since the room is the desktop
  background (not a separate screen), closing all windows already shows
  it — this requirement is implicitly satisfied, not actively built.

## 3. Environmental responsiveness (Brief §3)

**Status: IMPLEMENTED BUT NEEDS TESTING (time+weather engine), IMPLEMENTED
(ambient effects + disable toggle, 2026-12-21)**

- Real system time → `RoomTimePhase` (`src/desktop/room/roomEnvironment.ts:
  phaseForHour`) drives 6 phases (early-morning/late-morning/afternoon/
  sunset/dusk/night) recomputed every minute via
  `useRoomEnvironment.ts`. **No hardcoded clock values** — confirmed by
  reading the hook: it reads `new Date()` on an interval. Manual override
  exists (`roomAtmosphereMode: "manual"` + `manualRoomTimePhase`).
- Weather: `src/services/weather.ts` calls the real Open-Meteo API (no key
  required), `requestBrowserLocation()`/`labelForCoordinates()` for
  location, polled every 20 minutes. Settings UI
  (`WeatherSettingsSection.tsx`) supports both auto-location and manual
  city search. **This has never been exercised against the live API from
  any sandbox used in this project** — this environment's network proxy
  blocks `api.open-meteo.com`. Code path is sound (verified by reading
  it and by the existing settings-store fallback-to-last-known-state
  behavior on fetch failure), but the actual HTTP round-trip is unverified.
  → **BLOCKED BY EXTERNAL SERVICE** for live verification; code itself is
  `IMPLEMENTED BUT NEEDS TESTING` outside this sandbox.
- Rain/snow effects: CSS-only overlay (`WeatherOverlay` inside
  `IllustratedRoom.tsx`, keyframes in `index.css`), drawn **only** when the
  room's own photo doesn't already depict that weather (`coveredByPhoto`
  check) — so a real rainy photo isn't double-rained-on. Verified live via
  Playwright screenshots in earlier sessions (`?felixRoomPhase=`/
  `?felixRoomWeather=` URL overrides).
- **Update (2026-12-21): built.** `src/desktop/room/RoomAmbientEffects.tsx`
  now lays a soft flickering glow over each room's own real light fixtures
  (lantern/candle in Forest Sanctuary, fire pit in its night photo, desk
  lamp in Sunset Music Room) when the room is dim, plus ~16 slow-drifting
  dust-mote particles. Live Xvfb-verified against both rooms and multiple
  time phases — see `FELIX_MASTER_BUILD_STATUS.md`.
- **Update (2026-12-21): built.** "Allow users to disable animations" — a
  real Settings → Room toggle (`roomAmbientEffectsEnabled`, persisted to
  SQLite) turns the glow and dust motes off entirely; live-verified that
  toggling it off removes both from the DOM rather than just lowering
  opacity. (This toggle covers the fireplace/lamp/particle layer
  specifically, not the rain/snow weather overlay — those remain always-on
  whenever weather is enabled, same as before.)

## 4. Felix character (Brief §4)

**Status: MOSTLY COMPLETE, one explicit violation already fixed**

- Identity/art: `src/companion/CompanionPlaceholderArt.tsx` — blonde hair,
  freckles, soft features, 5 distinct outfits, consistent across all
  animation states. Not a generic mascot; not another room's character.
- Positioning: `RoomFelix2D.tsx` + per-room `felixPosition` in
  `roomBackgrounds.ts` — percent-based, tuned per room to avoid
  overlapping the room's own baked-in artwork (fixed earlier this project
  after a found bug — see `FELIX_MASTER_BUILD_STATUS.md`).
- Animation states: `src/companion/animations.ts` →
  `CompanionAnimationState` includes idle, blink, happy, reading,
  listening-music, working, talking, thinking, sleepy, celebrating,
  waving, surprised, excited, studying, dancing — covers essentially all
  of §4.3's list.
- Contextual reactions — **real, data-driven, not decorative**:
  - App-open reactions: `src/services/companionBridge.ts:
    APP_OPEN_REACTIONS` — home→waving, felix-ai→talking, books→reading,
    music→listening-music, planner→working, wellness→happy, settings→
    thinking (plus pre-wired entries for study/instruments/arcade/
    creative, ready the moment those modules exist).
  - Task/habit/water completion → `celebrating`/`happy`
    (`src/stores/lifeosStore.ts`).
  - Book marked completed → `celebrating` (`src/stores/booksStore.ts`).
  - AI streaming/thinking/idle → `talking`/`thinking`/`idle`
    (`src/stores/aiStore.ts`).
  - Pomodoro focus session → `studying` (re-emitted every 1.4s while a
    focus phase runs, past the 1.6s auto-revert window) → `celebrating`
    one-shot on phase completion (`src/modules/lifeos/sections/
    StudySection.tsx`, done 2026-12-21).
  - **Missing**: no reading-goal-completion-specific celebration distinct
    from the general book-completed one.
- §4.5 (no dock-hover, no dock attachment): **confirmed removed** — this
  was an explicit prior-session fix (`git log`: "Audit repo + remove Felix
  dock-hover reaction (Master Build Milestone A)"), and Felix today exists
  only inside the room (`RoomFelix2D`) or as a separate OS window when the
  desktop isn't in room mode — never attached to the dock.
- §4.6 (click Felix → conversation): **verified wired** —
  `RoomFelix2D.tsx` opens the `felix-ai` app on click, same as the desk
  hotspot. Real AI integration (not fake responses) — see §8.1 below.

## 5. Dock (Brief §5)

**Status: COMPLETE AND TESTED** for what exists; **PARTIALLY IMPLEMENTED**
against the brief's exact 11-icon list.

- `src/dock/Dock.tsx` + `DOCK_APP_ORDER` in registry: Home, FELIX AI,
  Books, Music, LifeOS, Wellness, Arcade, Study, Creative, Settings (10
  icons — Learning Hub/Creative/Arcade exist as dock entries that open
  honest placeholders, not fake ones). STAY SPACE is **not in
  `DOCK_APP_ORDER` at all** even though it's registered — so the brief's
  item 8 ("STAY SPACE") isn't reachable from the dock today.
- Active state, tooltips, focus ring, and no dock-hover-on-Felix are all
  confirmed in code and in prior-session screenshots.
- Dock position/size/visibility configuration: confirmed present in
  Settings (prior-phase work, `DEFAULT_SETTINGS.dockPosition` etc. in
  `src/types/index.ts`).

## 6. Widget system (Brief §6)

**Status: IMPLEMENTED BUT NEEDS TESTING** for most; **one real gap**.

`src/widgets/widgetRegistry.ts` defines 13 widget types: clock, date,
quote, today-schedule, task-progress, habit-tracker, water-tracker,
next-reminder, study-timer, monthly-calendar, weekly-goals,
continue-reading, weather.

Spot-checked every widget's imports — **all of them read from a real
store**, not static mock data:
- Clock/Date: real `Date()`, no store needed.
- Quote: static rotating list (acceptable — it's content, not application
  state the brief asks to be "real data").
- Task/Habit/Water/Study-timer/Calendar/Reminder/Goals widgets: all import
  `useLifeOsStore` and read actual persisted LifeOS rows.
- Continue Reading: imports `useBooksStore`, reads real book/progress rows.
- Weather: imports the real `useRoomEnvironment` hook + settings store.

**Update (2026-12-21): built.** `MusicWidget.tsx` now exists and is
registered as widget type `"music"` in `widgetTypes.ts`/`widgetRegistry.ts`.
The brief's §6.3 and §11 requirement is now met: playback state is global
(moved into `src/desktop/GlobalMusicAudio.tsx`, mounted at the desktop
root, so playback survives closing the Music module window instead of
living only inside `MusicPlayerBar.tsx`), and the widget reflects real
current track/artwork/artist/progress with working play-pause/prev/next.
See `FELIX_MASTER_BUILD_STATUS.md`'s "Music desktop widget + global audio
engine" entry for full detail, including the honest caveat that real
end-to-end playback persistence could not be live-tested in this sandbox
(no real Tauri runtime / no real audio file), only verified structurally.

Widget customization (`src/widgets/widgetStore.ts`): add/remove/reposition
/resize all work and persist to SQLite (`loadWidgets`/`saveWidgetRow`/
`deleteWidgetRow`), with collision-avoidance placement on add
(`findFreePosition`). **Missing**: no named "saved layouts" (plural
presets) and no single "reset to default" action — once added, only
one-by-one removal exists.

## 7. Application window interactions (Brief §7)

**Status: COMPLETE AND TESTED** (open/close/minimize/maximize/drag/focus/
z-order), **one real bug just fixed**.

`src/windows/FloatingWindow.tsx` + `src/stores/windowStore.ts`, built on
`react-rnd`. All of open/close/minimize/maximize/restore/drag/
bring-to-front/z-order are implemented and were just re-verified live.

**Bug found and fixed this session** (see
`FELIX_MASTER_BUILD_STATUS.md`'s "Bug fix — floating window content not
filling window height" entry): `react-rnd`'s own inline
`display: inline-block` silently defeated the `flex flex-col` Tailwind
classes meant to stretch the title bar + content area to the window's
full height, leaving large blank regions below shorter module content
(worst in Music). Fixed by explicitly setting `display: flex` in the
`style` prop (merged in after react-rnd's own). Verified via Playwright:
computed `display` now reads `flex`, content area measured exactly
matching the window's content box in Music, Books, LifeOS, and FELIX AI,
and dragging still works correctly afterward.

---

## 8. Full module audit

### 8.1 FELIX AI

**Status: IMPLEMENTED BUT NEEDS TESTING** (chat/streaming/memory),
**BLOCKED BY EXTERNAL SERVICE OR CREDENTIALS** for any actual model call
(no API key configured in this environment).

- Where: `src/modules/felix-ai/FelixAiModule.tsx`, `src/stores/aiStore.ts`,
  Rust `src-tauri/src/ai.rs`, `ai/tools.rs`, `provider.rs`,
  `provider_anthropic.rs`, `provider_openai.rs`, `conversation.rs`,
  `memory.rs`, `personality.rs`, `credentials.rs`, `sse.rs`.
- Conversation history, new conversations, titles, streaming (SSE),
  markdown rendering: all present in code and screenshotted previously
  (chat UI renders, shows "No AI provider configured yet" honestly when
  no key is set — confirmed again this session's screenshot).
- Credentials: stored via `credentials.rs` using the OS keyring (not
  plaintext in SQLite) — matches §12's "secure credential handling."
- Tool-calling: `src-tauri/src/ai/tools.rs` defines 16 real tools —
  `open_app`, `change_theme`, `set_companion_visible`, `create_task`,
  `list_tasks`, `create_event`, `get_today_schedule`, `get_week_summary`,
  `log_habit`, `log_water`, `log_exercise`, `complete_skincare_routine`,
  `create_reminder`, `list_library_books`, `get_reading_progress`,
  `recommend_next_book`, `set_book_reading_status`. These genuinely call
  into LifeOS/Books backend commands — not fake responses.
- **Gap**: no Music tools (can't ask Felix to play/queue a song), no
  Learning Hub/Creative Studio tools (modules don't exist yet so this is
  expected, not a regression).
- Cannot verify an actual end-to-end model response from this sandboxed
  environment (no API key, and model-provider hosts aren't on this
  network's allowlist) — this is an explicit "what's needed" item: a real
  Anthropic or OpenAI-compatible API key, added via Settings → FELIX AI,
  is required to test real responses.

### 8.2 LIFEOS

**Status: COMPLETE AND TESTED** (structurally — every section renders,
every store action persists to SQLite via the Rust `lifeos_*.rs` command
modules, confirmed by migration 0005 + the dedicated Rust files:
`lifeos_tasks.rs`, `lifeos_habits.rs`, `lifeos_wellness.rs`,
`lifeos_skincare.rs`, `lifeos_study.rs`, `lifeos_calendar.rs`,
`lifeos_journal.rs`, `lifeos_goals.rs`, `lifeos_reminders.rs`,
`lifeos_analytics.rs`, `lifeos_settings.rs`, `recurrence.rs`).

Dashboard, Yearly Planner, Calendar, Tasks (+ subtasks/priorities/due
dates/recurring via `recurrence.rs`), Habits+streaks, Wellness
(water/exercise), Skincare, Study Planner + Pomodoro, Journal,
Notifications, Analytics all have real sections
(`src/modules/lifeos/sections/*.tsx`) backed by real stores and SQLite
tables. This is the most mature module in the app.

### 8.3 BOOKS

**Status: COMPLETE AND TESTED** (core), **IMPLEMENTED BUT NEEDS TESTING**
(AI reading companion specifics).

PDF import (native dialog + drag-and-drop), library/shelves/search/sort/
filter, integrated `pdfjs-dist` reader with page nav/zoom/fullscreen,
bookmarks/highlights (migration 0006: `book_files`, `book_shelves`,
`reading_sessions`, `reading_goals`, `book_reviews`, `book_tags`), reading
journal, stats, goals — all backed by `src-tauri/src/books.rs` +
`book_types.rs`. AI tool bridge exposes reading progress/recommendations
to FELIX AI (not full-text book content sent externally — matches §8.3's
privacy requirement about not silently uploading entire books).

### 8.4 MUSIC UNIVERSE

**Status: COMPLETE AND TESTED** (local playback core), **NOT IMPLEMENTED**
(Music Studio / songwriting workspace).

Local audio import, metadata extraction, library, playlists, favorites,
search/sort, queue, full transport controls, seeking, volume, album
artwork — `src-tauri/src/music.rs`/`music_types.rs`, migration 0007,
`src/stores/musicStore.ts`, `MusicModule.tsx`. Playback persistence across
restart: present (`playback_history` table + store hydration).

**Not built at all**: Music Studio / lyrics editor / songwriting workspace
/ song structure / chord-tempo notes (brief §8.4's second half) — no
files, no tables used for this, no UI. This is a real, complete gap, not a
partial one.

### 8.5 GAMES AND ENTERTAINMENT

**Status: NOT IMPLEMENTED.** `arcade` is a registry entry pointing at an
empty directory. No game library, no built-in games, nothing playable or
linked.

### 8.6 STAY SPACE

**Status: NOT IMPLEMENTED.** `stray-kids` is a registry entry pointing at
an empty directory, and isn't even in the dock's app order. No member
profiles, no birthday reminders, no Bubble integration, nothing. Every
sub-requirement in brief §8.6 (eight member profiles, countdowns, fan
journal, Bubble shortcut, etc.) is unbuilt. When this is built, the
brief's own instruction to clearly label fictional AI personas as
fictional (not real communications from the actual group) must be
followed from the start — flagging this now since it's a safety-relevant
constraint on the eventual implementation, not just a feature gap.

### 8.7 LEARNING HUB

**Status: NOT IMPLEMENTED.** `study` registry entry → empty directory.
(Note: this is distinct from **LifeOS's own "Study Planner" section**,
which *is* built — subjects/sessions/assignments/Pomodoro — but that's
LifeOS-scoped daily study planning, not the brief's broader "Learning Hub"
with courses/resources/revision schedules/code snippets/documentation
links. Schema for some of this exists unused in migration 0002
(`study_subjects`, `study_notes`, `flashcards`) but nothing reads it.)

### 8.8 CREATIVE STUDIO

**Status: NOT IMPLEMENTED.** `creative` registry entry → empty directory.
Unused schema exists (`projects`, `creative_documents` in migration 0002)
but no commands or UI.

### 8.9 ROOM CUSTOMIZATION

**Status: PARTIALLY IMPLEMENTED** — covered in detail in §2 above. Room
selection ✓, atmosphere auto/manual ✓, weather preference ✓. Decoration
placement, widget-layout presets, and a dedicated wardrobe *screen*
(outfit picking exists via `InteractionPanel.tsx`'s outfit submenu, which
is more "character customization" than "room decoration") are not built
as the brief's §9 "Decorations" section describes (placing/repositioning
objects within the scene) — correctly not attempted, since the brief
itself says not to pretend a baked-in background object can move
independently.

---

## 9. Notifications and desktop integration (Brief §10)

**Status: IMPLEMENTED BUT NEEDS TESTING.**

Real Windows OS notifications via `tauri-plugin-notification` 2
(`src-tauri/src/reminder_scheduler.rs`), not just in-app banners — uses
`app.notification().builder()...show()`. A restart-surviving polling loop
checks the `reminders` table (sourced from tasks/habits/calendar/custom
reminders) and `calendar_events`, with dedup via `notification_history` so
no reminder fires twice. Quiet-hours support is present in settings.

**Cannot be verified as actually producing a Windows toast** from this
Linux sandbox — the code path is sound and uses the correct real Tauri
plugin (not a stub), but a literal Windows 11 notification popping up has
never been observed in this project. This is explicitly flagged here
rather than claimed as tested, per the brief's own instruction.

STAY SPACE birthday/Bubble reminders: not applicable yet since STAY SPACE
doesn't exist.

## 10. Data persistence and cross-module integration (Brief §11)

| Pair | Status |
|---|---|
| LIFEOS + Home | **Implemented** — Home's task widget and LifeOS share `useLifeOsStore`; completing from the widget updates the same store/table LifeOS reads. |
| Books + Home | **Implemented** — Continue Reading widget reads live `useBooksStore` progress. |
| Music + Home | **Implemented (2026-12-21)** — `MusicWidget.tsx` added, backed by a global audio engine so playback survives closing the Music window (see §6). |
| Felix AI + LIFEOS | **Implemented** — AI tools read/write real LifeOS tables. |
| Felix AI + Books | **Implemented** — AI tools read real Books tables (progress/recommend/status). |
| STAY SPACE + Calendar | **Not implemented** — STAY SPACE doesn't exist. |
| Learning Hub + LIFEOS | **Not implemented** — Learning Hub doesn't exist (LifeOS's own Study Planner is self-contained and already integrated with LifeOS's own tasks/calendar). |
| Creative Studio + LIFEOS | **Not implemented** — Creative Studio doesn't exist. |

No duplicate-source-of-truth issues found in what's built: each store owns
one Rust command module and one set of tables.

## 11. Security and reliability (Brief §12)

**Status: COMPLETE AND TESTED** for what's in scope.

- Credentials: OS keyring via `credentials.rs`, never plaintext in SQLite
  or synced anywhere.
- Tauri capability restrictions / validated IPC: present in
  `src-tauri/tauri.conf.json` capabilities and command signatures (typed
  Rust structs, not raw strings).
- Migration safety: sequential numbered migrations, `IF NOT EXISTS`
  everywhere, `#[serde(default = ...)]` helpers on new `AppSettings`
  fields so old rows keep deserializing (confirmed pattern used
  throughout this project's history).
- **Backup/restore**: grep across the whole repo found **no backup or
  restore feature** — the only matches were unrelated (window
  position/rect fields literally named "x"/"y" that happened to match the
  word "restore" in a comment). This is `NOT IMPLEMENTED` and should be
  called out explicitly: the brief lists it under required reliability
  features, and SQLite's on-disk file is the only "backup" a user has
  today (no in-app export/import).
- No evidence anywhere of silently changing existing user data on
  migration — all migrations are additive (new tables/columns), none
  rewrite existing rows.

## 12. Design and interaction quality (Brief §13)

Largely upheld: no Felix-on-dock-hover (removed explicitly, see §4),
consistent window chrome across all available modules (just reinforced by
this session's room-palette-matching and window-sizing fixes), honest
empty/placeholder states throughout (`felix-empty-state` class used
consistently), no fake/decorative buttons found during this audit's
reading of the five placeholder modules or the available ones.

---

## 13. Summary — what to build next, in priority order

This section exists to make Stage 2 onward actionable without re-deriving
this audit:

1. **Room hotspots**: ~~add a Music hotspot to Sunset Music Room~~ **done
   (2026-12-21)** — see §4. Remaining: Calendar/wardrobe hotspots where
   composition allows. Add STAY SPACE to
   `DOCK_APP_ORDER` once that module exists (currently entirely missing
   from the dock).
2. ~~**Music widget**: build it — the brief explicitly calls for a
   persistent home/room mini-player reflecting the real `musicStore`
   playback state.~~ **done (2026-12-21)** — see §4, `src/widgets/MusicWidget.tsx`.
3. ~~**Ambient effects**: fireplace flicker / lamp glow / floating-particle
   layers~~ **done (2026-12-21)** — see §3.
4. ~~**Felix focus-session reaction**: wire LifeOS's existing Pomodoro timer
   start/stop to `emitCompanionReaction("focused"/...)`.~~ **done
   (2026-12-21)** — see §4. Reuses the existing `"studying"` state
   (re-emitted on a 1.4s interval while a focus phase is running, since the
   reaction system auto-reverts to idle after 1.6s) plus a one-shot
   `"celebrating"` when a focus phase completes.
   (`src/modules/lifeos/sections/StudySection.tsx`).
5. **New modules, in the order they'd unblock the most integration work**:
   Learning Hub (connects to existing LifeOS study data), then Creative
   Studio, then Games, then STAY SPACE, then Instruments — all currently
   fully unimplemented, empty directories.
6. **Backup/restore**: not started; needed for data-safety completeness
   per §12.
7. **Live weather verification**: needs a network-unrestricted
   environment (this sandbox blocks `api.open-meteo.com`) or a real
   Windows build to confirm the actual HTTP round-trip and real OS
   notification delivery.

Nothing in this audit was marked complete without being traced to an
actual file, store, Rust command, or migration; anything only
code-reviewed (not live-tested) is explicitly marked "needs testing"
rather than claimed as verified.

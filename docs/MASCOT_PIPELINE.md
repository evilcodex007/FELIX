# FELIX Mascot — Character & Asset Pipeline

## What exists today

Felix is an **original, non-celebrity character** — a wholly fictional
anime-inspired companion. No character art in this repository is modeled
on, or intended to resemble, any real person.

**Character brief** (for whoever illustrates the final art):

- Soft blonde hair, slightly fluffy and layered (not flat chibi strands).
- Warm, expressive eyes — large, amber-brown, with visible highlights.
- Soft facial features, gentle smile, light freckles across both cheeks.
- Cozy, oversized hoodie with a kangaroo pocket and drawstrings; over-ear
  headphones are a permanent accessory.
- Warm, playful, affectionate personality — shown through posture and
  expression, not through exaggerated chibi proportions.
- Outfit recolors with the active season/theme (see `outfit` prop —
  currently `"default"` / `"christmas-sweater"`).

Required poses (all present as `CompanionAnimationState` values in
`src/types/index.ts` and as clips in `src/companion/animations.ts`): idle,
blink, happy, excited, sleepy, sleeping, thinking, talking, surprised,
waving, working, sad, celebrating, walking, reading, studying, dancing,
listening-music. (Felix lives in the room and never reacts to a hovered
dock/app icon, so there is deliberately no "hover-reaction" pose.)

## The current placeholder

`src/companion/CompanionPlaceholderArt.tsx` draws Felix procedurally with
gradient-shaded SVG: layered hair, headphones, an oversized hoodie, and a
per-pose arm/accessory system. It is deliberately more detailed than a flat
chibi silhouette so engineering and layout can be judged honestly, but it
is **not** final character art and is not claimed to be.

## The swap seam

`src/companion/CompanionRenderer.tsx` is the only place that decides
between the placeholder and real art. It reads each pose's clip from
`ANIMATION_CLIPS` (`src/companion/animations.ts`):

```ts
export interface AnimationClip {
  state: CompanionAnimationState;
  label: string;
  asset: string | null;   // <- set this to switch a pose to real art
  frameCount: number;
  fps: number;
  loop: boolean;
  durationMs: number | null;
}
```

- `asset: null` (today, every pose) → `CompanionRenderer` renders
  `CompanionPlaceholderArt`.
- `asset: "/mascot/felix/idle.webp"` → `CompanionRenderer` instead treats
  that file as a single horizontal sprite strip of `frameCount` equal-width
  square frames and steps through them at `fps`, with no other code change
  anywhere in the companion, the dock-hover system, or any module that
  triggers a reaction via `EVT_COMPANION_REACT`.

## Dropping in real art

1. Produce transparent-background PNG or WebP frames per pose, following
   the character brief above, at a square aspect ratio.
2. Lay each pose's frames out as one horizontal strip (`frameCount` equal
   square cells) and save it under `public/mascot/felix/<pose>.webp`.
3. Set that pose's `asset` field in `src/companion/animations.ts` to
   `"/mascot/felix/<pose>.webp"` and correct `frameCount`/`fps` to match.
4. Nothing else changes — `CompanionRenderer` picks it up automatically.

Poses can be migrated one at a time; the placeholder keeps covering any
pose that doesn't have real art yet.

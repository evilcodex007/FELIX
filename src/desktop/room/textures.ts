import * as THREE from "three";

/**
 * Procedural canvas-drawn textures for the room's furniture materials.
 * Zero external assets, zero network, zero licensing risk: every texture
 * is 2D canvas drawing code rasterized into a THREE.CanvasTexture. This is
 * the code-only alternative to sourcing real material scans — it adds
 * visible grain/weave detail that a flat meshStandardMaterial color can't,
 * without pretending to be a photoreal or licensed asset.
 *
 * Each generator is cached by its own key so the canvas work and the GPU
 * upload only happen once per texture, no matter how many furniture pieces
 * reuse it.
 */

const cache = new Map<string, THREE.CanvasTexture>();

function getOrCreate(key: string, build: () => THREE.CanvasTexture): THREE.CanvasTexture {
  const existing = cache.get(key);
  if (existing) return existing;
  const texture = build();
  cache.set(key, texture);
  return texture;
}

function makeCanvas(size: number): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("2D canvas context unavailable");
  return { canvas, ctx };
}

function finish(
  canvas: HTMLCanvasElement,
  repeat: [number, number]
): THREE.CanvasTexture {
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(repeat[0], repeat[1]);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

/** Seeded PRNG so a given seed always produces the same grain pattern. */
function mulberry32(seed: number) {
  let a = seed;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Warm wood-grain texture: base tone + long wavy streaks + subtle rings. */
export function woodGrainTexture(baseColor: string, seed = 1, repeat: [number, number] = [2, 2]): THREE.CanvasTexture {
  const key = `wood-${baseColor}-${seed}-${repeat.join(",")}`;
  return getOrCreate(key, () => {
    const size = 256;
    const { canvas, ctx } = makeCanvas(size);
    const rand = mulberry32(seed * 7919);

    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, size, size);

    // Long horizontal grain streaks, slightly darker/lighter than base.
    const streakCount = 26;
    for (let i = 0; i < streakCount; i++) {
      const y = (i / streakCount) * size + (rand() - 0.5) * 6;
      const lighten = rand() > 0.5;
      ctx.strokeStyle = lighten ? "rgba(255,245,230,0.10)" : "rgba(40,24,10,0.12)";
      ctx.lineWidth = 0.6 + rand() * 1.8;
      ctx.beginPath();
      ctx.moveTo(0, y);
      const segments = 6;
      for (let s = 1; s <= segments; s++) {
        const x = (s / segments) * size;
        const wave = Math.sin(s * 1.3 + i * 0.7) * 4 + (rand() - 0.5) * 3;
        ctx.lineTo(x, y + wave);
      }
      ctx.stroke();
    }

    // A few darker knot-ish blobs for variation.
    for (let i = 0; i < 3; i++) {
      const cx = rand() * size;
      const cy = rand() * size;
      const r = 4 + rand() * 6;
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, r);
      grad.addColorStop(0, "rgba(40,24,10,0.25)");
      grad.addColorStop(1, "rgba(40,24,10,0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fill();
    }

    return finish(canvas, repeat);
  });
}

/** Woven-fabric texture: crosshatched warp/weft threads over a base tone. */
export function fabricWeaveTexture(baseColor: string, seed = 1, repeat: [number, number] = [3, 3]): THREE.CanvasTexture {
  const key = `fabric-${baseColor}-${seed}-${repeat.join(",")}`;
  return getOrCreate(key, () => {
    const size = 128;
    const { canvas, ctx } = makeCanvas(size);
    const rand = mulberry32(seed * 104729);

    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, size, size);

    const thread = 5;
    for (let y = 0; y < size; y += thread) {
      for (let x = 0; x < size; x += thread) {
        const over = ((x / thread) + (y / thread)) % 2 === 0;
        ctx.fillStyle = over ? "rgba(255,255,255,0.05)" : "rgba(0,0,0,0.07)";
        ctx.fillRect(x, y, thread - 1, thread - 1);
      }
    }

    // Light speckle noise so the weave doesn't look like a perfect grid.
    for (let i = 0; i < 400; i++) {
      const x = rand() * size;
      const y = rand() * size;
      ctx.fillStyle = `rgba(0,0,0,${0.03 + rand() * 0.04})`;
      ctx.fillRect(x, y, 1, 1);
    }

    return finish(canvas, repeat);
  });
}

/** Soft cork-board texture: mottled tan base with fibrous speckling. */
export function corkTexture(seed = 1, repeat: [number, number] = [1, 1]): THREE.CanvasTexture {
  const key = `cork-${seed}-${repeat.join(",")}`;
  return getOrCreate(key, () => {
    const size = 192;
    const { canvas, ctx } = makeCanvas(size);
    const rand = mulberry32(seed * 50021);

    ctx.fillStyle = "#b68a5e";
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 900; i++) {
      const x = rand() * size;
      const y = rand() * size;
      const r = 0.6 + rand() * 1.8;
      const dark = rand() > 0.5;
      ctx.fillStyle = dark ? `rgba(90,58,30,${0.08 + rand() * 0.14})` : `rgba(220,185,140,${0.08 + rand() * 0.14})`;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }

    return finish(canvas, repeat);
  });
}

/** Warm sunset gradient for window glass, with a soft sun disc. */
export function sunsetGlassTexture(): THREE.CanvasTexture {
  return getOrCreate("sunset-glass", () => {
    const size = 256;
    const { canvas, ctx } = makeCanvas(size);

    const grad = ctx.createLinearGradient(0, 0, 0, size);
    grad.addColorStop(0, "#f7c98c");
    grad.addColorStop(0.45, "#f3a96a");
    grad.addColorStop(0.75, "#e8835f");
    grad.addColorStop(1, "#c96a66");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);

    const sunGrad = ctx.createRadialGradient(
      size * 0.5,
      size * 0.62,
      0,
      size * 0.5,
      size * 0.62,
      size * 0.42
    );
    sunGrad.addColorStop(0, "rgba(255,246,222,0.95)");
    sunGrad.addColorStop(0.5, "rgba(255,216,150,0.45)");
    sunGrad.addColorStop(1, "rgba(255,216,150,0)");
    ctx.fillStyle = sunGrad;
    ctx.beginPath();
    ctx.arc(size * 0.5, size * 0.62, size * 0.42, 0, Math.PI * 2);
    ctx.fill();

    // A few soft horizontal cloud streaks.
    for (let i = 0; i < 4; i++) {
      const y = size * (0.2 + i * 0.12);
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.fillRect(0, y, size, 3 + i);
    }

    return finish(canvas, [1, 1]);
  });
}

/** Concentric-ring rug pattern blended with a woven base. */
export function rugPatternTexture(baseColor: string, accentColor: string, seed = 1): THREE.CanvasTexture {
  const key = `rug-${baseColor}-${accentColor}-${seed}`;
  return getOrCreate(key, () => {
    const size = 256;
    const { canvas, ctx } = makeCanvas(size);
    const rand = mulberry32(seed * 88883);
    const cx = size / 2;
    const cy = size / 2;

    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, size, size);

    const rings = 7;
    for (let i = rings; i > 0; i--) {
      const r = (i / rings) * (size * 0.48);
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.fillStyle = i % 2 === 0 ? accentColor : baseColor;
      ctx.globalAlpha = 0.85;
      ctx.fill();
    }
    ctx.globalAlpha = 1;

    // Fine fringe/weave speckle for texture.
    for (let i = 0; i < 700; i++) {
      const x = rand() * size;
      const y = rand() * size;
      ctx.fillStyle = `rgba(0,0,0,${0.03 + rand() * 0.05})`;
      ctx.fillRect(x, y, 1, 1);
    }

    return finish(canvas, [1, 1]);
  });
}

/** Low, random-height bump map to go with woodGrainTexture for subtle relief. */
export function woodGrainBumpMap(seed = 1, repeat: [number, number] = [2, 2]): THREE.CanvasTexture {
  const key = `wood-bump-${seed}-${repeat.join(",")}`;
  return getOrCreate(key, () => {
    const size = 256;
    const { canvas, ctx } = makeCanvas(size);
    const rand = mulberry32(seed * 7919 + 1);

    ctx.fillStyle = "#808080";
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 26; i++) {
      const y = (i / 26) * size + (rand() - 0.5) * 6;
      ctx.strokeStyle = rand() > 0.5 ? "#9a9a9a" : "#686868";
      ctx.lineWidth = 0.6 + rand() * 1.8;
      ctx.beginPath();
      ctx.moveTo(0, y);
      for (let s = 1; s <= 6; s++) {
        const x = (s / 6) * size;
        ctx.lineTo(x, y + Math.sin(s * 1.3 + i * 0.7) * 4);
      }
      ctx.stroke();
    }

    return finish(canvas, repeat);
  });
}

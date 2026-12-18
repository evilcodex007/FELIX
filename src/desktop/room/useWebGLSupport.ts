import { useEffect, useState } from "react";

/**
 * Real feature detection, not an assumption — the master-build spec is
 * explicit that an optional/advanced feature must degrade gracefully
 * instead of crashing the app if the environment can't support it. A
 * Tauri webview without a working GPU/software-GL path can't create a
 * WebGL context at all, so this probes once and the caller falls back
 * to the flat 2D wallpaper when it fails.
 */
interface WebGLProbeResult {
  supported: boolean;
  /** True only when a real WebGL2 context came up — used to pick a default
   * graphics-quality tier for "auto" without guessing at GPU capability. */
  webgl2: boolean;
}

function probeWebGL(): WebGLProbeResult {
  try {
    const canvas = document.createElement("canvas");
    const gl2 = canvas.getContext("webgl2");
    if (gl2) return { supported: true, webgl2: true };
    const gl1 = canvas.getContext("webgl") || canvas.getContext("experimental-webgl");
    return { supported: !!gl1, webgl2: false };
  } catch {
    return { supported: false, webgl2: false };
  }
}

let cached: WebGLProbeResult | null = null;

/** Detects WebGL support once per app run and caches the result. */
export function useWebGLSupport(): WebGLProbeResult {
  const [result, setResult] = useState<WebGLProbeResult>(
    () => cached ?? { supported: true, webgl2: true }
  );

  useEffect(() => {
    if (cached === null) {
      cached = probeWebGL();
    }
    setResult(cached);
  }, []);

  return result;
}

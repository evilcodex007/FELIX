import { Suspense, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import type { PerspectiveCamera as PerspectiveCameraImpl } from "three";
import { RoomScene } from "./RoomScene";

interface Props {
  /** "high" enables shadows + fairy lights; "low" keeps the frame cheap for weaker GPUs. */
  quality: "high" | "low";
}

function IdleCameraSway() {
  const ref = useRef<PerspectiveCameraImpl>(null);
  useFrame(({ camera, clock }) => {
    const t = clock.getElapsedTime();
    camera.position.x = 1.0 + Math.sin(t * 0.12) * 0.08;
    camera.position.y = 0.5 + Math.sin(t * 0.09) * 0.04;
    camera.lookAt(0, -0.3, -2);
  });
  return null;
}

/**
 * The full-screen cozy 3D room: the desktop's replacement for the flat
 * wallpaper. Stylized/low-poly by design (see roomPieces.tsx) — honestly
 * code-built, not a claim of illustrated art fidelity. Every piece of
 * furniture that opens an app is a real, registered app id (roomHotspots.ts);
 * everything else is pure decoration and isn't clickable.
 */
export function CozyRoom({ quality }: Props) {
  const highQuality = quality === "high";

  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: "#f3e6d8" }}>
      <Canvas
        shadows={highQuality}
        dpr={highQuality ? [1, 1.5] : [1, 1]}
        camera={{ position: [1.0, 0.5, 4.7], fov: 55 }}
        gl={{ antialias: highQuality, powerPreference: "low-power" }}
      >
        <IdleCameraSway />
        <ambientLight intensity={0.55} color="#fff1dc" />
        <pointLight position={[0.3, 1.0, -2]} intensity={1.1} color="#ffb870" distance={8} />
        <directionalLight
          position={[2, 3, 2]}
          intensity={0.5}
          color="#fff6ea"
          castShadow={highQuality}
        />
        <Suspense fallback={null}>
          <RoomScene highQuality={highQuality} />
        </Suspense>
      </Canvas>
    </div>
  );
}

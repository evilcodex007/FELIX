import { Suspense, useRef } from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { ContactShadows } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
import * as THREE from "three";
import type { PerspectiveCamera as PerspectiveCameraImpl } from "three";
import { RoomScene } from "./RoomScene";
import { useDayPhase, type DayPhase } from "./useDayPhase";

interface Props {
  /** "high" enables shadows + fairy lights; "low" keeps the frame cheap for weaker GPUs. */
  quality: "high" | "low";
  /** QA/testing only: forces a specific lighting phase instead of reading the system clock. */
  phaseOverride?: DayPhase;
  /** False when the user disabled Felix, or the room doesn't own him right now. */
  showFelix: boolean;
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
export function CozyRoom({ quality, phaseOverride, showFelix }: Props) {
  const highQuality = quality === "high";
  const lighting = useDayPhase(phaseOverride);

  return (
    <div className="absolute inset-0 overflow-hidden" style={{ background: lighting.background }}>
      <Canvas
        shadows={highQuality ? { type: THREE.PCFSoftShadowMap } : false}
        dpr={highQuality ? [1, 1.5] : [1, 1]}
        camera={{ position: [1.0, 0.5, 4.7], fov: 55 }}
        gl={{
          antialias: highQuality,
          powerPreference: "low-power",
          toneMapping: THREE.ACESFilmicToneMapping,
          toneMappingExposure: lighting.exposure,
        }}
      >
        <IdleCameraSway />
        {/* Hemisphere fill: warm "sky" from the window side, cool bounce from the floor.
            Colors/intensity come from the real-clock day/night phase (useDayPhase). */}
        <hemisphereLight args={[lighting.hemiSky, lighting.hemiGround, lighting.hemiIntensity]} />
        <ambientLight intensity={lighting.ambientIntensity} color={lighting.ambientColor} />
        {/* Key light pouring through the round window: warm sun by day/sunset, cool moon by night */}
        <directionalLight
          position={[1.2, 1.4, 1.6]}
          intensity={lighting.keyIntensity}
          color={lighting.keyColor}
          castShadow={highQuality}
          shadow-mapSize={[1024, 1024]}
          shadow-camera-left={-4}
          shadow-camera-right={4}
          shadow-camera-top={4}
          shadow-camera-bottom={-4}
        />
        <pointLight
          position={[0.3, 1.0, -2]}
          intensity={lighting.windowGlowIntensity}
          color={lighting.windowGlowColor}
          distance={8}
        />
        <pointLight position={[-3.3, 0.6, -1.0]} intensity={0.35} color="#ffd977" distance={3} />
        <Suspense fallback={null}>
          <RoomScene
            highQuality={highQuality}
            windowGlow={{ color: lighting.windowGlassColor, intensity: lighting.windowGlassIntensity }}
            showFelix={showFelix}
          />
          {highQuality && (
            <ContactShadows
              position={[0, -1.49, 0]}
              opacity={0.55}
              scale={10}
              blur={2.2}
              far={2}
              color="#3a2a1c"
            />
          )}
        </Suspense>
        {highQuality && (
          <EffectComposer multisampling={0}>
            <Bloom
              luminanceThreshold={0.55}
              luminanceSmoothing={0.3}
              intensity={lighting.bloomIntensity}
              mipmapBlur
            />
            <Vignette eskil={false} offset={0.25} darkness={0.5} />
          </EffectComposer>
        )}
      </Canvas>
    </div>
  );
}

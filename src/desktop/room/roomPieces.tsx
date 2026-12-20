import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import {
  woodGrainTexture,
  woodGrainBumpMap,
  fabricWeaveTexture,
  corkTexture,
  sunsetGlassTexture,
  rugPatternTexture,
} from "./textures";

/**
 * Stylized low-poly furniture pieces for the cozy room. Deliberately built
 * from primitives (boxes, cylinders, cones) rather than imported models —
 * there is no 3D-art pipeline yet (see FELIX_MASTER_BUILD_STATUS.md), so
 * this is honest about being a code-built stylized room, not a claim of
 * illustrated/photoreal fidelity.
 */

const WOOD = "#b08968";
const WOOD_DARK = "#8a6a4e";
const CREAM = "#f3e6d8";
const RUG = "#d98e73";
const ACCENT = "#9b7fc2";
const ACCENT_DARK = "#7c62a3";
const PLANT_GREEN = "#6b8e5a";
const PLANT_GREEN_DARK = "#4f7044";
const POT_TERRACOTTA = "#c17a53";

export function Desk({ position }: { position: [number, number, number] }) {
  const topMap = useMemo(() => woodGrainTexture(WOOD, 1, [2, 1]), []);
  const topBump = useMemo(() => woodGrainBumpMap(1, [2, 1]), []);
  const drawerMap = useMemo(() => woodGrainTexture(WOOD_DARK, 11, [1, 0.6]), []);

  return (
    <group position={position}>
      <RoundedBox args={[1.6, 0.08, 0.8]} radius={0.02} position={[0, 0.72, 0]} castShadow>
        <meshStandardMaterial map={topMap} bumpMap={topBump} bumpScale={0.004} roughness={0.55} />
      </RoundedBox>
      {/* Drawer stack under the right side, replacing a bare leg */}
      <group position={[0.58, 0.36, 0.24]}>
        <RoundedBox args={[0.42, 0.68, 0.3]} radius={0.015} castShadow>
          <meshStandardMaterial map={drawerMap} roughness={0.65} />
        </RoundedBox>
        {[0.2, -0.03, -0.26].map((y) => (
          <group key={y} position={[0, y, 0.155]}>
            <RoundedBox args={[0.34, 0.18, 0.015]} radius={0.01}>
              <meshStandardMaterial color={WOOD_DARK} roughness={0.5} />
            </RoundedBox>
            <mesh position={[0, 0, 0.012]}>
              <cylinderGeometry args={[0.012, 0.012, 0.06, 8]} />
              <meshStandardMaterial color="#d8b872" metalness={0.5} roughness={0.35} />
            </mesh>
          </group>
        ))}
      </group>
      {[-0.7].map((x) =>
        [-0.32, 0.32].map((z) => (
          <mesh key={`${x}-${z}`} position={[x, 0.36, z]} castShadow>
            <cylinderGeometry args={[0.035, 0.035, 0.72, 8]} />
            <meshStandardMaterial color={WOOD_DARK} roughness={0.7} />
          </mesh>
        ))
      )}
      {/* Desk lamp */}
      <group position={[-0.58, 0.72, -0.22]}>
        <mesh position={[0, 0.015, 0]}>
          <cylinderGeometry args={[0.09, 0.1, 0.02, 16]} />
          <meshStandardMaterial color="#4a4a52" roughness={0.5} />
        </mesh>
        <mesh position={[0, 0.17, 0]}>
          <cylinderGeometry args={[0.012, 0.012, 0.3, 8]} />
          <meshStandardMaterial color="#4a4a52" roughness={0.5} />
        </mesh>
        <mesh position={[0.03, 0.34, 0.05]} rotation={[0.5, 0, 0.3]}>
          <coneGeometry args={[0.09, 0.16, 16, 1, true]} />
          <meshStandardMaterial
            color="#fff3d6"
            emissive="#ffd977"
            emissiveIntensity={0.8}
            side={THREE.DoubleSide}
          />
        </mesh>
      </group>
      {/* Mug */}
      <mesh position={[0.1, 0.78, -0.22]} castShadow>
        <cylinderGeometry args={[0.055, 0.05, 0.09, 16]} />
        <meshStandardMaterial color="#c67e8e" roughness={0.6} />
      </mesh>
      {/* Keyboard */}
      <RoundedBox args={[0.34, 0.015, 0.13]} radius={0.008} position={[0, 0.755, 0.26]} castShadow>
        <meshStandardMaterial color="#e8dcc8" roughness={0.6} />
      </RoundedBox>
      {/* A couple of loose books as desk clutter */}
      {[{ x: -0.2, c: "#8aa876" }, { x: -0.12, c: "#d98e73" }].map((b, i) => (
        <mesh key={i} position={[b.x, 0.75 + i * 0.022, -0.3]} rotation={[0, 0.15, 0]} castShadow>
          <boxGeometry args={[0.2, 0.03, 0.15]} />
          <meshStandardMaterial color={b.c} roughness={0.9} />
        </mesh>
      ))}
      {/* Laptop */}
      <group position={[0, 0.78, 0.05]}>
        <RoundedBox args={[0.42, 0.025, 0.3]} radius={0.01} position={[0, 0, 0]} castShadow>
          <meshStandardMaterial color="#3a3a42" roughness={0.4} />
        </RoundedBox>
        <RoundedBox
          args={[0.42, 0.28, 0.02]}
          radius={0.01}
          position={[0, 0.14, -0.14]}
          rotation={[-0.15, 0, 0]}
          castShadow
        >
          <meshStandardMaterial color="#3a3a42" roughness={0.4} />
        </RoundedBox>
        <mesh position={[0, 0.14, -0.129]} rotation={[-0.15, 0, 0]}>
          <planeGeometry args={[0.37, 0.23]} />
          <meshStandardMaterial color={ACCENT} emissive={ACCENT} emissiveIntensity={0.5} />
        </mesh>
      </group>
    </group>
  );
}

/** Purple upholstered armchair with a rounded cushion and curved backrest. */
export function Chair({ position }: { position: [number, number, number] }) {
  const fabricMap = useMemo(() => fabricWeaveTexture(ACCENT, 2, [2, 2]), []);
  const fabricMapDark = useMemo(() => fabricWeaveTexture(ACCENT_DARK, 2, [2, 2]), []);

  return (
    <group position={position}>
      {/* Seat cushion: a squashed sphere reads as a soft, rounded cushion
          rather than a flat slab */}
      <mesh position={[0, 0.42, 0]} scale={[0.52, 0.22, 0.52]} castShadow>
        <sphereGeometry args={[1, 20, 16]} />
        <meshStandardMaterial map={fabricMap} roughness={0.9} />
      </mesh>
      {/* Curved backrest, built from a bent cylinder segment */}
      <mesh position={[0, 0.78, -0.24]} rotation={[0.12, 0, 0]} scale={[1, 1, 0.5]} castShadow>
        <cylinderGeometry args={[0.28, 0.3, 0.68, 20, 1, true, Math.PI * 0.15, Math.PI * 0.7]} />
        <meshStandardMaterial map={fabricMapDark} roughness={0.9} side={THREE.DoubleSide} />
      </mesh>
      {/* Rolled armrests */}
      {[-0.27, 0.27].map((x) => (
        <mesh key={x} position={[x, 0.58, -0.03]} rotation={[0, 0, Math.PI / 2]} castShadow>
          <capsuleGeometry args={[0.09, 0.32, 6, 12]} />
          <meshStandardMaterial map={fabricMapDark} roughness={0.9} />
        </mesh>
      ))}
      {/* Tapered wooden legs */}
      {[-0.2, 0.2].map((x) =>
        [-0.2, 0.2].map((z) => (
          <mesh key={`${x}-${z}`} position={[x, 0.2, z]} castShadow>
            <cylinderGeometry args={[0.022, 0.032, 0.42, 8]} />
            <meshStandardMaterial color={WOOD_DARK} roughness={0.7} />
          </mesh>
        ))
      )}
    </group>
  );
}

export function Bookshelf({ position }: { position: [number, number, number] }) {
  const books = useMemo(() => {
    const colors = ["#d98e73", "#8aa876", "#e0b85f", "#7c98b3", "#c67e8e"];
    const rows: { y: number; books: { x: number; h: number; color: string }[] }[] = [];
    [0.3, 0.75, 1.2].forEach((y) => {
      let x = -0.55;
      const row: { x: number; h: number; color: string }[] = [];
      while (x < 0.5) {
        const w = 0.07 + Math.random() * 0.05;
        const h = 0.32 + Math.random() * 0.1;
        row.push({ x, h, color: colors[Math.floor(Math.random() * colors.length)] });
        x += w + 0.015;
      }
      rows.push({ y, books: row });
    });
    return rows;
  }, []);

  const bodyMap = useMemo(() => woodGrainTexture(WOOD_DARK, 3, [1.5, 2]), []);
  const shelfMap = useMemo(() => woodGrainTexture(WOOD, 4, [1.5, 0.4]), []);

  return (
    <group position={position}>
      <RoundedBox args={[1.3, 1.6, 0.32]} radius={0.02} position={[0, 0.8, 0]}>
        <meshStandardMaterial map={bodyMap} roughness={0.7} />
      </RoundedBox>
      {[0.1, 0.55, 1.0, 1.45].map((y) => (
        <RoundedBox key={y} args={[1.2, 0.03, 0.3]} radius={0.005} position={[0, y, 0.01]}>
          <meshStandardMaterial map={shelfMap} roughness={0.6} />
        </RoundedBox>
      ))}
      {books.map((row) =>
        row.books.map((b, i) => (
          <mesh key={`${row.y}-${i}`} position={[b.x, row.y + b.h / 2 + 0.03, 0.08]}>
            <boxGeometry args={[0.07, b.h, 0.22]} />
            <meshStandardMaterial color={b.color} roughness={0.9} />
          </mesh>
        ))
      )}
      {/* A few trinkets on the top shelf: small vase + a stack of framed photos */}
      <mesh position={[0.42, 1.55, 0.1]} castShadow>
        <cylinderGeometry args={[0.04, 0.05, 0.14, 12]} />
        <meshStandardMaterial color={POT_TERRACOTTA} roughness={0.7} />
      </mesh>
      <mesh position={[0.42, 1.65, 0.1]}>
        <sphereGeometry args={[0.045, 10, 8]} />
        <meshStandardMaterial color={PLANT_GREEN} roughness={0.9} />
      </mesh>
      <RoundedBox args={[0.1, 0.13, 0.015]} radius={0.004} position={[-0.3, 1.56, 0.1]} rotation={[0, 0, 0.12]}>
        <meshStandardMaterial color="#e0d6c3" roughness={0.6} />
      </RoundedBox>
    </group>
  );
}

/** Round porthole-style window with warm sunset-gradient glass and a soft light shaft. */
export function RoundWindow({
  position,
  glowColor = "#ffb870",
  glowIntensity = 0.45,
  shaftOpacity = 0.07,
}: {
  position: [number, number, number];
  /** Tints the glass + light shaft to match the room's current day/night phase. */
  glowColor?: string;
  glowIntensity?: number;
  shaftOpacity?: number;
}) {
  const glassMap = useMemo(() => sunsetGlassTexture(), []);
  const curtainMap = useMemo(() => fabricWeaveTexture(RUG, 12, [2, 4]), []);

  return (
    <group position={position}>
      <mesh castShadow>
        <torusGeometry args={[0.62, 0.05, 12, 32]} />
        <meshStandardMaterial color={WOOD_DARK} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0, -0.02]}>
        <circleGeometry args={[0.6, 32]} />
        <meshStandardMaterial
          map={glassMap}
          color={glowColor}
          emissive={glowColor}
          emissiveIntensity={glowIntensity}
          roughness={0.25}
        />
      </mesh>
      {/* Soft volumetric-feeling light shaft spilling into the room */}
      <mesh position={[0, -0.4, 0.5]} rotation={[0.35, 0, 0]}>
        <coneGeometry args={[0.75, 1.6, 24, 1, true]} />
        <meshBasicMaterial
          color={glowColor}
          transparent
          opacity={shaftOpacity}
          side={THREE.DoubleSide}
          depthWrite={false}
        />
      </mesh>
      {/* Mullions */}
      <mesh position={[0, 0, -0.01]}>
        <boxGeometry args={[1.2, 0.025, 0.02]} />
        <meshStandardMaterial color={WOOD_DARK} />
      </mesh>
      <mesh position={[0, 0, -0.01]}>
        <boxGeometry args={[0.025, 1.2, 0.02]} />
        <meshStandardMaterial color={WOOD_DARK} />
      </mesh>
      {/* Curtain rod */}
      <mesh position={[0, 0.92, 0.1]} rotation={[0, 0, Math.PI / 2]}>
        <cylinderGeometry args={[0.015, 0.015, 1.9, 8]} />
        <meshStandardMaterial color="#5a4a3a" roughness={0.5} />
      </mesh>
      {/* Curtains, gently bowed outward */}
      {[-0.78, 0.78].map((x) => (
        <mesh
          key={x}
          position={[x, -0.1, 0.1]}
          rotation={[0, x > 0 ? -0.12 : 0.12, 0]}
          castShadow
        >
          <cylinderGeometry args={[0.16, 0.16, 1.7, 8, 1, true, 0, Math.PI]} />
          <meshStandardMaterial map={curtainMap} roughness={0.9} side={THREE.DoubleSide} />
        </mesh>
      ))}
    </group>
  );
}

/** A small framed piece of wall art: a flat panel with a code-drawn abstract scene. */
export function WallArt({
  position,
  rotation = [0, 0, 0],
  variant = 0,
}: {
  position: [number, number, number];
  rotation?: [number, number, number];
  variant?: number;
}) {
  const artMap = useMemo(() => {
    const size = 128;
    const canvas = document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext("2d")!;
    const palettes = [
      ["#f3e6d8", "#e8a87c", "#9b7fc2"],
      ["#fff6ea", "#8aa876", "#6b8e5a"],
      ["#f7c98c", "#e8835f", "#7c98b3"],
    ];
    const [bg, a, b] = palettes[variant % palettes.length];
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = a;
    ctx.beginPath();
    ctx.arc(size * 0.35, size * 0.4, size * 0.22, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = b;
    ctx.beginPath();
    ctx.ellipse(size * 0.65, size * 0.68, size * 0.28, size * 0.14, 0.4, 0, Math.PI * 2);
    ctx.fill();
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
  }, [variant]);

  return (
    <group position={position} rotation={rotation}>
      <RoundedBox args={[0.42, 0.5, 0.03]} radius={0.01} castShadow>
        <meshStandardMaterial color={WOOD_DARK} roughness={0.6} />
      </RoundedBox>
      <mesh position={[0, 0, 0.018]}>
        <planeGeometry args={[0.36, 0.44]} />
        <meshStandardMaterial map={artMap} roughness={0.8} />
      </mesh>
    </group>
  );
}

/** Layered potted plant with upright foliage plus trailing hanging vines. */
export function Plant({
  position,
  hanging = false,
}: {
  position: [number, number, number];
  hanging?: boolean;
}) {
  const vineCurves = useMemo(
    () =>
      [0, 1, 2].map((i) => {
        const angle = (i / 3) * Math.PI * 2 + 0.4;
        const r = 0.08;
        return new THREE.CatmullRomCurve3([
          new THREE.Vector3(Math.cos(angle) * r, 0.5, Math.sin(angle) * r),
          new THREE.Vector3(Math.cos(angle) * r * 2.2, 0.15, Math.sin(angle) * r * 2.2),
          new THREE.Vector3(Math.cos(angle) * r * 2.6, -0.3 - i * 0.12, Math.sin(angle) * r * 2.6),
        ]);
      }),
    []
  );

  return (
    <group position={position}>
      <mesh position={[0, 0.18, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.12, 0.3, 10]} />
        <meshStandardMaterial color={POT_TERRACOTTA} roughness={0.8} />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => {
        const angle = (i / 5) * Math.PI * 2;
        const dark = i % 2 === 0;
        return (
          <mesh
            key={i}
            position={[Math.cos(angle) * 0.1, 0.5 + i * 0.06, Math.sin(angle) * 0.1]}
            rotation={[0.2, angle, 0]}
            castShadow
          >
            <coneGeometry args={[0.1, 0.4, 6]} />
            <meshStandardMaterial color={dark ? PLANT_GREEN_DARK : PLANT_GREEN} roughness={0.9} />
          </mesh>
        );
      })}
      {hanging &&
        vineCurves.map((curve, i) => {
          const leafPoints = curve.getPoints(5);
          return (
            <group key={i}>
              <mesh>
                <tubeGeometry args={[curve, 12, 0.006, 5, false]} />
                <meshStandardMaterial color={PLANT_GREEN_DARK} roughness={0.9} />
              </mesh>
              {leafPoints.slice(1).map((p, j) => (
                <mesh
                  key={j}
                  position={[p.x, p.y, p.z]}
                  rotation={[0, (i + j) * 0.9, Math.PI / 2.2]}
                  scale={[0.6, 1, 0.3]}
                >
                  <sphereGeometry args={[0.035, 6, 6]} />
                  <meshStandardMaterial color={PLANT_GREEN} roughness={0.9} />
                </mesh>
              ))}
            </group>
          );
        })}
    </group>
  );
}

export function FairyLights({
  points,
}: {
  points: [number, number, number][];
}) {
  const curve = useMemo(() => new THREE.CatmullRomCurve3(points.map((p) => new THREE.Vector3(...p))), [points]);
  const bulbs = useMemo(() => curve.getPoints(14), [curve]);

  return (
    <group>
      <mesh>
        <tubeGeometry args={[curve, 20, 0.006, 6, false]} />
        <meshStandardMaterial color="#5a4a3a" />
      </mesh>
      {bulbs.map((p, i) => (
        <mesh key={i} position={[p.x, p.y, p.z]}>
          <sphereGeometry args={[0.025, 8, 8]} />
          <meshStandardMaterial
            color="#ffe9b0"
            emissive="#ffd977"
            emissiveIntensity={1.4}
          />
        </mesh>
      ))}
    </group>
  );
}

export function Corkboard({ position }: { position: [number, number, number] }) {
  const notes = useMemo(
    () => [
      { x: -0.25, y: 0.2, color: "#e0b85f" },
      { x: 0.1, y: 0.28, color: "#d98e73" },
      { x: -0.05, y: -0.12, color: "#7c98b3" },
      { x: 0.3, y: -0.05, color: "#8aa876" },
    ],
    []
  );

  const corkMap = useMemo(() => corkTexture(5, [1, 1]), []);

  return (
    <group position={position}>
      <RoundedBox args={[1.0, 0.75, 0.04]} radius={0.02}>
        <meshStandardMaterial map={corkMap} roughness={0.95} />
      </RoundedBox>
      {notes.map((n, i) => (
        <mesh key={i} position={[n.x, n.y, 0.03]}>
          <boxGeometry args={[0.16, 0.13, 0.01]} />
          <meshStandardMaterial color={n.color} roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

export function MusicCorner({ position }: { position: [number, number, number] }) {
  const discRef = useRef<THREE.Mesh>(null);
  useFrame((_, delta) => {
    if (discRef.current) discRef.current.rotation.y += delta * 0.6;
  });
  const cabinetMap = useMemo(() => woodGrainTexture(WOOD_DARK, 6, [1, 1]), []);
  const topMap = useMemo(() => woodGrainTexture(WOOD, 7, [1, 1]), []);

  return (
    <group position={position}>
      {/* Low wide console cabinet, not a tall bin — reads as a stereo stand */}
      <RoundedBox args={[0.9, 0.5, 0.42]} radius={0.03} position={[0, 0.25, 0]} castShadow>
        <meshStandardMaterial map={cabinetMap} roughness={0.7} />
      </RoundedBox>
      <RoundedBox args={[0.94, 0.05, 0.46]} radius={0.02} position={[0, 0.52, 0]} castShadow>
        <meshStandardMaterial map={topMap} roughness={0.6} />
      </RoundedBox>
      {/* Turntable platter + tonearm */}
      <mesh ref={discRef} position={[-0.12, 0.58, 0]}>
        <cylinderGeometry args={[0.18, 0.18, 0.015, 24]} />
        <meshStandardMaterial color="#2a2a30" roughness={0.4} />
      </mesh>
      <mesh position={[0.02, 0.6, -0.1]} rotation={[0, 0, Math.PI / 5]}>
        <boxGeometry args={[0.018, 0.22, 0.018]} />
        <meshStandardMaterial color="#cfcfd6" metalness={0.6} roughness={0.3} />
      </mesh>
      {/* A pair of small speakers either side, so the silhouette reads as music */}
      {[-0.58, 0.58].map((x) => (
        <RoundedBox key={x} args={[0.22, 0.34, 0.22]} radius={0.02} position={[x, 0.17, 0.02]} castShadow>
          <meshStandardMaterial color="#3a3a42" roughness={0.8} />
        </RoundedBox>
      ))}
      {[-0.58, 0.58].map((x) => (
        <mesh key={`cone-${x}`} position={[x, 0.2, 0.14]}>
          <circleGeometry args={[0.07, 16]} />
          <meshStandardMaterial color="#1f1f24" roughness={0.9} />
        </mesh>
      ))}
    </group>
  );
}

export function Daybed({ position }: { position: [number, number, number] }) {
  const seatMap = useMemo(() => fabricWeaveTexture("#c9a882", 8, [3, 1.5]), []);
  const cushionMap = useMemo(() => fabricWeaveTexture(RUG, 9, [1.5, 1.5]), []);

  return (
    <group position={position}>
      <RoundedBox args={[1.5, 0.3, 0.7]} radius={0.03} position={[0, 0.2, 0]} castShadow>
        <meshStandardMaterial map={seatMap} roughness={0.85} />
      </RoundedBox>
      <RoundedBox args={[0.24, 0.45, 0.68]} radius={0.04} position={[-0.68, 0.45, 0]} castShadow>
        <meshStandardMaterial map={seatMap} roughness={0.85} />
      </RoundedBox>
      {[-0.4, 0.1].map((x) => (
        <RoundedBox
          key={x}
          args={[0.4, 0.18, 0.55]}
          radius={0.08}
          position={[x, 0.46, 0]}
          rotation={[0, 0, (x === -0.4 ? 1 : -1) * 0.05]}
          castShadow
        >
          <meshStandardMaterial map={cushionMap} roughness={0.95} />
        </RoundedBox>
      ))}
    </group>
  );
}

export function ToyChest({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <RoundedBox args={[0.6, 0.4, 0.4]} radius={0.03} position={[0, 0.2, 0]} castShadow>
        <meshStandardMaterial color="#7c98b3" roughness={0.8} />
      </RoundedBox>
      <RoundedBox args={[0.62, 0.08, 0.42]} radius={0.03} position={[0, 0.44, 0]} castShadow>
        <meshStandardMaterial color="#5f7c96" roughness={0.8} />
      </RoundedBox>
      {/* Little controller resting on the lid */}
      <group position={[0, 0.5, 0]} rotation={[0, 0.3, 0]}>
        <RoundedBox args={[0.26, 0.06, 0.12]} radius={0.03}>
          <meshStandardMaterial color="#3a3a42" roughness={0.5} />
        </RoundedBox>
      </group>
    </group>
  );
}

export function Rug({ position }: { position: [number, number, number] }) {
  const rugMap = useMemo(() => rugPatternTexture(RUG, "#c67e8e", 10), []);

  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <circleGeometry args={[1.5, 32]} />
      <meshStandardMaterial map={rugMap} roughness={1} />
    </mesh>
  );
}

export { CREAM, WOOD, WOOD_DARK };

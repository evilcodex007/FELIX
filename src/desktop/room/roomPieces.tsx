import { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { RoundedBox } from "@react-three/drei";
import * as THREE from "three";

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
const ACCENT = "#e8a87c";
const PLANT_GREEN = "#6b8e5a";
const POT_TERRACOTTA = "#c17a53";

export function Desk({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <RoundedBox args={[1.6, 0.08, 0.8]} radius={0.02} position={[0, 0.72, 0]} castShadow>
        <meshStandardMaterial color={WOOD} roughness={0.6} />
      </RoundedBox>
      {[-0.7, 0.7].map((x) =>
        [-0.32, 0.32].map((z) => (
          <mesh key={`${x}-${z}`} position={[x, 0.36, z]} castShadow>
            <cylinderGeometry args={[0.035, 0.035, 0.72, 8]} />
            <meshStandardMaterial color={WOOD_DARK} roughness={0.7} />
          </mesh>
        ))
      )}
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

export function Chair({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <RoundedBox args={[0.5, 0.07, 0.5]} radius={0.02} position={[0, 0.42, 0]} castShadow>
        <meshStandardMaterial color={ACCENT} roughness={0.8} />
      </RoundedBox>
      <RoundedBox args={[0.5, 0.55, 0.07]} radius={0.02} position={[0, 0.72, -0.21]} castShadow>
        <meshStandardMaterial color={ACCENT} roughness={0.8} />
      </RoundedBox>
      {[-0.2, 0.2].map((x) =>
        [-0.2, 0.2].map((z) => (
          <mesh key={`${x}-${z}`} position={[x, 0.2, z]}>
            <cylinderGeometry args={[0.03, 0.03, 0.42, 8]} />
            <meshStandardMaterial color={WOOD_DARK} />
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

  return (
    <group position={position}>
      <RoundedBox args={[1.3, 1.6, 0.32]} radius={0.02} position={[0, 0.8, 0]}>
        <meshStandardMaterial color={WOOD_DARK} roughness={0.7} />
      </RoundedBox>
      {[0.1, 0.55, 1.0, 1.45].map((y) => (
        <RoundedBox key={y} args={[1.2, 0.03, 0.3]} radius={0.005} position={[0, y, 0.01]}>
          <meshStandardMaterial color={WOOD} roughness={0.6} />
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
    </group>
  );
}

export function RoundWindow({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh>
        <torusGeometry args={[0.62, 0.05, 12, 32]} />
        <meshStandardMaterial color={WOOD_DARK} roughness={0.6} />
      </mesh>
      <mesh position={[0, 0, -0.02]}>
        <circleGeometry args={[0.6, 32]} />
        <meshStandardMaterial
          color="#ffd9a0"
          emissive="#ffb870"
          emissiveIntensity={0.6}
          roughness={0.3}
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
      {/* Curtains */}
      {[-0.78, 0.78].map((x) => (
        <RoundedBox key={x} args={[0.3, 1.7, 0.04]} radius={0.04} position={[x, -0.1, 0.08]}>
          <meshStandardMaterial color={RUG} roughness={0.9} />
        </RoundedBox>
      ))}
    </group>
  );
}

export function Plant({ position }: { position: [number, number, number] }) {
  return (
    <group position={position}>
      <mesh position={[0, 0.18, 0]} castShadow>
        <cylinderGeometry args={[0.16, 0.12, 0.3, 10]} />
        <meshStandardMaterial color={POT_TERRACOTTA} roughness={0.8} />
      </mesh>
      {[0, 1, 2, 3, 4].map((i) => {
        const angle = (i / 5) * Math.PI * 2;
        return (
          <mesh
            key={i}
            position={[Math.cos(angle) * 0.1, 0.5 + i * 0.06, Math.sin(angle) * 0.1]}
            rotation={[0.2, angle, 0]}
            castShadow
          >
            <coneGeometry args={[0.1, 0.4, 6]} />
            <meshStandardMaterial color={PLANT_GREEN} roughness={0.9} />
          </mesh>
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

  return (
    <group position={position}>
      <RoundedBox args={[1.0, 0.75, 0.04]} radius={0.02}>
        <meshStandardMaterial color="#9c7a58" roughness={0.95} />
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

  return (
    <group position={position}>
      {/* Low wide console cabinet, not a tall bin — reads as a stereo stand */}
      <RoundedBox args={[0.9, 0.5, 0.42]} radius={0.03} position={[0, 0.25, 0]} castShadow>
        <meshStandardMaterial color={WOOD_DARK} roughness={0.7} />
      </RoundedBox>
      <RoundedBox args={[0.94, 0.05, 0.46]} radius={0.02} position={[0, 0.52, 0]} castShadow>
        <meshStandardMaterial color={WOOD} roughness={0.6} />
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
  return (
    <group position={position}>
      <RoundedBox args={[1.5, 0.3, 0.7]} radius={0.03} position={[0, 0.2, 0]} castShadow>
        <meshStandardMaterial color="#c9a882" roughness={0.8} />
      </RoundedBox>
      <RoundedBox args={[0.24, 0.45, 0.68]} radius={0.04} position={[-0.68, 0.45, 0]} castShadow>
        <meshStandardMaterial color="#c9a882" roughness={0.8} />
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
          <meshStandardMaterial color={RUG} roughness={0.95} />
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
  return (
    <mesh position={position} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
      <circleGeometry args={[1.5, 24]} />
      <meshStandardMaterial color={RUG} roughness={1} />
    </mesh>
  );
}

export { CREAM, WOOD, WOOD_DARK };

import {
  Desk,
  Chair,
  Bookshelf,
  RoundWindow,
  Plant,
  FairyLights,
  Corkboard,
  MusicCorner,
  Daybed,
  ToyChest,
  Rug,
  WallArt,
  CREAM,
  WOOD,
} from "./roomPieces";
import { RoomHotspot } from "./RoomHotspot";
import { RoomFelix } from "./RoomFelix";

interface Props {
  highQuality: boolean;
  /** Tints the round window's glass/light-shaft to match the current day/night phase. */
  windowGlow: { color: string; intensity: number };
  /** False when the user disabled Felix (Settings → "Show Felix"), or the
   * companion OS window is being used instead (see Desktop.tsx). */
  showFelix: boolean;
}

/** The cozy room's full furniture layout, assembled from the primitive pieces. */
export function RoomScene({ highQuality, windowGlow, showFelix }: Props) {
  return (
    <group>
      {/* Shell — oversized well past the camera frustum so no steep angle
          or sway ever reveals background behind the walls */}
      <mesh position={[0, 0, -3]} receiveShadow>
        <planeGeometry args={[16, 12]} />
        <meshStandardMaterial color={CREAM} roughness={0.95} />
      </mesh>
      <mesh position={[-5, 0, 0]} rotation={[0, Math.PI / 2, 0]} receiveShadow>
        <planeGeometry args={[16, 12]} />
        <meshStandardMaterial color="#ecdcc9" roughness={0.95} />
      </mesh>
      <mesh position={[0, -1.5, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow>
        <planeGeometry args={[12, 12]} />
        <meshStandardMaterial color={WOOD} roughness={0.85} />
      </mesh>

      <Rug position={[0.4, -1.49, 0.6]} />

      <RoomHotspot hotspotId="desk" labelOffset={[0, 1.3, 0]}>
        <Desk position={[1.5, -1.5, -0.6]} />
      </RoomHotspot>
      <Chair position={[1.5, -1.5, 0.4]} />
      {showFelix && <RoomFelix position={[1.5, -0.55, 0.55]} />}

      <RoomHotspot hotspotId="bookshelf" labelOffset={[0, 1.8, 0.2]}>
        <Bookshelf position={[-3.3, -1.5, -1.0]} />
      </RoomHotspot>

      <RoomHotspot hotspotId="musicCorner" labelOffset={[0, 0.8, 0.3]}>
        <MusicCorner position={[3.1, -1.5, -0.6]} />
      </RoomHotspot>

      <RoomHotspot hotspotId="corkboard" labelOffset={[0, 0.5, 0.15]}>
        <Corkboard position={[-2.4, 0.4, -2.97]} />
      </RoomHotspot>

      <RoomHotspot hotspotId="daybed" labelOffset={[0, 0.9, 0.3]}>
        <Daybed position={[-2.9, -1.5, 0.9]} />
      </RoomHotspot>

      <RoomHotspot hotspotId="toyChest" labelOffset={[0, 0.7, 0.2]}>
        <ToyChest position={[-0.6, -1.5, 1.3]} />
      </RoomHotspot>

      <RoundWindow
        position={[0.3, 0.6, -2.96]}
        glowColor={windowGlow.color}
        glowIntensity={windowGlow.intensity}
        shaftOpacity={windowGlow.intensity * 0.15}
      />

      <WallArt position={[1.5, 1.3, -2.97]} variant={0} />
      <WallArt position={[-4.2, 1.1, -0.4]} rotation={[0, Math.PI / 2, 0]} variant={1} />

      <Plant position={[-1.1, -1.5, -2.3]} />
      <Plant position={[3.4, -1.5, 1.2]} hanging />
      <Plant position={[-3.3, 0.1, -1.0]} hanging />

      {highQuality && (
        <FairyLights
          points={[
            [-4.6, 2.1, -2.8],
            [-2.2, 2.4, -2.9],
            [0.3, 1.95, -2.95],
            [2.6, 2.35, -2.85],
            [4.6, 2.05, -2.5],
          ]}
        />
      )}
    </group>
  );
}

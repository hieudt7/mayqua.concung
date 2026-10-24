import { useMemo, useRef } from 'react';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { findFurniture } from '@/features/shop/catalog';
import type { RoomDefinition, RoomStyle } from '../types';
import { ROOM_NAMES, WALL_HEIGHT, WALL_THICKNESS } from '../house';
import { floorMaterials, patternTexture, wallColors } from '../materials';
import { azimuthFromSteps, wallHidden, type WallSide } from '../camera/cameraMath';
import { justDragged, useDollhouseStore } from '../stores/dollhouseStore';
import { sideOfRotation } from '../placement/wall';
import { FurnitureObject } from './FurnitureObject';
import { RoomLabel } from './RoomLabel';

const KNEE = 0.14; // scale of a hidden wall (≈ 0.34 units tall)
const TILE = 1.6; // world units covered by one wallpaper / floor tile

function useWallMaterial(style: RoomStyle, w: number, h: number) {
  return useMemo(() => {
    const color = wallColors.find((c) => c.id === style.wallColorId)?.hex ?? '#fff3e0';
    const map = style.wallpaperId ? patternTexture(style.wallpaperId, w / TILE, h / TILE) : null;
    return new THREE.MeshStandardMaterial({ color: map ? '#ffffff' : color, map, roughness: 0.9 });
  }, [style.wallColorId, style.wallpaperId, w, h]);
}

function Wall({ side, room, style, forceLow, onClick }: { side: WallSide; room: RoomDefinition; style: RoomStyle; forceLow: boolean; onClick: (e: ThreeEvent<MouseEvent>) => void }) {
  const group = useRef<THREE.Group>(null);
  const invalidate = useThree((s) => s.invalidate);
  const steps = useDollhouseStore((s) => s.rotationSteps);
  // Camera-facing walls drop to a ledge so they can never block the view of the room.
  const hidden = forceLow || wallHidden(side, azimuthFromSteps(steps));
  const [w, d] = room.size;
  const t = WALL_THICKNESS;
  const len = side === 'N' || side === 'S' ? w : d;
  const material = useWallMaterial(style, len, WALL_HEIGHT);
  const { pos, dims } = useMemo(() => {
    switch (side) {
      case 'N': return { pos: [0, 0, -d / 2 + t / 2] as const, dims: [w, WALL_HEIGHT, t] as const };
      case 'S': return { pos: [0, 0, d / 2 - t / 2] as const, dims: [w, WALL_HEIGHT, t] as const };
      case 'E': return { pos: [w / 2 - t / 2, 0, 0] as const, dims: [t, WALL_HEIGHT, d] as const };
      default: return { pos: [-w / 2 + t / 2, 0, 0] as const, dims: [t, WALL_HEIGHT, d] as const };
    }
  }, [side, w, d, t]);

  useFrame((_, dt) => {
    const g = group.current;
    if (!g) return;
    const target = hidden ? KNEE : 1;
    const k = 1 - Math.exp(-9 * Math.min(dt, 0.05));
    g.scale.y += (target - g.scale.y) * k;
    if (Math.abs(target - g.scale.y) > 0.003) invalidate();
  });

  return (
    <group ref={group} position={[pos[0], pos[1], pos[2]]} scale={[1, hidden ? KNEE : 1, 1]} onClick={onClick}>
      <mesh position={[0, dims[1] / 2, 0]} material={material}>
        <boxGeometry args={[dims[0], dims[1], dims[2]]} />
      </mesh>
      <mesh position={[0, 0.08, 0]}>
        <boxGeometry args={[dims[0] + 0.004, 0.16, dims[2] + 0.004]} />
        <meshStandardMaterial color="#ffffff" roughness={0.9} />
      </mesh>
    </group>
  );
}

export function RoomScene({ room, level }: { room: RoomDefinition; level: number }) {
  const mode = useDollhouseStore((s) => s.camera.mode);
  const selectedRoomId = useDollhouseStore((s) => s.camera.selectedRoomId);
  const savedStyle = useDollhouseStore((s) => s.roomStyles[room.id]);
  const placements = useDollhouseStore((s) => s.placements);
  const steps = useDollhouseStore((s) => s.rotationSteps);
  const enterRoom = useDollhouseStore((s) => s.enterRoom);
  const select = useDollhouseStore((s) => s.select);

  const style: RoomStyle = savedStyle ?? { wallColorId: room.wallColorId, wallpaperId: null, floorMaterialId: room.floorMaterialId };
  const mine = useMemo(() => placements.filter((p) => p.roomId === room.id), [placements, room.id]);
  const [w, d] = room.size;
  const floorHex = floorMaterials.find((c) => c.id === style.floorMaterialId)?.hex ?? '#f0d3a8';
  const floorMap = useMemo(() => patternTexture(style.floorMaterialId, w / TILE, d / TILE), [style.floorMaterialId, w, d]);
  const azimuth = azimuthFromSteps(steps);

  const inThisRoom = mode === 'ROOM' && selectedRoomId === room.id;
  const onClick = (e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation();
    if (justDragged()) return;
    if (mode === 'HOUSE') enterRoom(room.id);
    else if (inThisRoom) select(null);
  };

  return (
    <group position={room.position}>
      {/* slab under the room (the dollhouse "tray") and the floor surface */}
      <mesh position={[0, -0.27, 0]} onClick={onClick}>
        <boxGeometry args={[w + 0.24, 0.46, d + 0.24]} />
        <meshStandardMaterial color={level % 2 ? '#fff6ee' : '#f6efff'} roughness={1} />
      </mesh>
      <mesh position={[0, -0.02, 0]} onClick={onClick}>
        <boxGeometry args={[w, 0.04, d]} />
        <meshStandardMaterial color={floorMap ? '#ffffff' : floorHex} map={floorMap} roughness={0.95} />
      </mesh>
      {(['N', 'S', 'E', 'W'] as WallSide[]).map((side) => (
        <Wall key={side} side={side} room={room} style={style} forceLow={mode === 'ROOM' && !inThisRoom} onClick={onClick} />
      ))}
      {mine.map((p) => {
        const item = findFurniture(p.furnitureId);
        const wallSide = item?.mount ? sideOfRotation(p.rotationY) : null;
        return <FurnitureObject key={p.instanceId} instance={p} room={room} hiddenByCamera={wallSide ? wallHidden(wallSide, azimuth) : false} />;
      })}
      {mode === 'HOUSE' && <RoomLabel text={`Tầng ${level} · ${ROOM_NAMES[room.type]}`} position={[0, 0.3, 0]} />}
    </group>
  );
}

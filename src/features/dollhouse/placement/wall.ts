import { WALL_THICKNESS } from '../house';
import type { RoomDefinition } from '../types';
import { snap } from './GridSnap';
import type { AABB } from './CollisionDetector';

export type WallSide = 'N' | 'S' | 'E' | 'W';
/** Wall items face into the room: N faces +z, S faces −z, W faces +x, E faces −x (models face +z at rotation 0). */
export const WALL_ROTATION: Record<WallSide, number> = { N: 0, S: Math.PI, W: Math.PI / 2, E: -Math.PI / 2 };
const EDGE_MARGIN = 0.1;
/** Floor furniture closer than this to a wall item's wall is checked against that item (frames/curtains hang there). */
export const WALL_DEPTH_BAND = 0.22;

export interface WallSnap {
  side: WallSide;
  /** Room-local centre of the item on the wall's inner face. */
  x: number;
  z: number;
  rotationY: number;
  /** Position along the wall (x for N/S, z for E/W). */
  along: number;
}

const length = (room: RoomDefinition, side: WallSide) => (side === 'N' || side === 'S' ? room.size[0] : room.size[1]);

/** Nearest wall to a point, with the item centred (and grid-snapped) along it. */
export function wallSnap(room: RoomDefinition, width: number, depth: number, x: number, z: number, snapSize: number, forceSide?: WallSide): WallSnap {
  const [w, d] = room.size;
  const dist: Record<WallSide, number> = { N: z + d / 2, S: d / 2 - z, W: x + w / 2, E: w / 2 - x };
  const side = forceSide ?? (Object.keys(dist) as WallSide[]).reduce((a, b) => (dist[a] <= dist[b] ? a : b));
  const half = length(room, side) / 2 - width / 2 - WALL_THICKNESS - EDGE_MARGIN;
  const raw = side === 'N' || side === 'S' ? x : z;
  const along = Math.max(-half, Math.min(half, snap(raw, snapSize)));
  const off = WALL_THICKNESS + depth / 2 + 0.005;
  const pos = { N: [along, -d / 2 + off], S: [along, d / 2 - off], W: [-w / 2 + off, along], E: [w / 2 - off, along] }[side];
  return { side, x: pos[0], z: pos[1], rotationY: WALL_ROTATION[side], along };
}

/** Which wall a placed wall item hangs on (from its stored rotation). */
export function sideOfRotation(rotationY: number): WallSide {
  const q = ((Math.round(rotationY / (Math.PI / 2)) % 4) + 4) % 4;
  return (['N', 'W', 'S', 'E'] as const)[q];
}

/** Region (room-local AABB) in front of a wall item that floor furniture taller than the item's bottom must stay out of. */
export function wallKeepOut(room: RoomDefinition, side: WallSide, along: number, width: number): AABB {
  const [w, d] = room.size;
  const a0 = along - width / 2;
  const a1 = along + width / 2;
  const inner = WALL_THICKNESS;
  switch (side) {
    case 'N': return { minX: a0, maxX: a1, minZ: -d / 2, maxZ: -d / 2 + inner + WALL_DEPTH_BAND };
    case 'S': return { minX: a0, maxX: a1, minZ: d / 2 - inner - WALL_DEPTH_BAND, maxZ: d / 2 };
    case 'W': return { minX: -w / 2, maxX: -w / 2 + inner + WALL_DEPTH_BAND, minZ: a0, maxZ: a1 };
    default: return { minX: w / 2 - inner - WALL_DEPTH_BAND, maxX: w / 2, minZ: a0, maxZ: a1 };
  }
}

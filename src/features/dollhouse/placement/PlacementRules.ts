import { findFurniture, type FurnitureItem } from '@/features/shop/catalog';
import type { FurnitureInstance, RoomDefinition } from '../types';
import { contains, footprintAABB, overlaps, type AABB } from './CollisionDetector';
import { WALL_THICKNESS } from '../house';
import { sideOfRotation, wallKeepOut, wallSnap, type WallSide } from './wall';

/** Free clearance kept between furniture and the wall's inner face. */
export const WALL_CLEARANCE = WALL_THICKNESS + 0.01;

export type PlacementVerdict =
  | { valid: true; y: number; supportId?: string; /** WALL items: the snapped pose. */ pose?: { x: number; z: number; rotationY: number; side: WallSide } }
  | { valid: false; reason: 'out_of_bounds' | 'collision' | 'needs_surface' | 'unknown_item' };

export const roomBounds = (room: RoomDefinition): AABB => ({
  minX: -room.size[0] / 2 + WALL_CLEARANCE,
  maxX: room.size[0] / 2 - WALL_CLEARANCE,
  minZ: -room.size[1] / 2 + WALL_CLEARANCE,
  maxZ: room.size[1] / 2 - WALL_CLEARANCE,
});

const aabbOf = (item: FurnitureItem, inst: Pick<FurnitureInstance, 'position' | 'rotationY'>) => footprintAABB(item.rule.footprint, inst.position[0], inst.position[2], inst.rotationY);

export interface ValidateInput {
  room: RoomDefinition;
  item: FurnitureItem;
  /** Candidate room-local x,z. y is derived from the surface. */
  x: number;
  z: number;
  rotationY: number;
  /** All placements (any room); the room is filtered here. */
  placements: FurnitureInstance[];
  /** Instance being moved/rotated: ignored for collisions (and its dependents when it is a support). */
  ignoreInstanceId?: string;
}

/**
 * Rules from the plan: stay inside the room (wall clearance), no overlap on the same surface unless the item
 * allows it, FLOOR items stand on the floor, TABLE items must sit wholly on a support surface.
 */
export function validatePlacement(input: ValidateInput): PlacementVerdict {
  const { room, item, x, z, rotationY, placements, ignoreInstanceId } = input;
  const inRoom = placements.filter((p) => p.roomId === room.id && (ignoreInstanceId === undefined || (p.instanceId !== ignoreInstanceId && p.supportId !== ignoreInstanceId)));

  if (item.rule.surface === 'WALL' && item.mount) {
    const [w, depth] = item.rule.footprint;
    const snapped = wallSnap(room, w, depth, x, z, item.rule.snapSize);
    for (const p of inRoom) {
      const other = findFurniture(p.furnitureId);
      if (!other) continue;
      if (other.mount) {
        const side = sideOfRotation(p.rotationY);
        if (side !== snapped.side) continue;
        const along = side === 'N' || side === 'S' ? p.position[0] : p.position[2];
        if (Math.abs(along - snapped.along) < (other.rule.footprint[0] + w) / 2 - 1e-6) return { valid: false, reason: 'collision' };
      } else if (other.rule.surface === 'FLOOR' && !p.supportId && other.height > item.mount.y - item.mount.h / 2 && overlaps(aabbOf(other, p), wallKeepOut(room, snapped.side, snapped.along, w))) {
        return { valid: false, reason: 'collision' };
      }
    }
    return { valid: true, y: item.mount.y, pose: { x: snapped.x, z: snapped.z, rotationY: snapped.rotationY, side: snapped.side } };
  }

  const box = footprintAABB(item.rule.footprint, x, z, rotationY);
  if (!contains(roomBounds(room), box)) return { valid: false, reason: 'out_of_bounds' };

  if (item.rule.surface === 'FLOOR') {
    for (const p of inRoom) {
      if (p.supportId) continue; // table-top items sit above the floor
      const other = findFurniture(p.furnitureId);
      if (!other || other.rule.surface !== 'FLOOR') continue;
      if (!item.rule.allowOverlap && !other.rule.allowOverlap && overlaps(box, aabbOf(other, p))) return { valid: false, reason: 'collision' };
    }
    // frames / curtains hanging above: furniture reaching up to them must not stand in front of them
    for (const p of inRoom) {
      const other = findFurniture(p.furnitureId);
      if (!other?.mount) continue;
      const side = sideOfRotation(p.rotationY);
      const along = side === 'N' || side === 'S' ? p.position[0] : p.position[2];
      if (item.height > other.mount.y - other.mount.h / 2 && overlaps(box, wallKeepOut(room, side, along, other.rule.footprint[0]))) return { valid: false, reason: 'collision' };
    }
    return { valid: true, y: 0 };
  }

  if (item.rule.surface === 'TABLE') {
    const support = inRoom.find((p) => {
      const s = findFurniture(p.furnitureId);
      return s?.surfaceHeight !== undefined && !p.supportId && contains(aabbOf(s, p), box);
    });
    if (!support) return { valid: false, reason: 'needs_surface' };
    for (const p of inRoom) {
      if (p.supportId !== support.instanceId) continue;
      const other = findFurniture(p.furnitureId);
      if (other && !item.rule.allowOverlap && overlaps(box, aabbOf(other, p))) return { valid: false, reason: 'collision' };
    }
    return { valid: true, y: findFurniture(support.furnitureId)!.surfaceHeight!, supportId: support.instanceId };
  }

  return { valid: false, reason: 'unknown_item' };
}

/**
 * Pulls a candidate position inside the room so an item pushed against a wall slides along it instead of freezing.
 * The result still goes through validatePlacement for collisions.
 */
export function clampToRoom(room: RoomDefinition, item: FurnitureItem, x: number, z: number, rotationY: number): [number, number] {
  const b = roomBounds(room);
  const f = footprintAABB(item.rule.footprint, 0, 0, rotationY);
  const cl = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));
  return [cl(x, b.minX - f.minX, b.maxX - f.maxX), cl(z, b.minZ - f.minZ, b.maxZ - f.maxZ)];
}

import { findFurniture, type FurnitureItem } from '@/features/shop/catalog';
import type { FurnitureInstance, RoomDefinition } from '../types';
import { DEFAULT_SNAP, snap } from './GridSnap';
import { validatePlacement, roomBounds, type PlacementVerdict } from './PlacementRules';
import { footprintAABB } from './CollisionDetector';
import type { WallSide } from './wall';

export type OpResult = { ok: true; placements: FurnitureInstance[]; instanceId?: string } | { ok: false; reason: Extract<PlacementVerdict, { valid: false }>['reason'] | 'not_found' | 'no_space' };

const ofId = (ps: FurnitureInstance[], id: string) => ps.find((p) => p.instanceId === id);
const dependentsOf = (ps: FurnitureInstance[], id: string) => ps.filter((p) => p.supportId === id);

/** Spiral search on the grid for the closest valid free spot to the room centre (or above a support for TABLE items). */
export function findFreeSpot(room: RoomDefinition, item: FurnitureItem, placements: FurnitureInstance[], snapSize: number = DEFAULT_SNAP): { x: number; z: number; rotationY: number } | null {
  const b = roomBounds(room);
  const maxR = Math.ceil(Math.max(room.size[0], room.size[1]) / snapSize);
  const candidates: { x: number; z: number }[] = [];
  if (item.rule.surface === 'WALL') {
    // scan the two walls the default camera sees first (N, W), then the rest, outwards from each wall's middle
    for (const side of ['N', 'W', 'E', 'S'] as WallSide[]) {
      const len = side === 'N' || side === 'S' ? room.size[0] : room.size[1];
      for (let a = 0; a <= len / 2; a += snapSize) for (const sgn of a === 0 ? [1] : [1, -1]) candidates.push(side === 'N' ? { x: sgn * a, z: -room.size[1] / 2 } : side === 'S' ? { x: sgn * a, z: room.size[1] / 2 } : side === 'W' ? { x: -room.size[0] / 2, z: sgn * a } : { x: room.size[0] / 2, z: sgn * a });
    }
  } else if (item.rule.surface === 'TABLE') {
    for (const p of placements) {
      const s = findFurniture(p.furnitureId);
      if (p.roomId === room.id && s?.surfaceHeight !== undefined && !p.supportId) candidates.push({ x: p.position[0], z: p.position[2] });
    }
  } else {
    for (let r = 0; r <= maxR; r++) {
      for (let dx = -r; dx <= r; dx++) {
        for (let dz = -r; dz <= r; dz++) {
          if (Math.max(Math.abs(dx), Math.abs(dz)) !== r) continue;
          candidates.push({ x: dx * snapSize, z: dz * snapSize });
        }
      }
    }
  }
  for (const c of candidates) {
    if (item.rule.surface !== 'WALL' && (c.x < b.minX || c.x > b.maxX || c.z < b.minZ || c.z > b.maxZ)) continue;
    const v = validatePlacement({ room, item, x: c.x, z: c.z, rotationY: 0, placements });
    if (v.valid) return v.pose ? { x: v.pose.x, z: v.pose.z, rotationY: v.pose.rotationY } : { x: c.x, z: c.z, rotationY: 0 };
  }
  return null;
}

export function placeNew(input: { placements: FurnitureInstance[]; room: RoomDefinition; item: FurnitureItem; instanceId: string; colorVariantId?: string }): OpResult {
  const { placements, room, item } = input;
  const spot = findFreeSpot(room, item, placements, item.rule.snapSize);
  if (!spot) return { ok: false, reason: item.rule.surface === 'TABLE' ? 'needs_surface' : 'no_space' };
  const v = validatePlacement({ room, item, x: spot.x, z: spot.z, rotationY: spot.rotationY, placements });
  if (!v.valid) return { ok: false, reason: v.reason };
  const inst: FurnitureInstance = { instanceId: input.instanceId, furnitureId: item.id, roomId: room.id, position: [v.pose?.x ?? spot.x, v.y, v.pose?.z ?? spot.z], rotationY: v.pose?.rotationY ?? spot.rotationY, colorVariantId: input.colorVariantId ?? item.colors[0].id, supportId: v.supportId };
  return { ok: true, placements: [...placements, inst], instanceId: inst.instanceId };
}

/** Move to (x,z) in the room's local space. Snaps, validates, and carries table-top items along with a support. */
export function moveInstance(placements: FurnitureInstance[], instanceId: string, x: number, z: number, room: RoomDefinition): OpResult {
  const cur = ofId(placements, instanceId);
  const item = cur && findFurniture(cur.furnitureId);
  if (!cur || !item) return { ok: false, reason: 'not_found' };
  const sx = snap(x, item.rule.snapSize);
  const sz = snap(z, item.rule.snapSize);
  const v = validatePlacement({ room, item, x: sx, z: sz, rotationY: cur.rotationY, placements, ignoreInstanceId: instanceId });
  if (!v.valid) return { ok: false, reason: v.reason };
  const px = v.pose?.x ?? sx;
  const pz = v.pose?.z ?? sz;
  const dx = px - cur.position[0];
  const dz = pz - cur.position[2];
  return {
    ok: true,
    instanceId,
    placements: placements.map((p) => {
      if (p.instanceId === instanceId) return { ...p, position: [px, v.y, pz] as [number, number, number], rotationY: v.pose?.rotationY ?? p.rotationY, supportId: v.supportId };
      if (p.supportId === instanceId) return { ...p, position: [p.position[0] + dx, p.position[1], p.position[2] + dz] as [number, number, number] };
      return p;
    }),
  };
}

/** Rotate by +90° about the item's own centre; dependents orbit the support's centre and turn with it. */
export function rotateInstance(placements: FurnitureInstance[], instanceId: string, room: RoomDefinition): OpResult {
  const cur = ofId(placements, instanceId);
  const item = cur && findFurniture(cur.furnitureId);
  if (!cur || !item) return { ok: false, reason: 'not_found' };
  if (item.rule.surface === 'WALL') return { ok: false, reason: 'unknown_item' }; // wall items turn by moving to another wall
  const next = cur.rotationY + Math.PI / 2;
  const v = validatePlacement({ room, item, x: cur.position[0], z: cur.position[2], rotationY: next, placements, ignoreInstanceId: instanceId });
  if (!v.valid) return { ok: false, reason: v.reason };
  const cx = cur.position[0];
  const cz = cur.position[2];
  return {
    ok: true,
    instanceId,
    placements: placements.map((p) => {
      if (p.instanceId === instanceId) return { ...p, rotationY: next };
      if (p.supportId === instanceId) {
        const ox = p.position[0] - cx;
        const oz = p.position[2] - cz;
        // three.js Y-rotation by +90°: (x, z) → (z, −x)
        return { ...p, position: [snap(cx + oz, 0.05), p.position[1], snap(cz - ox, 0.05)] as [number, number, number], rotationY: p.rotationY + Math.PI / 2 };
      }
      return p;
    }),
  };
}

export function recolorInstance(placements: FurnitureInstance[], instanceId: string, colorVariantId: string): OpResult {
  const cur = ofId(placements, instanceId);
  const item = cur && findFurniture(cur.furnitureId);
  if (!cur || !item) return { ok: false, reason: 'not_found' };
  if (!item.colors.some((c) => c.id === colorVariantId)) return { ok: false, reason: 'unknown_item' };
  return { ok: true, instanceId, placements: placements.map((p) => (p.instanceId === instanceId ? { ...p, colorVariantId } : p)) };
}

/** Stow: remove from the room. Ownership lives in the inventory and is unaffected. Table-top items go with their support. */
export function removeInstance(placements: FurnitureInstance[], instanceId: string): OpResult {
  if (!ofId(placements, instanceId)) return { ok: false, reason: 'not_found' };
  const gone = new Set([instanceId, ...dependentsOf(placements, instanceId).map((p) => p.instanceId)]);
  return { ok: true, placements: placements.filter((p) => !gone.has(p.instanceId)) };
}

export const footprintOf = (p: FurnitureInstance) => {
  const item = findFurniture(p.furnitureId)!;
  return footprintAABB(item.rule.footprint, p.position[0], p.position[2], p.rotationY);
};

import { quarterTurns } from './GridSnap';

export interface AABB {
  minX: number;
  maxX: number;
  minZ: number;
  maxZ: number;
}

/** Axis-aligned footprint of an item centred at (x,z), rotated by quarter-turns. */
export function footprintAABB(footprint: [number, number], x: number, z: number, rotationY: number): AABB {
  const swap = quarterTurns(rotationY) % 2 === 1;
  const hw = (swap ? footprint[1] : footprint[0]) / 2;
  const hd = (swap ? footprint[0] : footprint[1]) / 2;
  return { minX: x - hw, maxX: x + hw, minZ: z - hd, maxZ: z + hd };
}

const EPS = 1e-6;
/** True when the interiors overlap. Touching edges do not collide. */
export const overlaps = (a: AABB, b: AABB): boolean => a.minX < b.maxX - EPS && a.maxX > b.minX + EPS && a.minZ < b.maxZ - EPS && a.maxZ > b.minZ + EPS;
export const contains = (outer: AABB, inner: AABB): boolean => inner.minX >= outer.minX - EPS && inner.maxX <= outer.maxX + EPS && inner.minZ >= outer.minZ - EPS && inner.maxZ <= outer.maxZ + EPS;

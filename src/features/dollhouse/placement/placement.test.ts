import { createDefaultHouse } from '../house';
import { footprintAABB, overlaps } from './CollisionDetector';
import { quarterTurns, snap } from './GridSnap';
import { clampToRoom, validatePlacement, WALL_CLEARANCE } from './PlacementRules';
import { findFreeSpot, moveInstance, placeNew, recolorInstance, removeInstance, rotateInstance } from './layoutOps';
import { findFurniture } from '@/features/shop/catalog';
import type { FurnitureInstance } from '../types';

const room = createDefaultHouse().floors[0].rooms[0]; // 5×4
const bed = findFurniture('bed')!; // 1.5 × 1
const desk = findFurniture('desk')!; // 1 × 0.75
const lamp = findFurniture('lamp')!; // 0.25², TABLE
const chair = findFurniture('chair')!;
const inst = (id: string, furnitureId: string, x: number, z: number, extra: Partial<FurnitureInstance> = {}): FurnitureInstance => ({ instanceId: id, furnitureId, roomId: room.id, position: [x, 0, z], rotationY: 0, colorVariantId: 'c0', ...extra });

describe('GridSnap', () => {
  it('snaps to 0.25 and never returns -0', () => {
    expect(snap(0.37)).toBe(0.25);
    expect(snap(0.38)).toBe(0.5);
    expect(Object.is(snap(-0.01), -0)).toBe(false);
  });
  it('normalises quarter turns', () => {
    expect(quarterTurns(Math.PI / 2)).toBe(1);
    expect(quarterTurns(-Math.PI / 2)).toBe(3);
    expect(quarterTurns(Math.PI * 2)).toBe(0);
  });
});

describe('footprint & collision', () => {
  it('swaps width and depth at 90°', () => {
    const a = footprintAABB([1.5, 1], 0, 0, 0);
    const b = footprintAABB([1.5, 1], 0, 0, Math.PI / 2);
    expect(a.maxX - a.minX).toBeCloseTo(1.5);
    expect(b.maxX - b.minX).toBeCloseTo(1);
    expect(b.maxZ - b.minZ).toBeCloseTo(1.5);
  });
  it('touching edges do not overlap, interiors do', () => {
    expect(overlaps(footprintAABB([1, 1], 0, 0, 0), footprintAABB([1, 1], 1, 0, 0))).toBe(false);
    expect(overlaps(footprintAABB([1, 1], 0, 0, 0), footprintAABB([1, 1], 0.75, 0, 0))).toBe(true);
  });
});

describe('clampToRoom', () => {
  it('slides an item pushed past the wall back to the wall instead of rejecting it', () => {
    const [x, z] = clampToRoom(room, bed, 99, -99, 0);
    expect(validatePlacement({ room, item: bed, x, z, rotationY: 0, placements: [] }).valid).toBe(true);
    expect(x).toBeGreaterThan(room.size[0] / 2 - 1.2);
    expect(z).toBeLessThan(-room.size[1] / 2 + 1.2);
    expect(clampToRoom(room, bed, 0.5, 0.5, 0)).toEqual([0.5, 0.5]); // inside: untouched
  });
});

describe('validatePlacement', () => {
  it('accepts a bed in the middle and rejects through-wall placement', () => {
    expect(validatePlacement({ room, item: bed, x: 0, z: 0, rotationY: 0, placements: [] }).valid).toBe(true);
    const half = room.size[0] / 2;
    expect(validatePlacement({ room, item: bed, x: half - 0.5, z: 0, rotationY: 0, placements: [] })).toEqual({ valid: false, reason: 'out_of_bounds' });
    // exactly flush with the wall clearance is allowed
    expect(validatePlacement({ room, item: bed, x: half - WALL_CLEARANCE - 0.75, z: 0, rotationY: 0, placements: [] }).valid).toBe(true);
  });
  it('rotating a bed against a wall can push it out of bounds', () => {
    const nearWall = room.size[1] / 2 - WALL_CLEARANCE - 0.5;
    // 1.5 wide along x; at z close to the wall it fits, rotated (1.5 deep along z) it does not
    expect(validatePlacement({ room, item: bed, x: 0, z: nearWall, rotationY: 0, placements: [] }).valid).toBe(true);
    expect(validatePlacement({ room, item: bed, x: 0, z: nearWall, rotationY: Math.PI / 2, placements: [] }).valid).toBe(false);
  });
  it('rejects floor items overlapping each other, even rotated', () => {
    const ps = [inst('b', 'bed', 0, 0)];
    expect(validatePlacement({ room, item: desk, x: 0.5, z: 0, rotationY: 0, placements: ps })).toEqual({ valid: false, reason: 'collision' });
    expect(validatePlacement({ room, item: chair, x: 0, z: 1, rotationY: 0, placements: ps }).valid).toBe(true);
  });
  it('ignores the moved instance itself', () => {
    const ps = [inst('b', 'bed', 0, 0)];
    expect(validatePlacement({ room, item: bed, x: 0, z: 0, rotationY: 0, placements: ps, ignoreInstanceId: 'b' }).valid).toBe(true);
  });
  it('only places a lamp wholly on a desk, at the desk height', () => {
    const ps = [inst('d', 'desk', 0, 0)];
    expect(validatePlacement({ room, item: lamp, x: 1, z: 1, rotationY: 0, placements: ps })).toEqual({ valid: false, reason: 'needs_surface' });
    expect(validatePlacement({ room, item: lamp, x: 0.5, z: 0, rotationY: 0, placements: ps }).valid).toBe(false); // half off the 1m desk (maxX 0.5, lamp reaches 0.625)
    const ok = validatePlacement({ room, item: lamp, x: 0.25, z: 0, rotationY: 0, placements: ps });
    expect(ok).toMatchObject({ valid: true, y: 0.7, supportId: 'd' });
  });
});

describe('layoutOps', () => {
  it('places the first item at the centre and the next one nearby without overlap', () => {
    const a = placeNew({ placements: [], room, item: bed, instanceId: 'a' });
    expect(a.ok).toBe(true);
    if (!a.ok) return;
    const b = placeNew({ placements: a.placements, room, item: bed, instanceId: 'b' });
    expect(b.ok).toBe(true);
    if (!b.ok) return;
    const [p, q] = b.placements;
    expect(overlaps(footprintAABB(bed.rule.footprint, p.position[0], p.position[2], 0), footprintAABB(bed.rule.footprint, q.position[0], q.position[2], 0))).toBe(false);
  });
  it('refuses a lamp when there is no desk', () => {
    expect(placeNew({ placements: [], room, item: lamp, instanceId: 'l' })).toEqual({ ok: false, reason: 'needs_surface' });
  });
  it('reports no_space instead of overlapping when the room is full', () => {
    let ps: FurnitureInstance[] = [];
    let n = 0;
    for (;;) {
      const r = placeNew({ placements: ps, room, item: bed, instanceId: `b${n}` });
      if (!r.ok) {
        expect(r.reason).toBe('no_space');
        break;
      }
      ps = r.placements;
      if (++n > 50) throw new Error('should have run out of space');
    }
    expect(n).toBeGreaterThan(2);
    expect(findFreeSpot(room, bed, ps)).toBeNull();
  });
  it('move snaps, validates and carries the lamp with the desk', () => {
    const ps = [inst('d', 'desk', 0, 0), inst('l', 'lamp', 0.25, 0, { position: [0.25, 0.7, 0], supportId: 'd' })];
    const r = moveInstance(ps, 'd', 0.6, 0.9, room);
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    const d = r.placements.find((p) => p.instanceId === 'd')!;
    const l = r.placements.find((p) => p.instanceId === 'l')!;
    expect(d.position).toEqual([0.5, 0, 1]);
    expect(l.position[0] - d.position[0]).toBeCloseTo(0.25);
    expect(l.position[2] - d.position[2]).toBeCloseTo(0);
    expect(l.position[1]).toBe(0.7);
  });
  it('an invalid move changes nothing (revert)', () => {
    const ps = [inst('b', 'bed', 0, 0), inst('d', 'desk', 1.2, 1.4)];
    const r = moveInstance(ps, 'd', 0, 0.25, room);
    expect(r).toEqual({ ok: false, reason: 'collision' });
    expect(moveInstance(ps, 'b', 9, 9, room)).toEqual({ ok: false, reason: 'out_of_bounds' });
  });
  it('moves a lamp between desks, updating its support', () => {
    const ps = [inst('d1', 'desk', -1, -1), inst('d2', 'desk', 1, 1), inst('l', 'lamp', -1, -1, { position: [-1, 0.7, -1], supportId: 'd1' })];
    const r = moveInstance(ps, 'l', 1, 1, room);
    expect(r.ok).toBe(true);
    if (r.ok) expect(r.placements.find((p) => p.instanceId === 'l')!.supportId).toBe('d2');
  });
  it('rotates by 90°, refuses when it would leave the room, and orbits dependents', () => {
    const okPs = [inst('b', 'bed', 0, 0)];
    const r = rotateInstance(okPs, 'b', room);
    expect(r.ok && r.placements[0].rotationY).toBeCloseTo(Math.PI / 2);
    const wallPs = [inst('b', 'bed', 0, room.size[1] / 2 - WALL_CLEARANCE - 0.5)];
    expect(rotateInstance(wallPs, 'b', room)).toEqual({ ok: false, reason: 'out_of_bounds' });
    const withLamp = [inst('d', 'desk', 0, 0), inst('l', 'lamp', 0.25, 0, { position: [0.25, 0.7, 0], supportId: 'd' })];
    const rr = rotateInstance(withLamp, 'd', room);
    expect(rr.ok).toBe(true);
    if (rr.ok) {
      const l = rr.placements.find((p) => p.instanceId === 'l')!;
      expect(l.position[0]).toBeCloseTo(0);
      expect(l.position[2]).toBeCloseTo(-0.25);
      expect(l.rotationY).toBeCloseTo(Math.PI / 2);
    }
  });
  it('recolors only to a known variant', () => {
    const ps = [inst('b', 'bed', 0, 0)];
    const r = recolorInstance(ps, 'b', 'c2');
    expect(r.ok && r.placements[0].colorVariantId).toBe('c2');
    expect(recolorInstance(ps, 'b', 'nope')).toEqual({ ok: false, reason: 'unknown_item' });
  });
  it('stowing a desk also stows its lamp', () => {
    const ps = [inst('d', 'desk', 0, 0), inst('l', 'lamp', 0.25, 0, { position: [0.25, 0.7, 0], supportId: 'd' }), inst('b', 'bed', 1.2, 1.2)];
    const r = removeInstance(ps, 'd');
    expect(r.ok && r.placements.map((p) => p.instanceId)).toEqual(['b']);
    expect(removeInstance(ps, 'zzz')).toEqual({ ok: false, reason: 'not_found' });
  });
});

import { sideOfRotation, wallSnap, WALL_ROTATION } from './wall';
const frame = findFurniture('frame')!;
const curtain = findFurniture('curtain')!;
const wardrobe = findFurniture('wardrobe')!;
const [RW, RD] = room.size;

describe('wall items', () => {
  it('snap to the nearest wall, face into the room and slide along it on the grid', () => {
    const n = wallSnap(room, 0.8, 0.06, 0.37, -RD / 2 + 0.2, 0.25);
    expect(n.side).toBe('N');
    expect(n.rotationY).toBe(WALL_ROTATION.N);
    expect(n.along).toBeCloseTo(0.25);
    expect(wallSnap(room, 0.8, 0.06, -RW / 2 + 0.1, 0.9, 0.25).side).toBe('W');
    expect(wallSnap(room, 0.8, 0.06, RW / 2 - 0.1, 0.9, 0.25).side).toBe('E');
    expect(wallSnap(room, 0.8, 0.06, 0.2, RD / 2 - 0.1, 0.25).side).toBe('S');
    for (const side of ['N', 'S', 'E', 'W'] as const) expect(sideOfRotation(WALL_ROTATION[side])).toBe(side);
  });
  it('never leaves the wall: along is clamped inside the corners', () => {
    const s = wallSnap(room, 0.8, 0.06, 99, -RD / 2, 0.25);
    expect(s.along).toBeLessThan(RW / 2 - 0.4);
  });
  it('are valid anywhere along a free wall, at their mount height, and report the snapped pose', () => {
    const v = validatePlacement({ room, item: frame, x: 0, z: -RD / 2 + 0.1, rotationY: 0, placements: [] });
    expect(v).toMatchObject({ valid: true, y: 1.35 });
    if (v.valid) expect(v.pose?.side).toBe('N');
  });
  it('two wall items cannot overlap on the same wall but can share different walls', () => {
    const ps = [inst('f1', 'frame', 0, 0, { position: [0, 1.35, -RD / 2 + 0.15], rotationY: 0 })];
    expect(validatePlacement({ room, item: frame, x: 0.5, z: -RD / 2, rotationY: 0, placements: ps })).toEqual({ valid: false, reason: 'collision' });
    expect(validatePlacement({ room, item: frame, x: 1.5, z: -RD / 2, rotationY: 0, placements: ps }).valid).toBe(true);
    expect(validatePlacement({ room, item: frame, x: -RW / 2, z: 0, rotationY: 0, placements: ps }).valid).toBe(true);
  });
  it('tall floor furniture cannot stand in front of a frame or curtain, low furniture can', () => {
    const ps = [inst('f1', 'frame', 0, 0, { position: [0, 1.35, -RD / 2 + 0.15], rotationY: 0 })];
    // wardrobe (1.5 high) flush against that wall, under the frame
    expect(validatePlacement({ room, item: wardrobe, x: 0, z: -RD / 2 + 0.4, rotationY: 0, placements: ps })).toEqual({ valid: false, reason: 'collision' });
    // a bed (0.55 high) may go there
    expect(validatePlacement({ room, item: bed, x: 0, z: -RD / 2 + 0.75, rotationY: 0, placements: ps }).valid).toBe(true);
    // the wardrobe further out is fine
    expect(validatePlacement({ room, item: wardrobe, x: 0, z: 0, rotationY: 0, placements: ps }).valid).toBe(true);
  });
  it('a frame cannot be hung behind an existing tall wardrobe', () => {
    const ps = [inst('w', 'wardrobe', 0, -RD / 2 + 0.4)];
    expect(validatePlacement({ room, item: frame, x: 0, z: -RD / 2, rotationY: 0, placements: ps })).toEqual({ valid: false, reason: 'collision' });
    expect(validatePlacement({ room, item: frame, x: 2, z: -RD / 2, rotationY: 0, placements: ps }).valid).toBe(true);
  });
  it('placeNew finds a free spot on the walls and orbits, rotate is refused for wall items', () => {
    const a = placeNew({ placements: [], room, item: frame, instanceId: 'a' });
    expect(a.ok).toBe(true);
    if (!a.ok) return;
    const f = a.placements[0];
    expect(f.position[1]).toBe(1.35);
    expect(sideOfRotation(f.rotationY)).toBe('N');
    const b = placeNew({ placements: a.placements, room, item: curtain, instanceId: 'b' });
    expect(b.ok).toBe(true);
    expect(rotateInstance(a.placements, 'a', room)).toEqual({ ok: false, reason: 'unknown_item' });
  });
  it('moving a wall item to another wall updates its rotation and position', () => {
    const a = placeNew({ placements: [], room, item: frame, instanceId: 'a' });
    if (!a.ok) throw new Error();
    const r = moveInstance(a.placements, 'a', -RW / 2 + 0.05, 0.5, room);
    expect(r.ok).toBe(true);
    if (r.ok) {
      const f = r.placements[0];
      expect(sideOfRotation(f.rotationY)).toBe('W');
      expect(f.position[0]).toBeLessThan(-RW / 2 + 0.3);
    }
  });
});

describe('rugs', () => {
  it('lie under other furniture without colliding', () => {
    const rug = findFurniture('rug-flower')!;
    const ps = [inst('r', 'rug-flower', 0, 0), inst('c', 'chair', 3, 3)];
    expect(validatePlacement({ room, item: bed, x: 0, z: 0, rotationY: 0, placements: ps.slice(0, 1) }).valid).toBe(true);
    expect(validatePlacement({ room, item: rug, x: 0, z: 0, rotationY: 0, placements: [inst('b', 'bed', 0, 0)] }).valid).toBe(true);
  });
});

import { describe, expect, it } from 'vitest';
import { ARRIVE, ASPECT, MAP_COUNT, extendTrail, getMap, houseAt, moveOnPath, reachable, routeBetween, thin, walkable, type MapDef, type Pt } from './walk';

const maps = Array.from({ length: MAP_COUNT }, (_, i) => getMap(i + 1));
const cellOf = (m: MapDef, p: Pt) => Math.floor(p.y * m.h) * m.w + Math.floor(p.x * m.w);
/** Drags a point along the polyline in small steps, like a finger. */
function dragAlong(m: MapDef, start: Pt, route: Pt[]) {
  let p = start;
  for (const to of route) p = moveOnPath(m, p, to);
  return p;
}

describe('the maps', () => {
  it('has 50 maps (ten each in the garden, the town square, the forest, the ocean and the rainbow kingdom) with a grid that matches the picture', () => {
    expect(MAP_COUNT).toBe(50);
    for (const m of maps) {
      expect(m.cells.length).toBe(m.w * m.h);
      expect(m.w).toBe(418);
      expect(Math.abs(m.h / m.w - ASPECT)).toBeLessThan(0.005);
      expect(m.cells.reduce((n, c) => n + c, 0)).toBeGreaterThan(5000);
      expect(m.houses.length).toBeGreaterThanOrEqual(3);
    }
  });
  it.each(Array.from({ length: MAP_COUNT }, (_, i) => i + 1))('map %i: the start and every door are on the path, and the doors can be reached from the start', (n) => {
    const m = getMap(n);
    expect(walkable(m, { x: m.start.x * m.w, y: m.start.y * m.h })).toBe(true);
    const seen = reachable(m, m.start);
    expect(m.houses.length).toBeGreaterThanOrEqual(3);
    for (const h of m.houses) {
      expect(walkable(m, { x: h.door.x * m.w, y: h.door.y * m.h })).toBe(true);
      expect(seen.has(cellOf(m, h.door))).toBe(true);
    }
  });
  it('keeps each plaque over its house, away from the others', () => {
    for (const m of maps) {
      for (const h of m.houses) {
        expect(h.label.x).toBeGreaterThan(0);
        expect(h.label.y).toBeGreaterThan(0);
        expect(h.label.y).toBeLessThan(h.door.y + 0.2);
      }
      expect(m.plaque).toBeGreaterThan(0.03);
    }
  });
});

describe('moving along the path', () => {
  it.each(Array.from({ length: MAP_COUNT }, (_, i) => i + 1))('map %i: a letter dragged along the route reaches every house', (n) => {
    const m = getMap(n);
    m.houses.forEach((h, i) => {
      const route = routeBetween(m, m.start, h.door)!;
      expect(route).not.toBeNull();
      const end = dragAlong(m, m.start, thin(route, 3));
      expect(houseAt(m, end)).toBe(i);
    });
  });
  it('cannot be pulled through the scenery: the letter stays on the path wherever the finger goes', () => {
    for (const m of maps) {
      for (const target of [{ x: 0.02, y: 0.02 }, { x: 0.98, y: 0.02 }, { x: 0.5, y: 0.5 }, { x: 0.02, y: 0.98 }, { x: 0.98, y: 0.5 }]) {
        let p = m.start;
        for (let i = 0; i < 6; i++) p = moveOnPath(m, p, target);
        expect(walkable(m, { x: p.x * m.w, y: p.y * m.h })).toBe(true);
      }
    }
  });
  it('does not jump a wall by pulling straight at a house behind it', () => {
    for (const m of maps) {
      // the house farthest along the path: a straight pull from the start must not get there
      const far = m.houses.map((h) => ({ h, len: routeBetween(m, m.start, h.door)!.length })).sort((a, b) => b.len - a.len)[0];
      const straight = Math.hypot((far.h.door.x - m.start.x) * m.w, (far.h.door.y - m.start.y) * m.h);
      if (far.len > straight * 1.4) {
        let p = m.start;
        for (let i = 0; i < 12; i++) p = moveOnPath(m, p, far.h.door);
        expect(houseAt(m, p)).toBe(-1);
      }
    }
  });
  it('arrives only at a door', () => {
    const m = getMap(1);
    expect(houseAt(m, m.start)).toBe(-1);
    expect(houseAt(m, m.houses[2].door)).toBe(2);
    expect(ARRIVE).toBeGreaterThan(2);
  });
});

describe('routes and trails', () => {
  it('finds a way along the path and none through the scenery', () => {
    const m = getMap(2);
    const route = routeBetween(m, m.start, m.houses[0].door)!;
    expect(route[0].x).toBeCloseTo(m.start.x, 2);
    expect(route.every((p) => walkable(m, { x: p.x * m.w, y: p.y * m.h }))).toBe(true);
    expect(routeBetween(m, m.start, { x: 0.01, y: 0.01 })).toBeNull();
    expect(thin(route, 5).length).toBeLessThan(route.length / 4);
  });
  it('draws the way the letter has gone, and rolls back when it returns', () => {
    const m = getMap(1);
    let t = [m.start];
    const step = (k: number): Pt => ({ x: m.start.x + k * 0.01, y: m.start.y });
    for (const k of [1, 2, 3, 4]) t = extendTrail(m, t, step(k));
    expect(t.length).toBe(5);
    t = extendTrail(m, t, step(2));
    expect(t[t.length - 1]).toEqual(step(2));
    expect(t.length).toBe(3);
  });
});

/** Small seeded random numbers, so the wobbly finger is the same on every run. */
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
/** A finger that goes along the route, as far as `wobble` cells to either side, then pushes on toward the house. */
function wobblyDrag(m: MapDef, house: number, wobble: number, seed: number): boolean {
  const random = rng(seed);
  const route = routeBetween(m, m.start, m.houses[house].door)!;
  let p: Pt = m.start;
  for (const q of [...route.filter((_, k) => k % 4 === 0), m.houses[house].door, m.houses[house].label]) {
    const target = { x: q.x + ((random() - 0.5) * 2 * wobble) / m.w, y: q.y + ((random() - 0.5) * 2 * wobble) / m.h };
    for (let s = 1; s <= 4; s++) {
      p = moveOnPath(m, p, { x: p.x + ((target.x - p.x) * s) / 4, y: p.y + ((target.y - p.y) * s) / 4 });
      if (houseAt(m, p) === house) return true;
    }
  }
  return false;
}

describe('a child dragging', () => {
  it.each(Array.from({ length: MAP_COUNT }, (_, i) => i + 1))('map %i: a finger that wobbles off the path (8 cells is about a fingertip, 16 a whole thumb) still gets the letter to the house nearly every time', (n) => {
    const m = getMap(n);
    const rate = (wobble: number) => {
      let tried = 0, arrived = 0;
      m.houses.forEach((_, i) => { for (let t = 0; t < 20; t++, tried++) if (wobblyDrag(m, i, wobble, n * 1000 + i * 100 + wobble + t)) arrived++; });
      return arrived / tried;
    };
    expect(rate(8)).toBeGreaterThan(0.9);
    expect(rate(16)).toBeGreaterThan(0.7); // the densest town-square mazes have narrow corridors: a whole thumb off the path loses more
  });
  it.each(Array.from({ length: MAP_COUNT }, (_, i) => i + 1))('map %i: sweeping the finger straight across the garden to a house does not skip the maze', (n) => {
    const m = getMap(n);
    m.houses.forEach((h, i) => {
      const far = routeBetween(m, m.start, h.door)!.length;
      const straight = Math.hypot((h.door.x - m.start.x) * m.w, (h.door.y - m.start.y) * m.h);
      if (far < straight * 1.5) return; // a house the path reaches almost directly may be reached by a nearly straight drag
      let p: Pt = m.start;
      for (let s = 1; s <= 120; s++) {
        p = moveOnPath(m, p, { x: m.start.x + ((h.door.x - m.start.x) * s) / 120, y: m.start.y + ((h.door.y - m.start.y) * s) / 120 });
        expect(houseAt(m, p)).not.toBe(i);
      }
    });
  });
  it('leaves the letter where it is when the finger is far from every path', () => {
    const m = getMap(1);
    const p = moveOnPath(m, m.start, { x: 0.02, y: 0.02 });
    expect(p).toEqual(m.start);
  });
});

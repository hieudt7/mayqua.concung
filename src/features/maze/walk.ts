import data from './mapData.json';

/**
 * The paths of the 5 maze pictures as a grid of walkable cells (made by scripts/maze/maps.py from the pictures themselves).
 * Positions are written as fractions of the picture (x and y both from 0 to 1 of its width and height); the grid is
 * w × h cells, a cell being 4×4 pixels of the 1672×941 picture. Everything here is pure, so it can be tested.
 */
export interface Pt { x: number; y: number }
export interface MapHouse {
  /** Where the painted letter is (we cover it with our own plaque). */
  label: Pt;
  /** The end of the path at the door. */
  door: Pt;
}
export interface MapDef {
  n: number;
  w: number;
  h: number;
  cells: Uint8Array;
  start: Pt;
  /** Diameter of the plaque, as a fraction of the picture's width. */
  plaque: number;
  /** The blank START sign of the picture (centre and width, as fractions); the old pictures have START painted on already. */
  sign: { x: number; y: number; w: number } | null;
  houses: MapHouse[];
}
/** Width and height of the picture. */
export const PICTURE = { w: 1672, h: 941 };
export const ASPECT = PICTURE.h / PICTURE.w;

export interface RawMap { w: number; h: number; bits: string; start: number[]; plaque: number; sign?: number[]; houses: { label: number[]; door: number[] }[] }
const pt = (a: number[]): Pt => ({ x: a[0], y: a[1] });

function decode(raw: RawMap): Uint8Array {
  const bytes = Uint8Array.from(atob(raw.bits), (c) => c.charCodeAt(0));
  const cells = new Uint8Array(raw.w * raw.h);
  for (let i = 0; i < cells.length; i++) cells[i] = (bytes[i >> 3] >> (i & 7)) & 1;
  return cells;
}

/** A map from its raw form (the grid is a bit string): used for the letter maze's pictures here and by the other mazes. */
export function mapFromRaw(n: number, raw: RawMap): MapDef {
  return { n, w: raw.w, h: raw.h, cells: decode(raw), start: pt(raw.start), plaque: raw.plaque, sign: raw.sign ? { x: raw.sign[0], y: raw.sign[1], w: raw.sign[2] } : null, houses: raw.houses.map((h) => ({ label: pt(h.label), door: pt(h.door) })) };
}

const cache = new Map<number, MapDef>();
export function getMap(n: number): MapDef {
  let m = cache.get(n);
  if (!m) {
    const raw = (data as unknown as Record<string, RawMap>)[String(n)];
    if (!raw) throw new Error(`Unknown maze map ${n}`);
    m = mapFromRaw(n, raw);
    cache.set(n, m);
  }
  return m;
}
export const MAP_COUNT = Object.keys(data).length;

const toCell = (m: MapDef, p: Pt) => ({ x: p.x * m.w, y: p.y * m.h });
const fromCell = (m: MapDef, c: Pt): Pt => ({ x: c.x / m.w, y: c.y / m.h });
export const walkable = (m: MapDef, c: Pt) => {
  const x = Math.floor(c.x), y = Math.floor(c.y);
  return x >= 0 && y >= 0 && x < m.w && y < m.h && m.cells[y * m.w + x] === 1;
};
const dist = (a: Pt, b: Pt) => Math.hypot(a.x - b.x, a.y - b.y);

/** How far from the finger (in cells) the path may be for the letter to follow it. */
const REACH = 22;
/** The letter only follows the finger along a route at most this long. */
const MAX_ROUTE = 70;
/** ...and a route longer than SHORT_ROUTE must not wind much more than the straight way to the finger (that would be crossing a wall to the next corridor). */
const SHORT_ROUTE = 22;
const WINDING = 1.5;
/** Cells the letter moves per pointer event (fast fingers send many events). */
const STEP_CELLS = 5;
const NEIGHBOURS = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]];

/** The walkable cell nearest to a point, within REACH cells (null when there is none). */
function nearestCell(m: MapDef, c: Pt): { x: number; y: number } | null {
  const cx = Math.floor(c.x), cy = Math.floor(c.y);
  let best: { x: number; y: number } | null = null;
  let bestD = REACH * REACH + 1;
  for (let y = Math.max(0, cy - REACH); y <= Math.min(m.h - 1, cy + REACH); y++) {
    for (let x = Math.max(0, cx - REACH); x <= Math.min(m.w - 1, cx + REACH); x++) {
      if (!m.cells[y * m.w + x]) continue;
      const d = (x + 0.5 - c.x) ** 2 + (y + 0.5 - c.y) ** 2;
      if (d < bestD) { bestD = d; best = { x, y }; }
    }
  }
  return best;
}

/**
 * Moves the letter toward the finger along the path, never off it. The finger need not stay on the path: the letter goes
 * to the path cell nearest to it, along the shortest route, a few cells per event. It does not follow when that cell is
 * far away by the path or the route winds round (the finger is on the other side of a wall), so the maze cannot be skipped
 * by waving the finger.
 */
export function moveOnPath(m: MapDef, pos: Pt, target: Pt): Pt {
  const from = toCell(m, pos);
  const fx = Math.min(m.w - 1, Math.max(0, Math.floor(from.x))), fy = Math.min(m.h - 1, Math.max(0, Math.floor(from.y)));
  const goal = nearestCell(m, toCell(m, target));
  if (!goal || !m.cells[fy * m.w + fx]) return pos;
  const start = fy * m.w + fx, end = goal.y * m.w + goal.x;
  if (start === end) return pos;
  // breadth-first search from the letter, as far as MAX_ROUTE steps
  const prev = new Map<number, number>([[start, -1]]);
  let frontier = [start];
  for (let depth = 0; depth < MAX_ROUTE && frontier.length && !prev.has(end); depth++) {
    const next: number[] = [];
    for (const cur of frontier) {
      const x = cur % m.w, y = (cur / m.w) | 0;
      for (const [dx, dy] of NEIGHBOURS) {
        const nx = x + dx, ny = y + dy;
        if (nx < 0 || ny < 0 || nx >= m.w || ny >= m.h) continue;
        // a diagonal step may not squeeze between two blocked cells
        if (dx && dy && (!m.cells[y * m.w + nx] || !m.cells[ny * m.w + x])) continue;
        const ni = ny * m.w + nx;
        if (m.cells[ni] && !prev.has(ni)) { prev.set(ni, cur); next.push(ni); }
      }
    }
    frontier = next;
  }
  if (!prev.has(end)) return pos;
  const route: number[] = [];
  for (let c = end; c !== -1; c = prev.get(c)!) route.unshift(c);
  const straight = Math.hypot(goal.x - fx, goal.y - fy);
  if (route.length > SHORT_ROUTE && route.length > straight * WINDING) return pos;
  const to = route[Math.min(STEP_CELLS, route.length - 1)];
  return fromCell(m, { x: (to % m.w) + 0.5, y: ((to / m.w) | 0) + 0.5 });
}

/** The cells of the shortest way along the path from one point to another (null when there is none). */
export function routeBetween(m: MapDef, from: Pt, to: Pt): Pt[] | null {
  const a = toCell(m, from), b = toCell(m, to);
  const ai = Math.floor(a.y) * m.w + Math.floor(a.x), bi = Math.floor(b.y) * m.w + Math.floor(b.x);
  if (!m.cells[ai] || !m.cells[bi]) return null;
  const prev = new Int32Array(m.w * m.h).fill(-2);
  prev[ai] = -1;
  const queue = [ai];
  for (let q = 0; q < queue.length && prev[bi] === -2; q++) {
    const cur = queue[q];
    const x = cur % m.w, y = (cur / m.w) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= m.w || ny >= m.h) continue;
      const ni = ny * m.w + nx;
      if (m.cells[ni] && prev[ni] === -2) { prev[ni] = cur; queue.push(ni); }
    }
  }
  if (prev[bi] === -2) return null;
  const cells: Pt[] = [];
  for (let c = bi; c !== -1; c = prev[c]) cells.unshift({ x: (c % m.w) + 0.5, y: ((c / m.w) | 0) + 0.5 });
  return cells.map((c) => fromCell(m, c));
}

/** The route thinned out to about one point in every `every` cells, for drawing. */
export const thin = (route: Pt[], every = 5) => route.filter((_, i) => i % every === 0 || i === route.length - 1);

/** How close to a door the letter must be to be home (in cells; a cell is about 4 px of the picture, so about 50 px). */
export const ARRIVE = 12;
export function houseAt(m: MapDef, p: Pt): number {
  const c = toCell(m, p);
  return m.houses.findIndex((h) => dist(c, toCell(m, h.door)) < ARRIVE);
}

/** The line drawn behind the letter: it grows as the letter moves, and rolls back when the letter goes back. */
export function extendTrail(m: MapDef, trail: Pt[], p: Pt): Pt[] {
  const c = toCell(m, p);
  const back = trail.findIndex((t, i) => i < trail.length - 1 && dist(toCell(m, t), c) < 1);
  if (back >= 0) return [...trail.slice(0, back), p];
  return dist(toCell(m, trail[trail.length - 1]), c) > 1.4 ? [...trail, p] : trail;
}

/** Cells reachable from a point (for tests and checks). */
export function reachable(m: MapDef, from: Pt): Set<number> {
  const a = toCell(m, from);
  const seen = new Set<number>();
  const queue = [Math.floor(a.y) * m.w + Math.floor(a.x)];
  seen.add(queue[0]);
  for (let q = 0; q < queue.length; q++) {
    const cur = queue[q];
    const x = cur % m.w, y = (cur / m.w) | 0;
    for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= m.w || ny >= m.h) continue;
      const ni = ny * m.w + nx;
      if (m.cells[ni] && !seen.has(ni)) { seen.add(ni); queue.push(ni); }
    }
  }
  return seen;
}

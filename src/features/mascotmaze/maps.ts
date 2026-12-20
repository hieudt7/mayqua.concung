import data from './mapData.json';
import { mapFromRaw, type MapDef, type Pt, type RawMap } from '@/features/maze/walk';

/**
 * Mê cung bánh bao: one island picture per level (made by scripts/maze/mascot-maps.py). The bánh bao mascot starts on the sand
 * patch at the top left and the child drags it along the path to its house at the bottom right. Easy pictures first, then
 * medium (wide corridors), then hard (dense); inside a tier the way home gets longer. The paths are in the pictures, so the
 * walking rules are the letter maze's (walk.ts); this file holds the levels, their bonus stars and the rating.
 */
interface RawLevel extends Omit<RawMap, 'plaque' | 'houses' | 'start'> {
  tier: 1 | 2 | 3;
  length: number;
  start: number[];
  door: number[];
  stars: number[][];
}
const RAW = data as unknown as Record<string, RawLevel>;

export interface Tier { id: 1 | 2 | 3; name: string; blurb: string }
export const TIERS: Tier[] = [
  { id: 1, name: 'Dễ', blurb: 'Đường rộng, ít ngã rẽ' },
  { id: 2, name: 'Vừa', blurb: 'Nhiều ngã rẽ hơn' },
  { id: 3, name: 'Khó', blurb: 'Mê cung dày đặc' },
];
export interface LevelDef { n: number; tier: 1 | 2 | 3 }
export const LEVELS: LevelDef[] = Object.keys(RAW).map(Number).sort((a, b) => a - b).map((n) => ({ n, tier: RAW[String(n)].tier }));
export const levelDef = (n: number) => LEVELS.find((l) => l.n === n)!;
export const tierOf = (n: number) => TIERS.find((t) => t.id === levelDef(n).tier)!;
export const levelsOfTier = (id: number) => LEVELS.filter((l) => l.tier === id);
export const mapImg = (n: number) => `/assets/mascot-maze/maps/map-${n}.webp`;
export const mapThumb = (n: number) => `/assets/mascot-maze/maps/thumb-${n}.webp`;

export interface LevelMap { map: MapDef; door: Pt; /** Bonus stars hidden in dead ends. */ stars: Pt[] }
const cache = new Map<number, LevelMap>();
export function getLevelMap(n: number): LevelMap {
  let m = cache.get(n);
  if (!m) {
    const raw = RAW[String(n)];
    if (!raw) throw new Error(`Unknown mascot maze level ${n}`);
    const door = { x: raw.door[0], y: raw.door[1] };
    m = { map: mapFromRaw(n, { ...raw, plaque: 0, start: raw.start, houses: [{ label: raw.door, door: raw.door }] }), door, stars: raw.stars.map(([x, y]) => ({ x, y })) };
    cache.set(n, m);
  }
  return m;
}

/** How close (in cells) the mascot must come to a star to pick it up. */
export const PICKUP = 11;
/** Stars of the rating: all the bonus stars found → 3, some → 2, none → 1 (reaching home always earns one). */
export function ratingOf(found: number, total: number): 1 | 2 | 3 {
  if (total === 0 || found >= total) return 3;
  return found > 0 ? 2 : 1;
}

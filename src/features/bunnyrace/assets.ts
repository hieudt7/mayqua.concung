import meta from './stripMeta.json';

const BASE = '/assets/bunny-race';
export type Pose = keyof typeof meta;
/** One horizontal strip of 8 frames per pose (made by scripts/bunny-race/slice.py). */
export const poseStrip = (p: Pose) => `${BASE}/bunny/${p}.webp`;
export const bg = (name: 'stadium-view' | 'stadium-side' | 'finish') => `${BASE}/bg/${name}.webp`;
export const sprite = (name: string) => `${BASE}/sprites/${name}.webp`;

/**
 * Every pose is cut with the same scale, so a pose's frame is bigger or smaller than the running one by this factor.
 * Sizing the element from it keeps the bunny the same size when the pose changes.
 */
export const poseFactor = (p: Pose) => meta[p].h / meta.run.h;
export const poseRatio = (p: Pose) => meta[p].w / meta[p].h;

/** The things the bunny jumps over, with their height as a percentage of the stage height. Each comes with a "?" sign. */
export const OBSTACLES: { sprite: string; height: number }[] = [
  { sprite: 'hurdle-m', height: 20 },
  { sprite: 'cones', height: 19 },
  { sprite: 'hurdle-s', height: 15 },
  { sprite: 'tunnel', height: 17 },
  { sprite: 'hurdle-m', height: 20 },
  { sprite: 'puddle', height: 12 },
  { sprite: 'cushions', height: 18 },
  { sprite: 'spring', height: 16 },
];

/**
 * Scenery that slides by with the track. `x` is where it stands in one repeat of the pattern (in stage heights: cqh) and
 * `h` is its height. The far row stands on the edge of the track next to the fence, the near row at the bottom of the
 * picture and moves faster (parallax).
 */
export interface Prop { sprite: string; x: number; h: number }
export const PATTERN_LENGTH = 355; // cqh: two backgrounds side by side (one picture is 1672/941 stage heights wide)
export const FAR_PROPS: Prop[] = [
  { sprite: 'flag-blue', x: 14, h: 15 }, { sprite: 'planter', x: 44, h: 9 }, { sprite: 'balloons', x: 66, h: 22 }, { sprite: 'flag-red', x: 98, h: 15 },
  { sprite: 'bollard-rb', x: 124, h: 10 }, { sprite: 'scoreboard', x: 152, h: 19 }, { sprite: 'flag-blue', x: 196, h: 15 }, { sprite: 'banner', x: 214, h: 24 },
  { sprite: 'cones', x: 244, h: 9 }, { sprite: 'flag-red', x: 270, h: 15 }, { sprite: 'bollard-yp', x: 296, h: 10 }, { sprite: 'lights', x: 324, h: 19 },
];
/** Small things only, at the very bottom of the picture, below the lane where the obstacles and the bunny are. */
export const NEAR_PROPS: Prop[] = [
  { sprite: 'planter', x: 30, h: 11 }, { sprite: 'bollard-g', x: 120, h: 9 }, { sprite: 'planter', x: 200, h: 11 }, { sprite: 'bollard-rb', x: 270, h: 9 }, { sprite: 'bollard-yp', x: 320, h: 9 },
];

export const DEFAULT_SNAP = 0.25;

/** Round to the nearest grid line. Adds 0 to avoid returning -0. */
export const snap = (v: number, size: number = DEFAULT_SNAP): number => Math.round(v / size) * size + 0;
export const snapXZ = (x: number, z: number, size: number = DEFAULT_SNAP): [number, number] => [snap(x, size), snap(z, size)];

/** Normalise a radians value to a quarter-turn index 0..3. */
export const quarterTurns = (rotationY: number): 0 | 1 | 2 | 3 => ((((Math.round(rotationY / (Math.PI / 2)) % 4) + 4) % 4) as 0 | 1 | 2 | 3);

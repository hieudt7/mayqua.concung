export interface Point {
  x: number;
  y: number;
}
export interface TraceScore {
  /** Fraction of the letter's area the child painted over (0–1). */
  coverage: number;
  /** Painted area outside the letter, as a multiple of the letter's own area (0 = clean, 1 = as much outside as inside). */
  spill: number;
}

/**
 * Pure scoring on a coarse grid. `mask` is 1 where the letter is, 0 elsewhere (gw × gh).
 * Strokes are polylines in grid coordinates; `radius` is the brush radius in cells.
 */
export function scoreTrace(mask: Uint8Array, gw: number, gh: number, strokes: Point[][], radius: number): TraceScore {
  const painted = new Uint8Array(gw * gh);
  const stamp = (cx: number, cy: number) => {
    const r2 = radius * radius;
    for (let y = Math.max(0, Math.floor(cy - radius)); y <= Math.min(gh - 1, Math.ceil(cy + radius)); y++) {
      for (let x = Math.max(0, Math.floor(cx - radius)); x <= Math.min(gw - 1, Math.ceil(cx + radius)); x++) {
        if ((x - cx) ** 2 + (y - cy) ** 2 <= r2) painted[y * gw + x] = 1;
      }
    }
  };
  for (const stroke of strokes) {
    for (let i = 0; i < stroke.length; i++) {
      const a = stroke[i];
      stamp(a.x, a.y);
      const b = stroke[i + 1];
      if (b) {
        const steps = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.y - a.y) / Math.max(0.5, radius / 2)));
        for (let s = 1; s < steps; s++) stamp(a.x + ((b.x - a.x) * s) / steps, a.y + ((b.y - a.y) * s) / steps);
      }
    }
  }
  let maskCells = 0;
  let hit = 0;
  let paintedCells = 0;
  for (let i = 0; i < mask.length; i++) {
    if (mask[i]) {
      maskCells++;
      if (painted[i]) hit++;
    }
    if (painted[i]) paintedCells++;
  }
  return { coverage: maskCells ? hit / maskCells : 0, spill: maskCells ? (paintedCells - hit) / maskCells : 0 };
}

/** Painting everywhere must not pass: heavy spill zeroes the score. */
export const MAX_SPILL = 0.9;
export const effectiveCoverage = (s: TraceScore) => (s.spill > MAX_SPILL ? 0 : s.coverage);

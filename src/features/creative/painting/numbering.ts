import { ERASE_ALL, viewBoxOf } from './ops';
import type { ArtDocument, ArtState } from './types';

/** Where a region's number is drawn (artwork units) and how big. */
export interface NumberLabel {
  regionId: string;
  /** 1-based; only a marker: neighbouring regions differ, the number says nothing about colour. */
  n: number;
  x: number;
  y: number;
  size: number;
  /** Radius of the largest circle that fits in the region, artwork units. */
  radius: number;
  /** The region reaches the picture's edge (the backdrop is one of these). */
  edge: boolean;
  /** The one bigger region this one sits inside (touches), if there is exactly one: e.g. a pupil in an eye. */
  parent?: string;
}

const RES = 320; // longest side of the working bitmap, px
const MIN_RADIUS = 0.017; // inscribed-circle radius (share of the longest side) a region needs to carry a number
const MAX_FONT = 0.05;

/**
 * Numbers every paintable region big enough to read one: the number sits at the point deepest inside the region
 * (centre of its largest inscribed circle), and neighbouring regions never share a number, so a number-n colour
 * area is always bordered by other numbers. Regions too small for a number are left out (they take any colour).
 * Computed once per picture from the geometry; returns [] where there is no canvas (tests, SSR).
 */
export function computeNumbering(doc: ArtDocument, colors = 6): NumberLabel[] {
  const bm = bitmap(doc);
  if (!bm) return [];
  const { ctx, vb, long, k, w, h } = bm;

  const regions = doc.regions.filter((r) => r.paintable && !r.transform).sort((a, b) => a.z - b.z);
  const owner = new Int32Array(w * h).fill(-1); // topmost region at each pixel
  const dist: Float32Array[] = [];
  const area: number[] = [];
  const edge: boolean[] = [];
  regions.forEach((r, i) => {
    ctx.clearRect(vb[0], vb[1], vb[2], vb[3]);
    ctx.fillStyle = '#000';
    ctx.fill(new Path2D(r.d));
    const px = ctx.getImageData(0, 0, w, h).data;
    const inside = new Uint8Array(w * h);
    let n = 0;
    for (let p = 0; p < w * h; p++) {
      if (px[p * 4 + 3] > 127) {
        inside[p] = 1;
        owner[p] = i;
        n++;
        const x = p % w;
        const y = (p - x) / w;
        if (x === 0 || y === 0 || x === w - 1 || y === h - 1) edge[i] = true;
      }
    }
    area[i] = n;
    dist[i] = n ? distanceTransform(inside, w, h) : new Float32Array(0);
  });

  // regions that touch each other
  const touch = regions.map(() => new Set<number>());
  const link = (a: number, b: number) => {
    if (a >= 0 && b >= 0 && a !== b) (touch[a].add(b), touch[b].add(a));
  };
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const p = y * w + x;
    if (x < w - 1) link(owner[p], owner[p + 1]);
    if (y < h - 1) link(owner[p], owner[p + w]);
  }

  // greedy colouring, biggest regions first: a number no neighbour has, the one used least so far (so all numbers
  // appear); if every number is taken nearby, the one used least around
  const num = new Array<number>(regions.length).fill(0);
  const total = new Array<number>(colors + 1).fill(0);
  const order = regions.map((_, i) => i).sort((a, b) => area[b] - area[a]);
  for (const i of order) {
    const used = new Array<number>(colors + 1).fill(0);
    for (const j of touch[i]) if (num[j]) used[num[j]]++;
    let best = 1;
    for (let c = 2; c <= colors; c++) if (used[c] < used[best] || (used[c] === used[best] && total[c] < total[best])) best = c;
    num[i] = best;
    total[best]++;
  }

  const biggerNeighbours = (i: number) => [...touch[i]].filter((j) => area[j] > area[i]);
  const labels: NumberLabel[] = [];
  regions.forEach((r, i) => {
    const d = dist[i];
    let at = -1;
    let max = 0;
    for (let p = 0; p < d.length; p++) if (d[p] > max) (max = d[p], (at = p));
    const radius = max / k;
    if (at < 0 || radius < MIN_RADIUS * long) return;
    labels.push({ regionId: r.id, n: num[i], x: vb[0] + ((at % w) + 0.5) / k, y: vb[1] + (Math.floor(at / w) + 0.5) / k, size: Math.min(radius * 1.15, MAX_FONT * long), radius, edge: !!edge[i], parent: biggerNeighbours(i).length === 1 ? regions[biggerNeighbours(i)[0]].id : undefined });
  });
  return labels;
}

/** A canvas covering the picture at working resolution, drawn in artwork units; null where there is no canvas (tests, SSR). */
function bitmap(doc: ArtDocument) {
  if (typeof document === 'undefined' || typeof Path2D === 'undefined') return null;
  const vb = viewBoxOf(doc);
  const long = Math.max(vb[2], vb[3]);
  const k = RES / long;
  const w = Math.max(1, Math.round(vb[2] * k));
  const h = Math.max(1, Math.round(vb[3] * k));
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d', { willReadFrequently: true });
  if (!ctx) return null;
  ctx.setTransform(k, 0, 0, k, -vb[0] * k, -vb[1] * k);
  return { ctx, vb, long, k, w, h };
}

const COVERED = 0.9; // share of a region its brush strokes must cover for it to count as fully coloured

/**
 * Regions that brush strokes (without a tap fill) have coloured all over: their number can go.
 * Strokes are replayed in order inside the region, an eraser stroke taking paint away again.
 */
export function strokeCoveredRegions(doc: ArtDocument, state: ArtState): Set<string> {
  const out = new Set<string>();
  const ids = [...new Set(state.strokes.map((s) => s.regionId))].filter((id) => id !== ERASE_ALL && !(id in state.fills));
  const bm = ids.length ? bitmap(doc) : null;
  if (!bm) return out;
  const { ctx, vb, w, h } = bm;
  const alpha = () => ctx.getImageData(0, 0, w, h).data;
  for (const id of ids) {
    const region = doc.regions.find((r) => r.id === id);
    if (!region) continue;
    const path = new Path2D(region.d);
    ctx.clearRect(vb[0], vb[1], vb[2], vb[3]);
    ctx.fill(path);
    const mask = alpha();
    ctx.clearRect(vb[0], vb[1], vb[2], vb[3]);
    ctx.save();
    ctx.clip(path);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const s of state.strokes) {
      if (s.regionId !== id && s.regionId !== ERASE_ALL) continue;
      ctx.globalCompositeOperation = s.color === 'erase' ? 'destination-out' : 'source-over';
      ctx.strokeStyle = '#000';
      ctx.lineWidth = s.width;
      ctx.beginPath();
      s.points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
      ctx.stroke();
    }
    ctx.restore();
    const paint = alpha();
    let total = 0;
    let covered = 0;
    for (let p = 3; p < mask.length; p += 4) {
      if (mask[p] <= 127) continue;
      total++;
      if (paint[p] > 127) covered++;
    }
    if (total && covered / total >= COVERED) out.add(id);
  }
  return out;
}

/** Distance (px) from each inside pixel to the nearest outside pixel or bitmap edge: two-pass 3-4 chamfer. */
function distanceTransform(inside: Uint8Array, w: number, h: number): Float32Array {
  const d = new Float32Array(w * h);
  const at = (x: number, y: number) => (x < 0 || y < 0 || x >= w || y >= h ? 0 : d[y * w + x]);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    if (!inside[y * w + x]) continue;
    d[y * w + x] = Math.min(at(x - 1, y) + 1, at(x, y - 1) + 1, at(x - 1, y - 1) + 1.4, at(x + 1, y - 1) + 1.4);
  }
  for (let y = h - 1; y >= 0; y--) for (let x = w - 1; x >= 0; x--) {
    const p = y * w + x;
    if (!inside[p]) continue;
    d[p] = Math.min(d[p], at(x + 1, y) + 1, at(x, y + 1) + 1, at(x + 1, y + 1) + 1.4, at(x - 1, y + 1) + 1.4);
  }
  return d;
}

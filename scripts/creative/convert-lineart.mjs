/**
 * Raster line art → playable coloring page (offline, run by hand: node scripts/creative/convert-lineart.mjs).
 *
 * For each source image (docs/draw/*):
 *  1. grey-scale it (ImageMagick), trim the white margin, threshold to a line mask and close 1px gaps;
 *  2. label every enclosed white area (connected components);
 *  3. areas too small for a small finger are absorbed by their neighbours: all labels then grow over the line pixels
 *     until every pixel belongs to exactly one region (a partition, so paint never shows gaps under the lines);
 *  4. each region's boundary is traced and simplified into SVG path data (holes included);
 *  5. the original lines are saved as a transparent PNG drawn on top of the paint.
 * Output: public/assets/creative/pages/<id>.png (lines) and src/features/creative/data/generated/<id>.json (regions).
 * Region detection happens here, once, never while the child plays.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { basename, isAbsolute, join } from 'node:path';
import { tmpdir } from 'node:os';

const ROOT = new URL('../../', import.meta.url).pathname;
const OUT_PNG = join(ROOT, 'public/assets/creative/pages');
const OUT_JSON = join(ROOT, 'src/features/creative/data/generated');
mkdirSync(OUT_PNG, { recursive: true });
mkdirSync(OUT_JSON, { recursive: true });

const DEFAULT_MIN_AREA = 40; // px²: only specks (noise, not drawn shapes) merge into a neighbour; every enclosed area bigger than this is its own region
const LINE_BELOW = 165; // grey level (0 black … 255 white) below which a pixel is a line
const LINE_COLOR = '#3b2a35';

/**
 * [source file, page id, min area px², gap px, barriers]. Only the file and id are required.
 * A region is exactly an area enclosed by the black lines. `gap` thickens the lines (default 1px) so hairline breaks do
 * not leak; `barriers` are optional hand-placed invisible cuts (polylines in the trimmed picture's px) for shapes the
 * artist left open — unused by default, since a shape that is not enclosed is not separated.
 */
const JOBS = JSON.parse(process.argv[2] ?? 'null') ?? [
  ['hand-drawn-kawaii-coloring-book-illustration_23-2149729078.avif', 'sea-friends'],
  ['hand-drawn-kawaii-coloring-book-illustration_23-2149736722.avif', 'dream-jar'],
  ['hand-drawn-kawaii-coloring-book-illustration_52683-96634.avif', 'fruit-tea'],
  ['images.jpeg', 'puppy-reading'],
];

const magick = (args) => execFileSync('magick', args, { maxBuffer: 1 << 28 });

function load(src) {
  const tmp = join(tmpdir(), `lineart-${process.pid}.png`);
  // trim the white margin (fuzz tolerates JPEG noise), keep a small border
  magick([src, '-colorspace', 'Gray', '-fuzz', '12%', '-trim', '+repage', '-bordercolor', 'white', '-border', '6', tmp]);
  const [w, h] = magick([tmp, '-format', '%w %h', 'info:']).toString().trim().split(' ').map(Number);
  const gray = new Uint8Array(magick([tmp, '-depth', '8', 'gray:-']));
  return { w, h, gray, tmp };
}

function labelAreas(w, h, line) {
  const lab = new Int32Array(w * h);
  const areas = [0];
  const queue = new Int32Array(w * h);
  let n = 0;
  for (let s = 0; s < w * h; s++) {
    if (line[s] || lab[s]) continue;
    n++;
    let head = 0;
    let tail = 0;
    queue[tail++] = s;
    lab[s] = n;
    while (head < tail) {
      const p = queue[head++];
      const x = p % w;
      const y = (p - x) / w;
      if (x > 0 && !line[p - 1] && !lab[p - 1]) (lab[p - 1] = n), (queue[tail++] = p - 1);
      if (x < w - 1 && !line[p + 1] && !lab[p + 1]) (lab[p + 1] = n), (queue[tail++] = p + 1);
      if (y > 0 && !line[p - w] && !lab[p - w]) (lab[p - w] = n), (queue[tail++] = p - w);
      if (y < h - 1 && !line[p + w] && !lab[p + w]) (lab[p + w] = n), (queue[tail++] = p + w);
    }
    areas[n] = tail;
  }
  return { lab, areas, count: n };
}

function dilate(mask, w, h) {
  const out = new Uint8Array(mask);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const p = y * w + x;
      if (mask[p]) continue;
      if ((x > 0 && mask[p - 1]) || (x < w - 1 && mask[p + 1]) || (y > 0 && mask[p - w]) || (y < h - 1 && mask[p + w])) out[p] = 1;
    }
  return out;
}

/** Keeps big areas (renumbered 1..K) and grows them over everything else until the picture is fully partitioned. */
function partition(w, h, lab, areas, minArea) {
  const keep = new Int32Array(areas.length);
  let k = 0;
  for (let i = 1; i < areas.length; i++) if (areas[i] >= minArea) keep[i] = ++k;
  // a small area joins the big area it shares the most boundary with (looked up across the line between them),
  // so it never ends up with a region that merely happens to be nearest
  const votes = new Map();
  const R = 4;
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const l = lab[y * w + x];
      if (!l || keep[l]) continue;
      for (let dy = -R; dy <= R; dy += 2)
        for (let dx = -R; dx <= R; dx += 2) {
          const xx = x + dx;
          const yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= w || yy >= h) continue;
          const m = lab[yy * w + xx];
          if (m && keep[m]) {
            let v = votes.get(l);
            if (!v) votes.set(l, (v = new Map()));
            v.set(m, (v.get(m) ?? 0) + 1);
          }
        }
    }
  const joins = new Int32Array(areas.length);
  for (const [l, v] of votes) joins[l] = [...v.entries()].sort((a, b) => b[1] - a[1])[0][0];
  const out = new Int32Array(w * h);
  const queue = new Int32Array(w * h);
  let head = 0;
  let tail = 0;
  for (let p = 0; p < w * h; p++) {
    const l = lab[p];
    if (l) out[p] = keep[l] || (joins[l] ? keep[joins[l]] : 0);
  }
  const grow = (p) => {
    const x = p % w;
    const y = (p - x) / w;
    const try_ = (q) => out[q] === 0 && ((out[q] = out[p]), (queue[tail++] = q));
    if (x > 0) try_(p - 1);
    if (x < w - 1) try_(p + 1);
    if (y > 0) try_(p - w);
    if (y < h - 1) try_(p + w);
  };
  // seed with the frontier of the kept areas, then breadth-first so each pixel joins its nearest area
  for (let p = 0; p < w * h; p++) if (out[p]) queue[tail++] = p;
  while (head < tail) grow(queue[head++]);
  return { out, count: k };
}

/** Closed loops (outer boundaries and holes) of every label as lists of integer vertices. */
function traceLoops(w, h, lab, count) {
  const edges = Array.from({ length: count + 1 }, () => []);
  const V = w + 1;
  const push = (l, x0, y0, x1, y1) => edges[l].push([y0 * V + x0, y1 * V + x1]);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const l = lab[y * w + x];
      if (y === 0 || lab[(y - 1) * w + x] !== l) push(l, x, y, x + 1, y);
      if (x === w - 1 || lab[y * w + x + 1] !== l) push(l, x + 1, y, x + 1, y + 1);
      if (y === h - 1 || lab[(y + 1) * w + x] !== l) push(l, x + 1, y + 1, x, y + 1);
      if (x === 0 || lab[y * w + x - 1] !== l) push(l, x, y + 1, x, y);
    }
  const loops = [];
  for (let l = 1; l <= count; l++) {
    const byStart = new Map();
    edges[l].forEach((e, i) => (byStart.has(e[0]) ? byStart.get(e[0]).push(i) : byStart.set(e[0], [i])));
    const used = new Uint8Array(edges[l].length);
    const mine = [];
    for (let i = 0; i < edges[l].length; i++) {
      if (used[i]) continue;
      const pts = [];
      let cur = i;
      while (cur !== undefined && !used[cur]) {
        used[cur] = 1;
        const [a, b] = edges[l][cur];
        pts.push([a % V, Math.floor(a / V)]);
        cur = (byStart.get(b) ?? []).find((j) => !used[j]);
      }
      mine.push(pts);
    }
    loops.push(mine);
  }
  return loops;
}

function dropCollinear(pts) {
  const out = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const a = pts[(i + n - 1) % n];
    const b = pts[i];
    const c = pts[(i + 1) % n];
    if ((b[0] - a[0]) * (c[1] - b[1]) - (b[1] - a[1]) * (c[0] - b[0]) !== 0) out.push(b);
  }
  return out;
}

function dp(pts, eps) {
  if (pts.length < 3) return pts;
  const [a, b] = [pts[0], pts[pts.length - 1]];
  const dx = b[0] - a[0];
  const dy = b[1] - a[1];
  const len = Math.hypot(dx, dy) || 1;
  let max = 0;
  let idx = 0;
  for (let i = 1; i < pts.length - 1; i++) {
    const d = Math.abs(dy * pts[i][0] - dx * pts[i][1] + b[0] * a[1] - b[1] * a[0]) / len;
    if (d > max) (max = d), (idx = i);
  }
  if (max <= eps) return [a, b];
  return [...dp(pts.slice(0, idx + 1), eps).slice(0, -1), ...dp(pts.slice(idx), eps)];
}

function simplifyClosed(pts, eps) {
  const p = dropCollinear(pts);
  if (p.length < 4) return p;
  // split at the two most distant vertices so both halves are open polylines
  let best = 0;
  let j = 0;
  for (let i = 1; i < p.length; i++) {
    const d = Math.hypot(p[i][0] - p[0][0], p[i][1] - p[0][1]);
    if (d > best) (best = d), (j = i);
  }
  const first = dp(p.slice(0, j + 1), eps);
  const second = dp([...p.slice(j), p[0]], eps);
  return [...first.slice(0, -1), ...second.slice(0, -1)];
}

const pathOf = (loops, eps) =>
  loops
    .map((l) => simplifyClosed(l, eps))
    .filter((l) => l.length >= 3)
    .map((l) => `M${l.map((p) => p.join(' ')).join('L')}Z`)
    .join('');

for (const [file, id, minArea = DEFAULT_MIN_AREA, gap = 1, barriers = []] of JOBS) {
  const src = isAbsolute(file) ? file : join(ROOT, 'docs/draw', file);
  const { w, h, gray, tmp } = load(src);
  let line = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) line[i] = gray[i] < LINE_BELOW ? 1 : 0;
  for (const poly of barriers)
    for (let i = 0; i < poly.length - 1; i++) {
      const [x0, y0] = poly[i];
      const [x1, y1] = poly[i + 1];
      const n = Math.ceil(Math.hypot(x1 - x0, y1 - y0)) * 2;
      for (let t = 0; t <= n; t++) {
        const x = Math.round(x0 + ((x1 - x0) * t) / n);
        const y = Math.round(y0 + ((y1 - y0) * t) / n);
        if (x >= 0 && y >= 0 && x < w && y < h) line[y * w + x] = 1;
      }
    }
  for (let i = 0; i < gap; i++) line = dilate(line, w, h); // seal breaks in the drawing
  const { lab, areas, count } = labelAreas(w, h, line);
  const { out, count: k } = partition(w, h, lab, areas, minArea);
  const loops = traceLoops(w, h, out, k);
  const areaOf = new Int32Array(k + 1);
  for (let p = 0; p < w * h; p++) areaOf[out[p]]++;
  const regions = [];
  for (let l = 1; l <= k; l++) {
    const d = pathOf(loops[l - 1], 0.9);
    if (d) regions.push({ id: `r${l}`, d, initialColor: '#ffffff', paintable: true, z: l, area: areaOf[l] });
  }
  // the biggest region is the paper: let the child colour it too, but keep it at the bottom
  regions.sort((a, b) => b.area - a.area);
  regions[0].label = 'nền';
  regions.forEach((r, i) => ((r.z = i + 1), delete r.area));

  // transparent line art on top of the paint
  magick([tmp, '-level', '25%,75%', '-negate', '-alpha', 'copy', '-fill', LINE_COLOR, '-colorize', '100', join(OUT_PNG, `${id}.png`)]);
  writeFileSync(join(OUT_JSON, `${id}.json`), JSON.stringify({ width: w, height: h, regions }));
  const small = regions.filter((r) => r.d.length < 80).length;
  console.log(`${id}: ${w}×${h}px, ${count} enclosed areas → ${regions.length} regions (min area ${minArea}px²), path data ${(JSON.stringify(regions).length / 1024).toFixed(0)} KB${small ? `, ${small} tiny paths` : ''}`);
}

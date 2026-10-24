/**
 * Hand-coloured sample pictures → region fills (offline: node scripts/creative/sample-fills.mjs [id…]).
 *
 * An artist colours a picture by pointing at it in the picture's own pixels (src/features/creative/data/samples/<id>.seeds.json):
 *   { "seeds": [[x, y, "#rrggbb"], …], "rects": [[x0, y0, x1, y1, "#rrggbb"], …] }
 *  – a seed colours the region under that point (if it lands on a line, the nearest region within 8px);
 *  – a rect colours every region whose bounding box lies fully inside it, the smallest rect winning; a rect covering the
 *    whole picture is the default colour of everything not coloured otherwise;
 *  – seeds beat rects.
 * Output: data/samples/<id>.json = { regionId: colour }, loaded with the picture as its sample. Reports seeds that hit nothing.
 */
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const ROOT = new URL('../../', import.meta.url).pathname;
const GEN = join(ROOT, 'src/features/creative/data/generated');
const OUT = join(ROOT, 'src/features/creative/data/samples');

/** M/L/Z path data (what convert-lineart emits) → rings of points. */
const rings = (d) => d.split('M').slice(1).map((s) => s.replace('Z', '').split('L').map((p) => p.trim().split(/\s+/).map(Number)));

function prepare(r) {
  const rs = rings(r.d);
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  for (const ring of rs) for (const [x, y] of ring) (x0 = Math.min(x0, x)), (y0 = Math.min(y0, y)), (x1 = Math.max(x1, x)), (y1 = Math.max(y1, y));
  return { id: r.id, rings: rs, box: [x0, y0, x1, y1] };
}

/** Even-odd: holes count. */
function inside(p, x, y) {
  if (x < p.box[0] || x > p.box[2] || y < p.box[1] || y > p.box[3]) return false;
  let c = false;
  for (const ring of p.rings) {
    for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
      const [xi, yi] = ring[i];
      const [xj, yj] = ring[j];
      if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
  }
  return c;
}

const ids = process.argv.length > 2 ? process.argv.slice(2) : readdirSync(OUT).filter((f) => f.endsWith('.seeds.json')).map((f) => f.replace('.seeds.json', ''));
for (const id of ids) {
  const doc = JSON.parse(readFileSync(join(GEN, `${id}.json`), 'utf8'));
  const seeds = JSON.parse(readFileSync(join(OUT, `${id}.seeds.json`), 'utf8'));
  // the page's regions are in the order of area labelling; the background (r1) covers everything with holes
  const regs = doc.regions.map(prepare);
  const at = (x, y) => regs.find((r) => inside(r, x, y));
  const fills = {};
  const area = (r) => (r[2] - r[0]) * (r[3] - r[1]);
  for (const [x0, y0, x1, y1, color] of [...(seeds.rects ?? [])].sort((a, b) => area(b) - area(a))) {
    for (const r of regs) if (r.box[0] >= x0 - 1 && r.box[1] >= y0 - 1 && r.box[2] <= x1 + 1 && r.box[3] <= y1 + 1) fills[r.id] = color;
  }
  let miss = 0;
  for (const [x, y, color] of seeds.seeds ?? []) {
    let hit = at(x, y);
    for (let rad = 1; !hit && rad <= 8; rad++) for (const [dx, dy] of [[rad, 0], [-rad, 0], [0, rad], [0, -rad], [rad, rad], [-rad, -rad], [rad, -rad], [-rad, rad]]) hit ??= at(x + dx, y + dy);
    if (hit) fills[hit.id] = color;
    else (miss++, console.warn(`  ${id}: seed (${x}, ${y}) hit no region`));
  }
  writeFileSync(join(OUT, `${id}.json`), JSON.stringify(fills));
  console.log(`${id}: ${Object.keys(fills).length}/${regs.length} regions coloured${miss ? `, ${miss} seeds missed` : ''}`);
}

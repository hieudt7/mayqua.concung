// Tightens every object SVG's viewBox to its drawn content (the alphabet-kit cards leave empty space where the
// caption used to be, which shifts pictures off-centre). Run after `npm run assets`; needs Chrome + playwright-core.
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const DIR = join(ROOT, 'public/assets/objects');
const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const { chromium } = await import(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const browser = await chromium.launch({ executablePath: CHROME });
const page = await browser.newPage();
let n = 0;
for (const f of readdirSync(DIR).filter((x) => x.endsWith('.svg'))) {
  const src = readFileSync(join(DIR, f), 'utf8');
  await page.setContent(`<body style="margin:0">${src.replace(/<\?xml[^>]*\?>/, '')}</body>`);
  const bb = await page.evaluate(() => {
    const svg = document.querySelector('svg');
    const g = [...svg.children].filter((c) => !['defs', 'style', 'title'].includes(c.tagName));
    if (!g.length) return null;
    // union of children's boxes in svg user space (stroke widths are not in getBBox, so pad)
    let x0 = 1e9, y0 = 1e9, x1 = -1e9, y1 = -1e9;
    for (const el of g) { const b = el.getBBox(); const m = el.getCTM(), s = svg.getCTM(); void m; void s; x0 = Math.min(x0, b.x); y0 = Math.min(y0, b.y); x1 = Math.max(x1, b.x + b.width); y1 = Math.max(y1, b.y + b.height); }
    return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
  });
  if (!bb || !isFinite(bb.w) || bb.w < 5) continue;
  const pad = 3;
  const vb = `${(bb.x - pad).toFixed(2)} ${(bb.y - pad).toFixed(2)} ${(bb.w + 2 * pad).toFixed(2)} ${(bb.h + 2 * pad).toFixed(2)}`;
  writeFileSync(join(DIR, f), src.replace(/viewBox="[^"]*"/, `viewBox="${vb}"`));
  n++;
}
console.log('trimmed', n, 'object svgs');
await browser.close();

// Splits CraftPix mini-game preview SVGs into (a) a static scene SVG (background, ribbon, score pill, static frames)
// and (b) reusable part SVGs + a layout.json with design-space (1920×1080) coordinates.
// Needs Chrome + playwright-core:  node scripts/kit/extract.mjs [gameId...]
// Usage notes: paths are raw child indices from the <svg> root (defs/style count as children), see manifest.mjs.
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { MANIFEST } from './manifest.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '../..');
const OUT = join(ROOT, 'public/assets/kit');
const DATA = join(ROOT, 'src/data/kit');
const CHROME = process.env.CHROME_PATH || '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const { chromium } = await import(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const only = process.argv.slice(2);
mkdirSync(OUT, { recursive: true });
mkdirSync(DATA, { recursive: true });

const browser = await chromium.launch({ executablePath: CHROME });
const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();

for (const [id, spec] of Object.entries(MANIFEST)) {
  if (only.length && !only.includes(id)) continue;
  const svg = readFileSync(join(ROOT, spec.src), 'utf8').replace(/<\?xml[^>]*\?>/, '');
  await page.setContent(`<body style="margin:0">${svg}</body>`);
  const result = await page.evaluate(({ spec }) => {
    const root = document.querySelector('svg');
    root.setAttribute('width', 1920);
    root.setAttribute('height', 1080);
    const at = (path) => path.split('.').reduce((e, i) => e && e.children[+i], root);
    const box = (el) => { const r = el.getBoundingClientRect(); return { x: +r.left.toFixed(1), y: +r.top.toFixed(1), w: +r.width.toFixed(1), h: +r.height.toFixed(1) }; };
    const fill = (el) => getComputedStyle(el).fill;
    const layout = { anchors: {}, buttons: [], text: {}, templates: {} };

    // 1) automatic UI detection ------------------------------------------------------------
    const all = [...root.querySelectorAll('g')];
    const isButton = (g) => { const r = g.getBoundingClientRect(); return Math.abs(r.width - 121) < 3 && Math.abs(r.height - 121) < 3 && g.querySelectorAll(':scope > circle').length >= 3; };
    const buttons = all.filter(isButton);
    // inner-circle colour identifies the button: green play, amber next, red back, blue home, purple replay
    const ROLE = { 'rgb(121, 180, 30)': 'play', 'rgb(253, 171, 4)': 'next', 'rgb(250, 101, 119)': 'back', 'rgb(51, 132, 221)': 'home', 'rgb(128, 96, 200)': 'replay' };
    const role = (g) => ROLE[getComputedStyle(g.querySelectorAll(':scope > circle')[1]).fill] || 'unknown';
    for (const g of buttons) { layout.buttons.push({ role: role(g), ...box(g) }); }
    const removeEls = new Set(buttons);

    // ribbon title (white glyph paths with purple stroke), subtitle (grey glyph paths or <text>), score text
    for (const g of all) {
      const kids = [...g.children];
      if (kids.length > 3 && kids.every((k) => k.tagName === 'path')) {
        const f = new Set(kids.map(fill));
        if (f.size === 1 && [...f][0] === 'rgb(255, 255, 255)' && g.getBoundingClientRect().top < 160) { removeEls.add(g); layout.text.title = box(g); }
        if (f.size === 1 && [...f][0] === 'rgb(109, 104, 96)') { removeEls.add(g); layout.text.subtitle = { ...box(g), fill: [...f][0], lines: new Set(kids.map((k) => Math.round(k.getBoundingClientRect().top / 20))).size }; }
      }
    }
    layout.texts = [];
    for (const t of root.querySelectorAll('text')) {
      layout.texts.push({ ...box(t), fill: fill(t), size: getComputedStyle(t).fontSize, content: t.textContent.trim() });
      const txt = t.textContent.trim();
      if (/^\d+$/.test(txt)) { layout.text.score = { ...box(t), size: getComputedStyle(t).fontSize }; }
      else if (box(t).y < 300) { layout.text.subtitle = { ...box(t), size: getComputedStyle(t).fontSize, fill: fill(t) }; }
      removeEls.add(t);
    }

    // score digits drawn as outlined glyph paths (math kit): remove the white glyph group inside the pill, keep the pill
    for (const g of all) {
      const first = g.children[0];
      if (first && first.tagName === 'rect' && fill(first) === 'rgb(149, 119, 218)') {
        for (const c of [...g.children].slice(3)) {
          const paths = c.tagName === 'g' ? [...c.querySelectorAll('path')] : [];
          if (paths.length && paths.every((x) => fill(x) === 'rgb(255, 255, 255)') && c.getBoundingClientRect().left > g.getBoundingClientRect().left + 100) {
            removeEls.add(c);
            if (!layout.text.score) layout.text.score = { ...box(c), size: '63.51px' };
          }
        }
      }
    }

    // 2) manual removals + anchors + templates -----------------------------------------------
    for (const [gp, keep] of Object.entries(spec.prune || {})) { const g = at(gp); if (!g) throw new Error('bad prune ' + gp); [...g.children].forEach((c, i) => { if (!keep.includes(i) && !['defs', 'style'].includes(c.tagName)) removeEls.add(c); }); }
    for (const p of spec.remove || []) { const el = at(p); if (!el) throw new Error('bad path ' + p); removeEls.add(el); }
    for (const [name, p] of Object.entries(spec.anchors || {})) { const el = at(p); if (!el) throw new Error('bad anchor ' + p); layout.anchors[name] = box(el); }
    for (const [name, list] of Object.entries(spec.groups || {})) layout.anchors[name] = list.map((p) => { const el = at(p); if (!el) throw new Error('bad path ' + p); return box(el); });
    if (spec.mascot) { const el = at(spec.mascot); layout.mascot = box(el); removeEls.add(el); }

    // 3) templates: serialise (ancestors kept so transforms survive) with only the styles they use ----
    const defs = root.querySelector('defs');
    const styleText = [...root.querySelectorAll('style')].map((s) => s.textContent).join('\n');
    const rules = [...styleText.matchAll(/([^{}]+)\{([^}]*)\}/g)].map((m) => ({ sel: m[1].trim(), body: m[2] }));
    const prune = (nodeHtml) => {
      const classes = new Set([...nodeHtml.matchAll(/class="([^"]+)"/g)].flatMap((m) => m[1].split(/\s+/)));
      const ids = new Set([...nodeHtml.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1]));
      const keep = rules.filter((r) => r.sel.split(',').some((s) => { const c = s.trim().match(/^\.([\w-]+)$/); return c && classes.has(c[1]); }));
      for (const r of keep) for (const m of r.body.matchAll(/url\(#([^)]+)\)/g)) ids.add(m[1]);
      let extra = '';
      for (const id of ids) { const d = defs && defs.querySelector(`[id="${id}"]`); if (d) extra += d.outerHTML; }
      return `<defs><style>${keep.map((r) => `${r.sel}{${r.body}}`).join('')}</style>${extra}</defs>`;
    };
    const standalone = (el) => {
      const b = box(el);
      let clone = el.cloneNode(true);
      // wrap in shallow copies of transformed ancestors
      for (let a = el.parentElement; a && a !== root; a = a.parentElement) {
        if (a.getAttribute('transform')) { const w = a.cloneNode(false); w.appendChild(clone); clone = w; }
      }
      const html = clone.outerHTML;
      return { b, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${b.x} ${b.y} ${b.w} ${b.h}" width="${b.w}" height="${b.h}">${prune(html)}${html}</svg>` };
    };
    const parts = {};
    for (const [name, p] of Object.entries(spec.templates || {})) { const el = at(p); if (!el) throw new Error('bad template ' + p); const s = standalone(el); parts[name] = s.svg; layout.templates[name] = s.b; }

    // 4) scene ------------------------------------------------------------------------------
    for (const el of removeEls) el.remove();
    return { scene: new XMLSerializer().serializeToString(root), parts, layout };
  }, { spec });

  const dir = join(OUT, id);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'scene.svg'), result.scene);
  for (const [name, s] of Object.entries(result.parts)) writeFileSync(join(dir, `${name}.svg`), s);
  writeFileSync(join(DATA, `${id}.json`), JSON.stringify(result.layout));
  console.log(id, 'scene', Math.round(result.scene.length / 1024) + 'KB', 'parts', Object.keys(result.parts).join(','), 'buttons', result.layout.buttons.map((b) => b.role).join(','));
}
await browser.close();

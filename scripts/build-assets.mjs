// Inventory + normalise the two CraftPix kits into public/assets and emit src/data/asset-manifest.json.
// Source ZIPs stay untouched under docs/. Re-run with `npm run assets`.
import { cpSync, mkdirSync, readdirSync, existsSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { join, resolve, dirname, extname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const A = join(ROOT, 'docs/craftpix-net-370419-free-alphabet-vector-asset-kit-for-education-games');
const M = join(ROOT, 'docs/craftpix-net-454346-free-kids-math-game-ui-kit-numbers-counting');
const OUT = join(ROOT, 'public/assets');

// only the folders this script owns (public/assets/kit and fonts are produced elsewhere)
// the shiba and squishy mascots are built by scripts/build-shiba.py / build-squishy.py from other sources: keep their frames and manifest entries
const extraMascots = (() => { try { const m = JSON.parse(readFileSync(join(ROOT, 'src/data/asset-manifest.json'), 'utf8')).mascots ?? {}; return { shiba: m.shiba, squishy: m.squishy }; } catch { return {}; } })();
for (const d of ['letters', 'numbers', 'objects', 'ui', 'backgrounds']) rmSync(join(OUT, d), { recursive: true, force: true });
for (const d of ['bunny', 'cat']) rmSync(join(OUT, 'mascots', d), { recursive: true, force: true });
const slug = (s) => s.toLowerCase().replace(/\.[a-z]+$/, '').replace(/0$/, '').trim().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const ls = (d) => readdirSync(d).filter((f) => !f.startsWith('.'));
const put = (src, rel) => {
  const dest = join(OUT, rel);
  mkdirSync(dirname(dest), { recursive: true });
  cpSync(src, dest);
  return `/assets/${rel}`;
};
const frameNum = (f) => {
  const m = f.match(/_(\d+)\.png$/);
  return m ? Number(m[1]) : -1;
};

const manifest = { generatedFrom: ['craftpix-370419 alphabet kit', 'craftpix-454346 math kit'], mascots: {}, letters: {}, numbers: {}, objects: {}, ui: {}, backgrounds: [], notes: [] };

// ---- mascots: PNG sequences (frames sorted numerically; irregular names skipped) ----
const mascotSrc = {
  bunny: { dir: join(M, 'Mascot/PNG Sequence'), states: { idle: 'Idle', happy: 'Happy', celebrate: 'Celebrating', thinking: 'Thinking', pointing: 'Pointing', counting: 'Counting' } },
  cat: { dir: join(A, 'Cat/Png sequence'), states: { idle: 'IDLE', happy: 'Happy', celebrate: 'Celebrate', thinking: 'Thinking', pointing: 'Pointing', sad: 'Sad', jump: 'Jamp' } },
};
for (const [id, cfg] of Object.entries(mascotSrc)) {
  manifest.mascots[id] = {};
  for (const [state, folder] of Object.entries(cfg.states)) {
    const dir = join(cfg.dir, folder);
    const all = ls(dir).filter((f) => extname(f) === '.png');
    const numbered = all.filter((f) => frameNum(f) >= 0).sort((a, b) => frameNum(a) - frameNum(b));
    // The kit's cat has "Pointing_.png" / "Thinking_.png" with the number missing: it is the frame whose number is absent
    // from the sequence (e.g. Pointing_6), so slot it back into the gap instead of dropping a frame from the loop.
    const unnumbered = all.filter((f) => frameNum(f) < 0);
    const ordered = numbered.map((f) => ({ f, n: frameNum(f) }));
    for (const u of unnumbered) {
      const used = new Set(ordered.map((o) => o.n));
      let gap = 0;
      while (used.has(gap)) gap++;
      ordered.push({ f: u, n: gap });
      manifest.notes.push(`${id}/${state}: "${u}" placed as frame ${gap}`);
    }
    ordered.sort((a, b) => a.n - b.n);
    manifest.mascots[id][state] = ordered.map((o, i) => put(join(dir, o.f), `mascots/${id}/${state}/${i}.png`));
  }
}
manifest.notes.push('bunny has no "sad" state in the kit; the app falls back to "thinking".');

// ---- letters A–Z (kit only has English alphabet) ----
for (const f of ls(join(A, 'Alphabet/Colored version/SVG'))) {
  const L = f[0];
  const svgText = readFileSync(join(A, 'Alphabet/Colored version/SVG', f), 'utf8');
  const [, , w, h] = svgText.match(/viewBox="([\d.\-]+) ([\d.\-]+) ([\d.\-]+) ([\d.\-]+)"/).slice(1).map(Number);
  const lum = (hex) => { const n = parseInt(hex.slice(1), 16); return 0.3 * (n >> 16) + 0.59 * ((n >> 8) & 255) + 0.11 * (n & 255); };
  const strokes = [...svgText.matchAll(/stroke:\s*(#[0-9a-fA-F]{6})/g)].map((m) => m[1]);
  const fills = [...svgText.matchAll(/fill:\s*(#[0-9a-fA-F]{6})/g)].map((m) => m[1]);
  manifest.letters[L] = {
    colored: put(join(A, 'Alphabet/Colored version/SVG', f), `letters/colored/${L}.svg`),
    outline: put(join(A, 'Alphabet/Outline version/SVG', f), `letters/outline/${L}.svg`),
    w, h,
    // Used to draw the code-composed Vietnamese diacritics in the same colours as the base glyph.
    outlineColor: strokes.sort((a, b) => lum(a) - lum(b))[0] ?? '#6b4a5e',
    fillColor: fills[0] ?? '#ffb3cf',
  };
}
// ---- numbers 0–20 ----
for (const f of ls(join(M, 'Number/Colored version/SVG'))) {
  const n = Number(basename(f, '.svg')) / 10;
  const key = String(n);
  manifest.numbers[key] = {
    colored: put(join(M, 'Number/Colored version/SVG', f), `numbers/colored/${n}.svg`),
    outline: put(join(M, 'Number/Outline version/SVG', `${n}_20.svg`), `numbers/outline/${n}.svg`),
  };
}
// ---- objects ----
// The alphabet-kit object cards carry an English caption (<text>). Strip it: the app is Vietnamese and shows its own labels.
const stripCaption = (svg) => svg.replace(/<text[\s\S]*?<\/text>/g, '');
for (const f of ls(join(A, 'Object/SVG'))) {
  const id = slug(f);
  const dest = join(OUT, `objects/${id}.svg`);
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, stripCaption(readFileSync(join(A, 'Object/SVG', f), 'utf8')));
  manifest.objects[id] = { src: `/assets/objects/${id}.svg`, category: 'alphabet-word', kit: 'alphabet' };
}
manifest.notes.push('Alphabet-kit object SVGs: English caption <text> removed at build time (derived asset; confirm modification is allowed by the CraftPix license).');
const mathObjects = { Fruits: 'fruit', Animals: 'animal', Toys: 'toy', Sweets: 'sweet', 'School subjects': 'school' };
for (const [folder, category] of Object.entries(mathObjects)) {
  const dir = join(M, 'Objects', folder, 'SVG');
  for (const f of ls(dir)) {
    const id = slug(f);
    const key = manifest.objects[id] ? `${category}-${id}` : id;
    manifest.objects[key] = { src: put(join(dir, f), `objects/${key}.svg`), category, kit: 'math' };
  }
}
// ---- UI ----
for (const [group, folder] of [['buttons', 'Buttons'], ['rewards', 'Rewards'], ['effects', 'Effects']]) {
  const dir = join(A, 'UI Elements', folder, 'SVG');
  for (const f of ls(dir)) {
    const id = slug(f);
    manifest.ui[`${group}/${id}`] = put(join(dir, f), `ui/${group}/${id}.svg`);
  }
}
// ---- backgrounds ----
for (const f of ls(join(A, 'Backfround/PNG'))) manifest.backgrounds.push(put(join(A, 'Backfround/PNG', f), `backgrounds/alphabet-${f.toLowerCase()}`));
for (const f of ls(join(M, 'Background/PNG'))) manifest.backgrounds.push(put(join(M, 'Background/PNG', f), `backgrounds/math-${f.toLowerCase()}`));

manifest.notes.push('Kit only ships A–Z. Vietnamese letters Ă Â Đ Ê Ô Ơ Ư are composed in code (see src/features/learning/components/LetterGlyph.tsx).');
manifest.notes.push('License: CraftPix free license (https://craftpix.net/file-licenses/). Confirm terms with legal before release.');

mkdirSync(join(ROOT, 'src/data'), { recursive: true });
for (const [id, frames] of Object.entries(extraMascots)) if (frames) manifest.mascots[id] = frames;
writeFileSync(join(ROOT, 'src/data/asset-manifest.json'), JSON.stringify(manifest, null, 2));
const count = (o) => Object.keys(o).length;
console.log(`mascots=${count(manifest.mascots)} letters=${count(manifest.letters)} numbers=${count(manifest.numbers)} objects=${count(manifest.objects)} ui=${count(manifest.ui)} backgrounds=${manifest.backgrounds.length}`);
console.log(manifest.notes.join('\n'));

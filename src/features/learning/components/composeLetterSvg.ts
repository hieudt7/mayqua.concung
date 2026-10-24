import { letterGeometry } from './letterGeometry';

const cache = new Map<string, Promise<string>>();

/**
 * Builds one self-contained SVG string for a letter (base glyph inlined + code-drawn diacritics).
 * Needed because an SVG rasterised through <img> cannot load external <image> references.
 */
export function composeLetterSvg(letter: string, fetcher: typeof fetch = fetch): Promise<string> {
  const hit = cache.get(letter);
  if (hit) return hit;
  const g = letterGeometry(letter);
  const p = fetcher(g.src)
    .then((r) => {
      if (!r.ok) throw new Error(`Cannot load ${g.src}`);
      return r.text();
    })
    .then((text) => {
      const inner = text.replace(/<\?xml[^>]*\?>/, '').replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
      const [x, y, w, h] = g.viewBox;
      const marks = g.marks.map((m) => `<path d="${m.d}" fill="none" stroke="${m.color === 'outline' ? g.outlineColor : g.fillColor}" stroke-width="${m.width}" stroke-linecap="round" stroke-linejoin="round"/>`).join('');
      return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x} ${y} ${w} ${h}" width="${w}" height="${h}">${inner}${marks}</svg>`;
    });
  p.catch(() => cache.delete(letter));
  cache.set(letter, p);
  return p;
}

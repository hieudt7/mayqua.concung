import type { NumberLabel } from './numbering';

/** Pastel colours of the sample picture, picked by a region's number (neighbours differ, so they never merge). */
const SAMPLE_COLORS = ['#ff9aa2', '#ffe27a', '#9be37d', '#7cc4ff', '#ffb870', '#c3a6ff'];
const BACKDROP = '#e3f4ff';
const SKIN = '#ffe3cf';
const CHEEK = '#ff9aa2';
const DARK = '#3b2a35';
const WHITE = '#ffffff';

/**
 * A ready-made colouring of a picture, for the child to look at (never to copy), derived from the geometry alone:
 *  – the roomiest region touching the picture's edge is the backdrop (pale sky);
 *  – a region that holds two eyes (regions that themselves hold a pupil) is a face: skin tone;
 *  – eyes are white, pupils dark, glints in them white again; a small plain region inside a part (a cheek) is pink;
 *  – every other region takes a pastel from its number, which differs from its neighbours';
 *  – regions too small to be numbered (shines, dots) stay white.
 * Nesting is "sits inside exactly one bigger region"; things sitting directly on the backdrop are top level.
 */
export function sampleFills(labels: NumberLabel[]): Record<string, string> {
  const byId = new Map(labels.map((l) => [l.regionId, l]));
  const roomiest = (list: NumberLabel[]) => list.reduce<NumberLabel | undefined>((best, l) => (!best || l.radius > best.radius ? l : best), undefined);
  const backdrop = roomiest(labels.filter((l) => l.edge)) ?? roomiest(labels);

  const parentOf = (l: NumberLabel) => (l.parent && l.parent !== backdrop?.regionId ? byId.get(l.parent) : undefined);
  const depths = new Map<string, number>();
  const depth = (l: NumberLabel): number => {
    let d = depths.get(l.regionId);
    if (d === undefined) {
      const p = parentOf(l);
      d = p ? depth(p) + 1 : 0;
      depths.set(l.regionId, d);
    }
    return d;
  };
  const children = new Map<string, NumberLabel[]>();
  for (const l of labels) {
    const p = parentOf(l);
    if (p) children.set(p.regionId, [...(children.get(p.regionId) ?? []), l]);
  }
  const holds = (l: NumberLabel) => (children.get(l.regionId)?.length ?? 0) > 0;
  // a face: two eyes (children that hold a pupil), or two things two levels in when the eye outlines are open
  const isFace = (l: NumberLabel) => {
    const kids = children.get(l.regionId) ?? [];
    return kids.filter(holds).length >= 2 || kids.reduce((n, k) => n + (children.get(k.regionId)?.length ?? 0), 0) >= 2;
  };

  const fills: Record<string, string> = {};
  for (const l of labels) {
    const d = depth(l);
    const p = parentOf(l);
    let color = SAMPLE_COLORS[(l.n - 1) % SAMPLE_COLORS.length];
    if (l === backdrop) color = BACKDROP;
    else if (isFace(l)) color = SKIN;
    else if (d === 1) {
      if (holds(l)) color = WHITE; // eye
      else if (p && l.radius < 0.25 * p.radius) color = CHEEK;
    } else if (d >= 2) color = d % 2 === 0 ? DARK : WHITE; // pupil, then the glint in it, and so on inwards
    fills[l.regionId] = color;
  }
  return fills;
}

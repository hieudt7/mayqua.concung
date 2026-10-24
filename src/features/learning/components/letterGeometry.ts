import { assetManifest } from '@/shared/lib/assets';
import { viLetter, type ViMark } from '../content/viLetters';

export interface MarkPath {
  d: string;
  /** stroke width in glyph units */
  width: number;
  color: 'outline' | 'fill';
}
export interface LetterGeometry {
  base: string;
  src: string;
  viewBox: [number, number, number, number];
  /** Extent of the base glyph inside the viewBox. */
  glyph: { x: number; y: number; w: number; h: number };
  marks: MarkPath[];
  outlineColor: string;
  fillColor: string;
}

type BaseInfo = { colored: string; w: number; h: number; outlineColor: string; fillColor: string };
const bases = assetManifest.letters as unknown as Record<string, BaseInfo>;

/** Diacritic geometry in the base glyph's own coordinate system (origin top-left of the glyph). */
function markShapes(mark: ViMark, w: number, h: number): { paths: string[]; pad: { top: number; left: number; right: number } } {
  const cx = w / 2;
  switch (mark) {
    case 'circumflex':
      return { paths: [`M${cx - 0.2 * w} ${-0.07 * h} L${cx} ${-0.25 * h} L${cx + 0.2 * w} ${-0.07 * h}`], pad: { top: 0.32 * h, left: 0, right: 0 } };
    case 'breve':
      return { paths: [`M${cx - 0.2 * w} ${-0.24 * h} Q${cx} ${-0.02 * h} ${cx + 0.2 * w} ${-0.24 * h}`], pad: { top: 0.32 * h, left: 0, right: 0 } };
    case 'horn':
      return { paths: [`M${0.8 * w} ${0.1 * h} Q${1.0 * w} ${-0.04 * h} ${1.1 * w} ${0.16 * h}`], pad: { top: 0.1 * h, left: 0, right: 0.18 * w } };
    case 'stroke':
      return { paths: [`M${-0.14 * w} ${0.42 * h} L${0.5 * w} ${0.42 * h}`], pad: { top: 0, left: 0.18 * w, right: 0 } };
  }
}

export function letterGeometry(upper: string): LetterGeometry {
  const meta = viLetter(upper);
  const base = bases[meta.base];
  if (!base) throw new Error(`No base glyph for ${upper}`);
  const { w, h } = base;
  if (!meta.mark) {
    return { base: meta.base, src: base.colored, viewBox: [0, 0, w, h], glyph: { x: 0, y: 0, w, h }, marks: [], outlineColor: base.outlineColor, fillColor: base.fillColor };
  }
  const { paths, pad } = markShapes(meta.mark, w, h);
  const thick = meta.mark === 'stroke' ? 0.075 * w : 0.1 * w;
  const marks: MarkPath[] = paths.flatMap((d) => [
    { d, width: thick, color: 'outline' as const },
    { d, width: thick * 0.55, color: 'fill' as const },
  ]);
  return {
    base: meta.base,
    src: base.colored,
    viewBox: [-pad.left, -pad.top, w + pad.left + pad.right, h + pad.top],
    glyph: { x: 0, y: 0, w, h },
    marks,
    outlineColor: base.outlineColor,
    fillColor: base.fillColor,
  };
}

import type { ArtDocument, ArtState, PaintStroke, Sticker } from './types';

export const viewBoxOf = (d: ArtDocument): [number, number, number, number] => d.viewBox ?? [0, 0, d.width, d.height];
/** Canvas width / height. */
export const ratioOf = (d: ArtDocument) => { const v = viewBoxOf(d); return v[2] / v[3]; };
/** A stroke that belongs to no one region: the rubber, which rubs out wherever it passes (still clipped by each region). */
export const ERASE_ALL = '*';
export const emptyState = (): ArtState => ({ fills: {}, strokes: [], stickers: [] });
export const isEmpty = (s: ArtState) => Object.keys(s.fills).length === 0 && s.strokes.length === 0 && s.stickers.length === 0;

/** The colour a region currently shows underneath its brush strokes. */
export const baseColor = (doc: ArtDocument, s: ArtState, regionId: string): string => s.fills[regionId] ?? doc.regions.find((r) => r.id === regionId)?.initialColor ?? '#ffffff';

/** Tap fill: the whole region takes the colour; strokes in that region are replaced, other regions are untouched. */
export function fillRegion(s: ArtState, regionId: string, color: string): ArtState {
  return { ...s, fills: { ...s.fills, [regionId]: color }, strokes: s.strokes.filter((k) => k.regionId !== regionId) };
}

export const addStroke = (s: ArtState, stroke: PaintStroke): ArtState => ({ ...s, strokes: [...s.strokes, stroke] });

/** Eraser tap: the region goes back to its original colour (stickers stay). */
export function resetRegionPaint(s: ArtState, regionId: string): ArtState {
  const { [regionId]: _gone, ...fills } = s.fills;
  return { ...s, fills, strokes: s.strokes.filter((k) => k.regionId !== regionId) };
}

export const addSticker = (s: ArtState, st: Sticker): ArtState => ({ ...s, stickers: [...s.stickers, st] });
export const moveSticker = (s: ArtState, id: string, x: number, y: number): ArtState => ({ ...s, stickers: s.stickers.map((k) => (k.id === id ? { ...k, x, y } : k)) });
export const removeSticker = (s: ArtState, id: string): ArtState => ({ ...s, stickers: s.stickers.filter((k) => k.id !== id) });

/** Topmost sticker of a region within reach of a point (stickers are drawn in array order, last on top). */
export function stickerAt(s: ArtState, regionId: string, x: number, y: number): Sticker | undefined {
  return [...s.stickers].reverse().find((k) => k.regionId === regionId && Math.hypot(k.x - x, k.y - y) <= k.size * 0.7);
}

/** Squared-distance filter used while drawing: keeps the stroke light without visible corners. */
export const farEnough = (a: [number, number], b: [number, number], min = 3) => Math.hypot(a[0] - b[0], a[1] - b[1]) >= min;

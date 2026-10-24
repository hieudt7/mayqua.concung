import { describe, expect, it } from 'vitest';
import { addSticker, addStroke, baseColor, emptyState, fillRegion, moveSticker, removeSticker, resetRegionPaint, stickerAt } from './ops';
import { canRedo, canUndo, commit, createHistory, redo, undo } from './history';
import type { ArtDocument } from './types';

const doc: ArtDocument = {
  schemaVersion: 1, id: 'd', revision: 1, title: 'd', width: 100, height: 100, backgroundColor: '#fff', outline: [],
  regions: [{ id: 'a', d: 'M0 0H50V100H0Z', initialColor: '#eee', paintable: true, z: 1 }, { id: 'b', d: 'M50 0H100V100H50Z', initialColor: '#ddd', paintable: true, z: 2 }],
};
const stroke = (regionId: string) => ({ id: `s-${regionId}`, regionId, color: '#f00', width: 10, points: [[1, 1], [9, 9]] as [number, number][] });

describe('painting ops', () => {
  it('fill changes only the chosen region and replaces its strokes', () => {
    let s = addStroke(addStroke(emptyState(), stroke('a')), stroke('b'));
    s = fillRegion(s, 'a', '#0f0');
    expect(s.fills).toEqual({ a: '#0f0' });
    expect(s.strokes.map((k) => k.regionId)).toEqual(['b']);
    expect(baseColor(doc, s, 'a')).toBe('#0f0');
    expect(baseColor(doc, s, 'b')).toBe('#ddd');
  });
  it('eraser reset restores the base colour of one region only', () => {
    let s = fillRegion(fillRegion(emptyState(), 'a', '#0f0'), 'b', '#00f');
    s = addStroke(s, stroke('a'));
    s = resetRegionPaint(s, 'a');
    expect(s.fills).toEqual({ b: '#00f' });
    expect(s.strokes).toHaveLength(0);
  });
  it('stickers can be placed, found, moved and removed', () => {
    let s = addSticker(emptyState(), { id: 'k', regionId: 'a', glyph: '⭐', x: 20, y: 20, size: 20 });
    expect(stickerAt(s, 'a', 25, 22)?.id).toBe('k');
    expect(stickerAt(s, 'b', 25, 22)).toBeUndefined();
    s = moveSticker(s, 'k', 40, 40);
    expect(s.stickers[0]).toMatchObject({ x: 40, y: 40 });
    expect(removeSticker(s, 'k').stickers).toHaveLength(0);
  });
});

describe('history', () => {
  it('undo and redo walk through committed states', () => {
    let h = createHistory(emptyState());
    h = commit(h, fillRegion(h.present, 'a', '#111'));
    h = commit(h, fillRegion(h.present, 'b', '#222'));
    expect(canUndo(h) && !canRedo(h)).toBe(true);
    h = undo(h);
    expect(h.present.fills).toEqual({ a: '#111' });
    h = undo(h);
    expect(h.present.fills).toEqual({});
    expect(undo(h)).toBe(h);
    h = redo(redo(h));
    expect(h.present.fills).toEqual({ a: '#111', b: '#222' });
    h = undo(h);
    h = commit(h, fillRegion(h.present, 'b', '#333'));
    expect(canRedo(h)).toBe(false); // a new action drops the redo branch
  });
});

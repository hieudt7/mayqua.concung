import { letterGeometry } from './letterGeometry';
import { VI_LETTERS } from '../content/viLetters';

describe('letterGeometry', () => {
  it('resolves a base glyph for all 29 Vietnamese letters', () => {
    for (const l of VI_LETTERS) {
      const g = letterGeometry(l.upper);
      expect(g.src).toMatch(/\/assets\/letters\/colored\/[A-Z]\.svg$/);
      expect(g.viewBox[2]).toBeGreaterThan(0);
      expect(g.viewBox[3]).toBeGreaterThan(0);
      expect(g.marks.length > 0).toBe(l.mark !== null);
    }
  });
  it('extends the viewBox upward for circumflex/breve and sideways for horn/stroke so marks are not clipped', () => {
    expect(letterGeometry('Â').viewBox[1]).toBeLessThan(0);
    expect(letterGeometry('Ă').viewBox[1]).toBeLessThan(0);
    const horn = letterGeometry('Ư');
    expect(horn.viewBox[2]).toBeGreaterThan(horn.glyph.w);
    expect(letterGeometry('Đ').viewBox[0]).toBeLessThan(0);
  });
  it('leaves unmarked letters untouched', () => {
    const a = letterGeometry('A');
    expect(a.viewBox[0]).toBe(0);
    expect(a.viewBox[1]).toBe(0);
  });
});

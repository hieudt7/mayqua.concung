import { describe, expect, it } from 'vitest';
import { ERASER_TIP, PENCIL_TIP, eraserDataUri, eraserSvg, pencilDataUri, pencilSvg } from './pencilCursor';

describe('held tool pictures', () => {
  it('draws the pencil in the chosen colour', () => {
    expect(pencilSvg('#e84aa8')).toContain('#e84aa8');
    expect(pencilSvg('#3fb4f5')).not.toContain('#e84aa8');
  });
  it('are SVG data URIs, with their working point inside the picture', () => {
    expect(pencilDataUri('#e84aa8')).toMatch(/^data:image\/svg\+xml,/);
    expect(eraserDataUri()).toMatch(/^data:image\/svg\+xml,/);
    expect(eraserSvg()).toContain('<svg');
    for (const t of [PENCIL_TIP, ERASER_TIP]) {
      expect(t.x).toBeGreaterThan(0);
      expect(t.x).toBeLessThan(t.size);
      expect(t.y).toBeLessThan(t.size);
    }
  });
});

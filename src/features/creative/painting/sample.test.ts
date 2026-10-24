import { describe, expect, it } from 'vitest';
import type { NumberLabel } from './numbering';
import { sampleFills } from './sample';

const label = (regionId: string, n: number, radius: number, extra: Partial<NumberLabel> = {}): NumberLabel => ({ regionId, n, x: 0, y: 0, size: 10, radius, edge: false, ...extra });

describe('sampleFills', () => {
  it('gives the roomiest region at the picture edge the pale backdrop colour, even if an inner region is bigger', () => {
    const fills = sampleFills([label('bg', 1, 200, { edge: true }), label('big', 3, 300, { parent: 'bg' })]);
    expect(fills.bg).toBe('#e3f4ff');
    expect(fills.big).not.toBe('#e3f4ff');
  });
  it('colours a character: skin face, white eyes, dark pupils, white glints, pink cheeks', () => {
    const fills = sampleFills([
      label('bg', 1, 300, { edge: true }),
      label('face', 2, 100, { parent: 'bg' }),
      label('eye-l', 3, 20, { parent: 'face' }), label('eye-r', 3, 20, { parent: 'face' }),
      label('pupil-l', 4, 12, { parent: 'eye-l' }), label('pupil-r', 4, 12, { parent: 'eye-r' }),
      label('glint-l', 5, 4, { parent: 'pupil-l' }),
      label('cheek', 6, 10, { parent: 'face' }),
    ]);
    expect(fills.face).toBe('#ffe3cf');
    expect(fills['eye-l']).toBe('#ffffff');
    expect(fills['pupil-l']).toBe('#3b2a35');
    expect(fills['glint-l']).toBe('#ffffff');
    expect(fills.cheek).toBe('#ff9aa2');
  });
  it('gives things lying on the backdrop a pastel by number, different for different numbers', () => {
    const fills = sampleFills([label('bg', 1, 300, { edge: true }), label('a', 1, 40, { parent: 'bg' }), label('b', 2, 30, { parent: 'bg' })]);
    expect(fills.a).not.toBe(fills.b);
  });
  it('is empty when nothing is numbered (no canvas): the picture just has no derived sample', () => {
    expect(sampleFills([])).toEqual({});
  });
});

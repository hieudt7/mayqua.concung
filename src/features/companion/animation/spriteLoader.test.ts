import { framePosition } from './spriteLoader';

describe('framePosition', () => {
  it('advances through frames and blends towards the next', () => {
    expect(framePosition(0, 10, 8)).toEqual({ index: 0, blend: 0 });
    const a = framePosition(0.25, 10, 8);
    expect(a.index).toBe(2);
    expect(a.blend).toBeCloseTo(0.5);
  });
  it('wraps around the loop and handles negative time', () => {
    expect(framePosition(0.8, 10, 8).index).toBe(0);
    expect(framePosition(-0.1, 10, 8).index).toBe(7);
  });
});

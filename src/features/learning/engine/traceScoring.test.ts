import { effectiveCoverage, scoreTrace, type Point } from './traceScoring';

// 40×40 grid, letter = a vertical bar x∈[18,22), y∈[5,35)
const GW = 40, GH = 40;
const mask = new Uint8Array(GW * GH);
for (let y = 5; y < 35; y++) for (let x = 18; x < 22; x++) mask[y * GW + x] = 1;
const line = (x: number, y0: number, y1: number): Point[] => Array.from({ length: 31 }, (_, i) => ({ x, y: y0 + ((y1 - y0) * i) / 30 }));

describe('scoreTrace', () => {
  it('scores a full trace along the letter as ~full coverage with little spill', () => {
    const s = scoreTrace(mask, GW, GH, [line(19.5, 5, 35)], 2.5);
    expect(s.coverage).toBeGreaterThan(0.9);
    expect(s.spill).toBeLessThan(0.9);
    expect(effectiveCoverage(s)).toBeGreaterThan(0.9);
  });
  it('scores half a trace as ~half coverage', () => {
    const s = scoreTrace(mask, GW, GH, [line(19.5, 5, 20)], 2.5);
    expect(s.coverage).toBeGreaterThan(0.4);
    expect(s.coverage).toBeLessThan(0.7);
  });
  it('scores nothing for no strokes or strokes far away', () => {
    expect(scoreTrace(mask, GW, GH, [], 2.5).coverage).toBe(0);
    expect(scoreTrace(mask, GW, GH, [line(3, 5, 35)], 2.5).coverage).toBe(0);
  });
  it('rejects scribbling over the whole canvas', () => {
    const scribble: Point[][] = Array.from({ length: 20 }, (_, i) => [{ x: 0, y: i * 2 }, { x: 39, y: i * 2 }]);
    const s = scoreTrace(mask, GW, GH, scribble, 3);
    expect(s.coverage).toBeGreaterThan(0.9);
    expect(effectiveCoverage(s)).toBe(0);
  });
});

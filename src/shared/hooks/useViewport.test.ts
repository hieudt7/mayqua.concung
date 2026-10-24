import { computeViewport } from './useViewport';

describe('computeViewport', () => {
  it('flags phones and short landscape screens', () => {
    expect(computeViewport(390, 844)).toMatchObject({ compact: true, short: false });
    expect(computeViewport(844, 390)).toMatchObject({ compact: true, short: true });
    expect(computeViewport(1180, 820)).toMatchObject({ compact: false, short: false });
  });
  it('keeps the unit within [0.6, 1] and larger screens never exceed 1', () => {
    expect(computeViewport(300, 300).unit).toBe(0.6);
    expect(computeViewport(1920, 1080).unit).toBe(1);
    const u = computeViewport(600, 500).unit;
    expect(u).toBeGreaterThanOrEqual(0.6);
    expect(u).toBeLessThanOrEqual(1);
  });
  it('shrinks with the scarcer axis', () => {
    expect(computeViewport(844, 390).unit).toBeLessThan(computeViewport(844, 700).unit);
  });
});

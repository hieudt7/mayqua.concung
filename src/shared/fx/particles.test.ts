import { particleSpecs } from './particles';

describe('particleSpecs', () => {
  const seq = (vals: number[]) => { let i = 0; return () => vals[i++ % vals.length]; };
  it('returns the requested number of particles within sane bounds', () => {
    const ps = particleSpecs(9);
    expect(ps).toHaveLength(9);
    for (const p of ps) {
      expect(Math.hypot(p.dx, p.dy + 40)).toBeGreaterThanOrEqual(70 - 1e-9);
      expect(Math.hypot(p.dx, p.dy + 40)).toBeLessThanOrEqual(160 + 1e-9);
      expect(p.size).toBeGreaterThanOrEqual(22);
      expect(p.size).toBeLessThanOrEqual(40);
      expect(p.delay).toBeLessThan(90);
    }
  });
  it('spreads angles around the full circle (not clustered)', () => {
    const ps = particleSpecs(8, seq([0, 0.5, 0, 0, 0]));
    const quadrants = new Set(ps.map((p) => `${Math.sign(Math.round(p.dx))}${Math.sign(Math.round(p.dy + 40))}`));
    expect(quadrants.size).toBeGreaterThanOrEqual(4);
  });
  it('is deterministic for a fixed random source', () => {
    expect(particleSpecs(5, seq([0.2, 0.4, 0.6]))).toEqual(particleSpecs(5, seq([0.2, 0.4, 0.6])));
  });
});

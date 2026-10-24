export interface ParticleSpec {
  dx: number;
  dy: number;
  rotate: number;
  size: number;
  delay: number;
}

/**
 * Burst trajectories: evenly spread angles with jitter, an upward bias (so stars pop up before gravity pulls them
 * down) and a small stagger. `rand` is injectable so the geometry is testable.
 */
export function particleSpecs(count: number, rand: () => number = Math.random): ParticleSpec[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = ((i + rand() * 0.6) / count) * Math.PI * 2;
    const dist = 70 + rand() * 90;
    return {
      dx: Math.cos(angle) * dist,
      dy: Math.sin(angle) * dist - 40,
      rotate: (rand() - 0.5) * 360,
      size: 22 + rand() * 18,
      delay: Math.floor(rand() * 90),
    };
  });
}

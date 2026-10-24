import { useEffect, useState } from 'react';

export interface ViewportInfo {
  w: number;
  h: number;
  /** Phone-sized on either axis (shorter side < 600px). */
  compact: boolean;
  /** Landscape with little height (phone held sideways): vertical space is the scarce resource. */
  short: boolean;
  /** Content scale for game graphics in [0.6, 1]: shrinks glyphs/tiles on small screens, never touch targets. */
  unit: number;
}

export function computeViewport(w: number, h: number): ViewportInfo {
  const unit = Math.min(1, Math.max(0.6, Math.min(w / 760, h / 680)));
  return { w, h, compact: Math.min(w, h) < 600, short: h < 520 && w > h, unit };
}

const read = () => computeViewport(typeof window === 'undefined' ? 1024 : window.innerWidth, typeof window === 'undefined' ? 768 : window.innerHeight);

/** Window size with derived layout flags; updates on resize/rotation (rAF-throttled). */
export function useViewport(): ViewportInfo {
  const [v, setV] = useState(read);
  useEffect(() => {
    let raf = 0;
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setV(read()));
    };
    window.addEventListener('resize', on);
    window.addEventListener('orientationchange', on);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('resize', on);
      window.removeEventListener('orientationchange', on);
    };
  }, []);
  return v;
}

import { useEffect, useRef } from 'react';
import { MASCOT_NAMES, type MascotId, type SpriteState } from '@/shared/lib/assets';
import { framePosition, loadSprite, preloadMascot } from '../animation/spriteLoader';
import fit from '../animation/mascotFit.json';

/** Placement of every frame on the 512 stage: one size and one ground line for all poses and both mascots (scripts/mascot-fit.py). */
const FIT = fit as Record<string, Record<string, { x: number; y: number; s: number }[]>>;
const STAGE = 512;

interface Props {
  mascot: MascotId;
  sprite?: SpriteState;
  size?: number;
  talking?: boolean;
  listening?: boolean;
  /** Frames per second of the kit sequence (whole frames, no blending). */
  fps?: number;
  label?: string;
}

const reducedMotion = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

/**
 * Draws the kit's PNG sequence on a canvas with requestAnimationFrame: frames are preloaded and decoded (no flicker on
 * pose change), time-based (steady speed on any display) and drawn frame by frame at a steady rate.
 * The previous pose stays on screen until the next one is ready. Paused while the tab is hidden.
 */
export function Mascot({ mascot, sprite = 'idle', size = 260, talking: _talking = false, listening = false, fps = 10, label }: Props) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const frames = useRef<HTMLImageElement[] | null>(null);
  const t0 = useRef(0);

  useEffect(() => {
    void preloadMascot(mascot);
  }, [mascot]);

  useEffect(() => {
    let alive = true;
    let raf = 0;
    const c = canvas.current!;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = Math.round(size * dpr);
    c.height = Math.round(size * dpr);
    const ctx = c.getContext('2d')!;
    const still = reducedMotion();

    // One whole frame at a time, redrawn only when the frame changes: blending neighbouring frames ghosts the outline
    // (double ears and whiskers) because the poses differ too much between key frames.
    let shown = -1;
    const draw = (now: number) => {
      const f = frames.current;
      if (!f?.length) return;
      const { index } = still ? { index: 0 } : framePosition((now - t0.current) / 1000, fps, f.length);
      if (index === shown) return;
      shown = index;
      ctx.clearRect(0, 0, c.width, c.height);
      const p = FIT[mascot]?.[sprite]?.[index];
      const k = c.width / STAGE;
      if (p) ctx.drawImage(f[index], p.x * k, p.y * k, STAGE * p.s * k, STAGE * p.s * k);
      else ctx.drawImage(f[index], 0, 0, c.width, c.height);
    };
    const tick = (now: number) => {
      if (!alive) return;
      if (!document.hidden) draw(now);
      if (!still) raf = requestAnimationFrame(tick);
    };

    loadSprite(mascot, sprite)
      .then((imgs) => {
        if (!alive) return;
        shown = -1;
        frames.current = imgs; // swap only once decoded: the old pose stays visible meanwhile
        t0.current = performance.now();
        raf = requestAnimationFrame(tick);
      })
      .catch(() => {
        /* missing frames: leave the canvas as is */
      });
    return () => {
      alive = false;
      cancelAnimationFrame(raf);
    };
  }, [mascot, sprite, size, fps]);

  return (
    <div
      role="img"
      aria-label={label ?? MASCOT_NAMES[mascot]}
      style={{ width: size, height: size, position: 'relative', flex: '0 0 auto' }}
    >
      {listening && <div style={{ position: 'absolute', inset: -8, borderRadius: '50%', border: '6px solid var(--pink)', animation: 'pop 0.8s ease-in-out infinite alternate', opacity: 0.8 }} />}
      <canvas ref={canvas} width={size} height={size} style={{ width: '100%', height: '100%' }} aria-hidden />
    </div>
  );
}

import { uiSrc } from '@/shared/lib/assets';
import { particleSpecs } from './particles';

/**
 * Celebration / feedback effects drawn with the Web Animations API on a fixed, click-through layer, using the CraftPix
 * effect assets (shine, sparkles, confetti, stars). Everything is transform/opacity only (GPU friendly), cleans itself up,
 * and is skipped entirely for users who prefer reduced motion.
 */
const reduced = () => typeof window !== 'undefined' && !!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

let layer: HTMLDivElement | null = null;
function getLayer(): HTMLDivElement {
  if (!layer || !layer.isConnected) {
    layer = document.createElement('div');
    layer.setAttribute('aria-hidden', 'true');
    Object.assign(layer.style, { position: 'fixed', inset: '0', pointerEvents: 'none', zIndex: '60', overflow: 'hidden' });
    document.body.appendChild(layer);
  }
  return layer;
}

function sprite(src: string, w: number, h: number, cx: number, cy: number): HTMLImageElement {
  const el = document.createElement('img');
  el.src = src;
  el.draggable = false;
  el.alt = '';
  Object.assign(el.style, { position: 'absolute', left: `${cx - w / 2}px`, top: `${cy - h / 2}px`, width: `${w}px`, height: `${h}px`, willChange: 'transform, opacity', opacity: '0' });
  getLayer().appendChild(el);
  return el;
}

function play(el: HTMLElement, keyframes: Keyframe[], options: KeyframeAnimationOptions): Promise<void> {
  if (!el.animate) {
    el.remove();
    return Promise.resolve();
  }
  const a = el.animate(keyframes, { fill: 'forwards', ...options });
  return a.finished.then(() => undefined, () => undefined).then(() => el.remove());
}

export const centerOf = (el: Element): { x: number; y: number } => {
  const r = el.getBoundingClientRect();
  return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
};

/** Star burst + glow + sparkles at a point (e.g. the tile the child just tapped). */
export function celebrateAt(x: number, y: number): void {
  if (reduced()) return;
  const shine = sprite(uiSrc('effects/shine'), 240, 240, x, y);
  void play(shine, [{ transform: 'scale(0.2)', opacity: 0 }, { transform: 'scale(1)', opacity: 0.95, offset: 0.35 }, { transform: 'scale(1.35)', opacity: 0 }], { duration: 650, easing: 'cubic-bezier(.2,.8,.3,1)' });
  const sparkles = sprite(uiSrc('effects/sparkles'), 200, 130, x, y);
  void play(sparkles, [{ transform: 'scale(0.6)', opacity: 0 }, { transform: 'scale(1.05)', opacity: 1, offset: 0.3 }, { transform: 'scale(1.2)', opacity: 0 }], { duration: 800, delay: 60 });
  for (const p of particleSpecs(9)) {
    const star = sprite(uiSrc('rewards/gold-star'), p.size, p.size, x, y);
    void play(
      star,
      [
        { transform: 'translate(0,0) scale(0.2) rotate(0deg)', opacity: 1 },
        { transform: `translate(${p.dx}px, ${p.dy}px) scale(1) rotate(${p.rotate}deg)`, opacity: 1, offset: 0.55 },
        { transform: `translate(${p.dx * 1.15}px, ${p.dy + 110}px) scale(0.7) rotate(${p.rotate * 1.4}deg)`, opacity: 0 },
      ],
      { duration: 950, delay: p.delay, easing: 'cubic-bezier(.2,.7,.3,1)' },
    );
  }
}

/** Two layers of the kit's confetti sheet falling across the whole screen. */
export function confettiRain(): void {
  if (reduced()) return;
  const W = window.innerWidth;
  const H = window.innerHeight;
  [[0, 2400, 1], [-W * 0.25, 3000, 0.9], [W * 0.3, 2800, 0.8]].forEach(([shift, dur, op], i) => {
    const w = Math.max(W * 1.2, 700);
    const h = w * (233.96 / 444.42);
    const el = sprite(uiSrc('effects/confetti'), w, h, W / 2 + shift, 0);
    el.style.top = `${-h}px`;
    void play(el, [{ transform: 'translateY(0)', opacity: 0 }, { opacity: op, offset: 0.12 }, { transform: `translateY(${H + h * 1.4}px)`, opacity: op, offset: 0.85 }, { transform: `translateY(${H + h * 1.6}px)`, opacity: 0 }], { duration: dur, delay: i * 220, easing: 'linear' });
  });
}

/** Stars fly from a point to the coin badge, which then bumps; a "+N" floats up from the start. */
export function flyCoins(x: number, y: number, amount: number): void {
  if (reduced() || amount <= 0) return;
  const target = document.getElementById('coin-badge');
  const label = document.createElement('div');
  label.textContent = `+${amount}`;
  Object.assign(label.style, { position: 'absolute', left: `${x}px`, top: `${y}px`, transform: 'translate(-50%, -50%)', fontWeight: '800', fontSize: '34px', color: '#f5b942', textShadow: '0 3px 0 #fff, 0 0 12px #fff', opacity: '0', fontFamily: 'inherit' });
  getLayer().appendChild(label);
  void play(label, [{ transform: 'translate(-50%, -30%) scale(0.5)', opacity: 0 }, { transform: 'translate(-50%, -140%) scale(1.15)', opacity: 1, offset: 0.35 }, { transform: 'translate(-50%, -190%) scale(1)', opacity: 0 }], { duration: 1000, easing: 'ease-out' });
  if (!target) return;
  const t = centerOf(target);
  const n = Math.min(6, Math.max(2, Math.ceil(amount / 2)));
  const FLY = 750;
  for (let i = 0; i < n; i++) {
    const star = sprite(uiSrc('rewards/gold-star'), 28, 28, x, y);
    const mid = { dx: (t.x - x) * 0.45 + (i - n / 2) * 18, dy: Math.min(t.y - y, 0) * 0.3 - 60 - i * 6 };
    void play(star, [{ transform: 'translate(0,0) scale(0.4)', opacity: 0 }, { transform: `translate(${mid.dx}px, ${mid.dy}px) scale(1.1)`, opacity: 1, offset: 0.4 }, { transform: `translate(${t.x - x}px, ${t.y - y}px) scale(0.5)`, opacity: 1, offset: 0.95 }, { transform: `translate(${t.x - x}px, ${t.y - y}px) scale(0.3)`, opacity: 0 }], { duration: FLY, delay: 250 + i * 70, easing: 'cubic-bezier(.45,0,.55,1)' });
  }
  target.animate?.([{ transform: 'scale(1)' }, { transform: 'scale(1.3)' }, { transform: 'scale(0.96)' }, { transform: 'scale(1)' }], { duration: 420, delay: 250 + FLY - 80 + n * 70, easing: 'ease-out' });
}

/** A short horizontal shake: "not quite" feedback that is gentle, never harsh. */
export function shake(el: HTMLElement): void {
  if (reduced() || !el.animate) return;
  el.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-10px)' }, { transform: 'translateX(9px)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(4px)' }, { transform: 'translateX(0)' }], { duration: 420, easing: 'ease-in-out' });
}

/** Expanding ring around an element (green = right, pink = try again) plus a little pop on the element itself. */
export function ring(el: HTMLElement, kind: 'good' | 'bad'): void {
  if (reduced()) return;
  const r = el.getBoundingClientRect();
  const box = document.createElement('div');
  const radius = getComputedStyle(el).borderRadius || '28px';
  Object.assign(box.style, { position: 'absolute', left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px`, borderRadius: radius, border: `7px solid ${kind === 'good' ? '#5cc2a3' : '#f27fa8'}`, boxSizing: 'border-box', opacity: '0' });
  getLayer().appendChild(box);
  void play(box, [{ transform: 'scale(1)', opacity: 0.95 }, { transform: 'scale(1.28)', opacity: 0 }], { duration: 650, easing: 'ease-out' });
  if (kind === 'good') el.animate?.([{ transform: 'scale(1)' }, { transform: 'scale(1.14)' }, { transform: 'scale(0.97)' }, { transform: 'scale(1)' }], { duration: 480, easing: 'cubic-bezier(.3,1.6,.5,1)' });
}

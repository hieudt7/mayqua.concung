import type { CSSProperties } from 'react';
import manifest from './uiManifest.json';

/** Cut-outs of the designer's asset sheet (scripts/statue-ui/cut.py). `k` = stage pixels per sheet pixel. */
type Entry = { pw: number; ph: number; ox: number; oy: number; x: number; y: number; sprite?: 'ui' | 'pack'; shape?: 'circle' | 'rrect'; r?: number };
const SHEET_W = 1536;
const SHEET_H = 1024;
export const M = manifest as Record<string, Entry>;
export const uiSrc = (name: string) => `/assets/statue-ui/${name}.png`;

export function Ui({ n, k = 1.5, style, alt = '' }: { n: string; k?: number; style?: CSSProperties; alt?: string }) {
  const m = M[n];
  if (m.sprite) {
    // a circle / rounded rectangle of the sheet, shown through CSS: no cut-out image is needed
    return (
      <div role={alt ? 'img' : undefined} aria-label={alt || undefined} aria-hidden={alt ? undefined : true} style={{ width: m.pw * k, height: m.ph * k, flex: '0 0 auto', pointerEvents: 'none', backgroundImage: `url(/assets/statue-ui/sheet-${m.sprite}.webp)`, backgroundSize: `${SHEET_W * k}px ${SHEET_H * k}px`, backgroundPosition: `${-m.x * k}px ${-m.y * k}px`, backgroundRepeat: 'no-repeat', borderRadius: m.shape === 'circle' ? '50%' : (m.r ?? 0) * k, ...style }} />
    );
  }
  return <img src={uiSrc(n)} alt={alt} width={m.pw * k} height={m.ph * k} draggable={false} style={{ display: 'block', pointerEvents: 'none', flex: '0 0 auto', ...style }} />;
}
/** Sheet asset scaled to a target width (stage px). */
export function UiFit({ n, w, style }: { n: string; w: number; style?: CSSProperties }) {
  return <Ui n={n} k={w / M[n].pw} style={style} />;
}
export const fitK = (n: string, w: number) => w / M[n].pw;

export const uiW = (n: string, k = 1.5) => M[n].pw * k;
export const uiH = (n: string, k = 1.5) => M[n].ph * k;

/** Paint bottle with a cute face on its label (the concept's bottles are not in the sheet, so they are drawn). */
export function Bottle({ color, size = 130 }: { color: string; size?: number }) {
  const INK = '#5b3a2e';
  return (
    <svg width={size} height={size * 1.4} viewBox="0 0 80 112" aria-hidden>
      <rect x="22" y="2" width="36" height="22" rx="7" fill={color} stroke={INK} strokeWidth="3" />
      <rect x="26" y="22" width="28" height="12" fill="#f4ece2" stroke={INK} strokeWidth="3" />
      <path d="M14 42Q14 34 24 34H56Q66 34 66 42V96Q66 108 54 108H26Q14 108 14 96Z" fill={color} stroke={INK} strokeWidth="3" />
      <path d="M20 48V94" stroke="#fff" strokeWidth="5" strokeLinecap="round" opacity=".45" />
      <circle cx="40" cy="74" r="19" fill="#fff8ef" stroke={INK} strokeWidth="2.5" />
      <circle cx="33" cy="71" r="2.8" fill={INK} /><circle cx="47" cy="71" r="2.8" fill={INK} />
      <path d="M34 79Q40 85 46 79" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
      <circle cx="29" cy="78" r="3" fill="#ff9db5" opacity=".7" /><circle cx="51" cy="78" r="3" fill="#ff9db5" opacity=".7" />
    </svg>
  );
}

/** "Drag to turn": hand with curved arrows, shown beside the statue. */
export function TurnHint() {
  return (
    <svg width="150" height="190" viewBox="0 0 100 126" aria-hidden>
      <path d="M22 40Q40 12 70 30" fill="none" stroke="#6b5148" strokeWidth="4" strokeLinecap="round" strokeDasharray="1 9" />
      <path d="M70 30l-12-2M70 30l-4 11" stroke="#6b5148" strokeWidth="4" strokeLinecap="round" />
      <g transform="translate(26 50)">
        <path d="M18 8Q18 0 24 0Q30 0 30 8V24L36 22Q42 20 43 26L44 40Q44 56 34 62H20Q10 56 8 44L2 30Q0 24 6 24L14 32Z" fill="#fff" stroke="#6b5148" strokeWidth="3" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

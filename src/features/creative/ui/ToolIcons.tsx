import type { ReactNode } from 'react';

const INK = '#3b2a35';

/** Paintbrush whose bristles show the colour the child picked. */
export function BrushIcon({ color, size = 40 }: { color: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <g transform="rotate(-40 32 34)">
        <rect x="28" y="32" width="8" height="30" rx="4" fill="#d9a76f" stroke={INK} strokeWidth="2.5" />
        <rect x="26.5" y="23" width="11" height="11" rx="2" fill="#c3ccd6" stroke={INK} strokeWidth="2.5" />
        <path d="M26.5 24Q27 6 32 2Q37 6 37.5 24Z" fill={color} stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      </g>
    </svg>
  );
}

/** Paint pot with the picked colour on top (for tap-to-fill). */
export function BucketIcon({ color, size = 40 }: { color: string; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <path d="M14 26L18 56Q32 62 46 56L50 26Z" fill="#dfe6ee" stroke={INK} strokeWidth="2.5" strokeLinejoin="round" />
      <ellipse cx="32" cy="26" rx="18" ry="7" fill={color} stroke={INK} strokeWidth="2.5" />
      <path d="M22 28Q22 40 25 42Q28 40 28 30" fill={color} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
      <path d="M16 24Q32 -2 48 24" fill="none" stroke={INK} strokeWidth="2.5" strokeLinecap="round" />
    </svg>
  );
}

export function EraserIcon({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <g transform="rotate(-35 32 32)">
        <rect x="10" y="22" width="44" height="22" rx="6" fill="#ff9fc0" stroke={INK} strokeWidth="2.5" />
        <rect x="10" y="22" width="16" height="22" rx="6" fill="#9ad0ff" stroke={INK} strokeWidth="2.5" />
      </g>
    </svg>
  );
}

/** Circular arrow: wipe the picture and start again. */
export function ResetIcon({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 64 64" aria-hidden>
      <circle cx="32" cy="32" r="26" fill="#ffd6e6" stroke={INK} strokeWidth="2.5" />
      <path d="M44 24A15 15 0 1 0 47 34" fill="none" stroke={INK} strokeWidth="5" strokeLinecap="round" />
      <path d="M46 12L45 26L31 24Z" fill={INK} stroke={INK} strokeWidth="2" strokeLinejoin="round" />
    </svg>
  );
}

/** What the child is "holding" right now, in the chosen colour (sits at the start of the tool row). */
export function Holding({ children, name, color }: { children: ReactNode; name: string; color?: string }) {
  return (
    <div key={(color ?? '') + name} className="pop" role="status" aria-label={`Đang cầm ${name}`} style={{ display: 'flex', alignItems: 'center', gap: 6, padding: '4px 12px 4px 6px', borderRadius: 999, background: '#fff8fb', border: '3px solid #ffd0e2', flex: '0 0 auto' }}>
      {children}
      {color && <span aria-hidden style={{ width: 18, height: 18, borderRadius: '50%', background: color, border: `3px solid ${INK}`, boxSizing: 'border-box' }} />}
    </div>
  );
}

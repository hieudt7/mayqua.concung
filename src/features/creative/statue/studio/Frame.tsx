import { useEffect, useRef, type CSSProperties, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { useViewport } from '@/shared/hooks/useViewport';
import { Ui, UiFit, uiH, uiW } from './art';
import { D, DH, DW, abs } from './design';

/** The cosy workshop the design is set in (the concept's photo-like background is not in the kit, so it is drawn with soft gradients). */
const WORKSHOP: CSSProperties = {
  background: [
    'radial-gradient(circle at 12% 28%, rgba(176,222,255,.95) 0 9%, transparent 22%)',
    'radial-gradient(circle at 90% 20%, rgba(255,206,224,.9) 0 7%, transparent 18%)',
    'radial-gradient(circle at 8% 78%, rgba(160,214,150,.85) 0 7%, transparent 17%)',
    'radial-gradient(circle at 94% 70%, rgba(255,214,150,.85) 0 8%, transparent 20%)',
    'radial-gradient(circle at 50% 88%, rgba(222,170,120,.75) 0 14%, transparent 34%)',
    'linear-gradient(180deg, #ffe6d2 0%, #ffd9d6 55%, #f9cfae 100%)',
  ].join(', '),
};

/** Scales the 1536×1088 design to the screen (letterboxed on the workshop background). */
export function DesignFrame({ children, overlay, scene = 1 }: { /** Which workshop picture is behind the screens (1–3). */ scene?: 1 | 2 | 3; children: ReactNode; /** Rendered outside the scaled box (dialogs must not sit inside a transformed parent). */ overlay?: ReactNode }) {
  const vp = useViewport();
  const k = Math.min(vp.w / DW, vp.h / DH);
  const portraitPhone = vp.w < vp.h && Math.min(vp.w, vp.h) < 600;
  return (
    <div role="main" style={{ position: 'fixed', inset: 0, overflow: 'hidden', ...WORKSHOP, backgroundImage: `url(/assets/statue-bg/workshop-${scene}.webp), ${String(WORKSHOP.background)}`, backgroundSize: 'cover', backgroundPosition: 'center bottom' }}>
      <div style={{ position: 'absolute', left: (vp.w - DW * k) / 2, top: (vp.h - DH * k) / 2, width: DW, height: DH, transform: `scale(${k})`, transformOrigin: '0 0' }}>
        {children}
      </div>
      {overlay}
      {portraitPhone && (
        <div role="dialog" aria-label="Xoay ngang màn hình" style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,.55)', display: 'grid', placeItems: 'center', color: '#fff', textAlign: 'center', padding: 24, zIndex: 80 }}>
          <div><div style={{ fontSize: 64 }}>📱↻</div><p style={{ fontSize: 24, fontWeight: 800 }}>Bé xoay ngang màn hình để tô nhé!</p></div>
        </div>
      )}
    </div>
  );
}

export function HomeBtn({ to = '/games', label = 'Về trò chơi', x = 18, y = 15 }: { to?: string; label?: string; x?: number; y?: number }) {
  const nav = useNavigate();
  return (
    <button type="button" aria-label={label} onClick={() => nav(to)} style={{ ...D(x, y, 58, 58), background: 'none', border: 0, padding: 0, cursor: 'pointer' }}>
      <UiFit n="btn-home" w={116} />
    </button>
  );
}

/** The designer's title banner (bunny/bear face + title + subtitle are part of the image). */
export function TitlePill({ color }: { color: 'pink' | 'blue' }) {
  const n = color === 'pink' ? 'title-paint' : 'title-mix';
  return <div role="heading" aria-level={1} aria-label={color === 'pink' ? 'Tô Tượng 3D' : 'Pha màu nước'} style={color === 'pink' ? D(84, 2, 339, 93) : D(98, 2, 330, 90)}><UiFit n={n} w={color === 'pink' ? 678 : 660} /></div>;
}

/** Round sheet button (undo / camera / check…) centred on (cx, cy) in mock-up pixels, label below as in the design. */
export function TopBtn({ cx, cy = 42, size = 52, asset, label, onClick, disabled }: { cx: number; cy?: number; size?: number; asset: string; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick} style={{ ...D(cx - 40, cy - size / 2, 80, size + 30), background: 'none', border: 0, padding: 0, display: 'grid', justifyItems: 'center', alignContent: 'start', gap: 0, opacity: disabled ? 0.5 : 1, cursor: disabled ? 'default' : 'pointer' }}>
      <UiFit n={asset} w={size * 2} />
    </button>
  );
}

/** Sheet button that already has its label drawn in (Lưu vào album, Tô tượng khác, Pha màu tiếp, Rửa cọ…). */
export function ArtBtn({ n, x, y, k = 1.5, label, onClick, disabled, style }: { n: string; x: number; y: number; k?: number; label: string; onClick: () => void; disabled?: boolean; style?: CSSProperties }) {
  return (
    <button type="button" aria-label={label} disabled={disabled} onClick={onClick} style={{ ...abs(x, y, uiW(n, k), uiH(n, k)), background: 'none', border: 0, padding: 0, opacity: disabled ? 0.55 : 1, cursor: disabled ? 'default' : 'pointer', ...style }}>
      <Ui n={n} k={k} />
    </button>
  );
}

/** Pink pill with the small bunny face (for "Trở về tô tượng", which the sheet does not include). */
export function PillBtn({ x, y, w, h, children, onClick, size = 36 }: { x: number; y: number; w: number; h: number; children: ReactNode; onClick: () => void; size?: number }) {
  return (
    <button type="button" onClick={onClick} style={{ ...abs(x, y, w, h), borderRadius: 52, border: '6px solid #fff', background: 'linear-gradient(180deg,#ff9fc0,#ff6f9c)', boxShadow: '0 9px 0 #e0527f, 0 14px 22px rgba(120,50,70,.2)', color: '#fff', display: 'flex', alignItems: 'center', gap: 16, padding: '0 22px', fontWeight: 800, fontSize: size, lineHeight: 1.05, textShadow: '0 2px 0 rgba(0,0,0,.2)', cursor: 'pointer', textAlign: 'left' }}>
      <Ui n="mascot-small" k={0.95} />
      <span>{children}</span>
    </button>
  );
}

/** Gently pulsing decoration. */
export function Deco({ n, x, y, k = 1.4, delay = 0 }: { n: string; x: number; y: number; k?: number; delay?: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    ref.current?.animate([{ transform: 'scale(.88) rotate(-6deg)' }, { transform: 'scale(1.1) rotate(8deg)' }], { duration: 1600, delay, iterations: Infinity, direction: 'alternate', easing: 'ease-in-out' });
  }, [delay]);
  return <div ref={ref} aria-hidden style={abs(x, y)}><Ui n={n} k={k} /></div>;
}

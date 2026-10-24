import { useEffect, useRef, useState, type CSSProperties, type MutableRefObject, type RefObject } from 'react';
import { Mascot } from '@/features/companion/components/Mascot';
import { useCompanion } from '@/features/companion/CompanionProvider';
import { BRUSH_KINDS, PIGMENTS, brushColor, isEmpty, type BrushKind, type BrushState } from '../brush';
import type { StatuePart } from '../atlas';
import StatueCanvas, { type StatueHandle } from '../StatueCanvas';
import type { StatueDef } from '../statues';
import type { Patch, TexturePainter } from '../texturePainter';
import { Ui, UiFit } from './art';
import { EraserIcon } from '../../ui/ToolIcons';
import { D, abs } from './design';
import { HomeBtn, TitlePill } from './Frame';

export interface Pick {
  def: StatueDef;
  thumb: string | null;
}

export interface PaintScreenProps {
  def: StatueDef;
  parts: StatuePart[] | null;
  painter: TexturePainter;
  brushRef: MutableRefObject<BrushState>;
  brush: BrushState;
  onBrush: (b: BrushState) => void;
  onStroke: (patch: Patch | null, before: BrushState, after: BrushState) => void;
  onEmpty: () => void;
  handle: MutableRefObject<StatueHandle | null>;
  hasStrokes: boolean;
  canUndo: boolean;
  canRedo: boolean;
  undo: () => void;
  redo: () => void;
  askReset: () => void;
  finish: () => void;
  statues: Pick[];
  onPickStatue: (id: string) => void;
  snapshot: () => void;
  zoom: number;
  setZoom: (z: number) => void;
  pickColor: (hex: string, name: string) => void;
  setKind: (k: BrushKind) => void;
}

const KIT_BRUSH: Record<BrushKind, string> = { round: 'brush-round', flat: 'brush-flat', fine: 'brush-fine', dots: 'brush-angle', fan: 'brush-fan' };
/** Closest zoom: the head of any statue still fits. */
const MAX_ZOOM = 1.8;
const CREAM = 'linear-gradient(180deg, #fff9ee, #ffeccc)';
const WELL_X = [601, 661, 720];
const WELL_Y = [168, 232, 296];

const round = (x: number): CSSProperties => D(x, 14, 46, 46, { borderRadius: '50%', border: '4px solid #ffe2b8', background: 'linear-gradient(180deg,#fffaf0,#ffe8cc)', boxShadow: '0 5px 0 rgba(214,160,90,.5), 0 8px 12px rgba(110,60,30,.2)', padding: 0, display: 'grid', placeItems: 'center' });
const card = (extra: React.CSSProperties = {}): React.CSSProperties => ({ background: CREAM, border: '4px solid #f6d79c', borderRadius: 26, boxShadow: '0 6px 0 rgba(214,160,90,.35), 0 12px 20px rgba(110,60,30,.2)', ...extra });

/**
 * The painting brush follows the finger while it is down on the stage: tip at the touch point, handle leaning up and to
 * the right, a drop of the current colour at the tip. Positions are in stage pixels (the wrapper may be CSS-scaled).
 */
function BrushCursor({ host, kind, color, size, origin }: { host: RefObject<HTMLDivElement | null>; kind: BrushKind; color: string | null; size: { w: number; h: number }; /** Where the stage sits in the design (px): the brush is drawn on top of everything, not inside the clipped stage. */ origin: { x: number; y: number } }) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const live = useRef(false);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    const at = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      return { x: ((e.clientX - r.left) / r.width) * size.w, y: ((e.clientY - r.top) / r.height) * size.h };
    };
    const inside = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    };
    // the brush follows a mouse over the stage at all times and a finger while it is down
    const down = (e: PointerEvent) => { live.current = true; setPos(at(e)); };
    const move = (e: PointerEvent) => {
      if (live.current || (e.pointerType === 'mouse' && inside(e))) setPos(at(e));
      else if (e.pointerType === 'mouse') setPos(null);
    };
    const up = (e: PointerEvent) => { live.current = false; if (e.pointerType !== 'mouse') setPos(null); };
    el.addEventListener('pointerdown', down, true);
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    return () => {
      el.removeEventListener('pointerdown', down, true);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
    };
  }, [host, size.w, size.h]);
  if (!pos) return null;
  const H = 460;
  const W = H / 4;
  return (
    <div aria-hidden data-brush-cursor style={{ position: 'absolute', left: origin.x + pos.x - W / 2, top: origin.y + pos.y - H, width: W, height: H, transformOrigin: '50% 100%', transform: 'rotate(38deg)', pointerEvents: 'none', zIndex: 2147483000, filter: 'drop-shadow(0 8px 6px rgba(60,30,10,.35))' }}>
      <BigBrush kind={kind} color={color} />
    </div>
  );
}

const BRISTLES: Record<BrushKind, string> = {
  round: 'M31 322 Q31 362 50 398 Q69 362 69 322 Z',
  flat: 'M24 322 L27 384 Q50 394 73 384 L76 322 Z',
  fine: 'M39 322 Q43 366 50 399 Q57 366 61 322 Z',
  dots: 'M27 322 L29 392 L73 354 L73 322 Z',
  fan: 'M38 322 Q2 352 12 384 Q50 408 88 384 Q98 352 62 322 Z',
};

/** A vector paintbrush: wooden handle, silver ferrule, bristles dipped in the colour it carries (tip at the bottom). */
function BigBrush({ kind, color }: { kind: BrushKind; color: string | null }) {
  const id = `bb-${kind}`;
  return (
    <svg viewBox="0 0 100 400" width="100%" height="100%" aria-hidden style={{ overflow: 'visible' }}>
      <defs>
        <linearGradient id={`${id}-wood`} x1="0" x2="1"><stop offset="0" stopColor="#c27a38" /><stop offset=".45" stopColor="#f0b265" /><stop offset="1" stopColor="#b0642c" /></linearGradient>
        <linearGradient id={`${id}-metal`} x1="0" x2="1"><stop offset="0" stopColor="#8d9aa6" /><stop offset=".3" stopColor="#f4f8fb" /><stop offset=".6" stopColor="#b9c4cd" /><stop offset="1" stopColor="#7d8a96" /></linearGradient>
        <linearGradient id={`${id}-hair`} x1="0" y1="1" x2="0" y2="0">
          <stop offset="0" stopColor={color ?? '#b08050'} />
          <stop offset=".55" stopColor={color ?? '#a8764a'} />
          <stop offset="1" stopColor="#7a4c2c" />
        </linearGradient>
        <clipPath id={`${id}-clip`}><path d={BRISTLES[kind]} /></clipPath>
      </defs>
      <path d="M36 292 L30 4 Q50 -6 70 4 L64 292 Z" fill={`url(#${id}-wood)`} stroke="#8a4c1e" strokeWidth="1.5" />
      <rect x="31" y="282" width="38" height="46" rx="5" fill={`url(#${id}-metal)`} stroke="#6f7b87" strokeWidth="1.5" />
      <rect x="29" y="276" width="42" height="12" rx="4" fill={`url(#${id}-metal)`} stroke="#6f7b87" strokeWidth="1.5" />
      <path d={BRISTLES[kind]} fill={`url(#${id}-hair)`} stroke={color ? 'rgba(80,30,40,.55)' : '#6a4222'} strokeWidth="1.5" />
      <g clipPath={`url(#${id}-clip)`} stroke="rgba(255,255,255,.28)" strokeWidth="1.2" fill="none">
        {[-16, -8, 0, 8, 16].map((d) => <path key={d} d={`M${50 + d} 324 L${50 + d * 1.4} 400`} />)}
      </g>
    </svg>
  );
}

/** Screen 1 of the design: "Tô Tượng 3D". The whole statue is always in view (no zoom: little ones would not find it). */
export function PaintScreen(p: PaintScreenProps) {
  const { mascot, sprite: pose, state } = useCompanion();
  const [picked, setPicked] = useState<string | null>(null);
  const empty = isEmpty(p.brush);
  const color = brushColor(p.brush);
  const stageRef = useRef<HTMLDivElement>(null);
  const stage = { x: 195, y: 84, w: 360, h: 372 };

  return (
    <>
      {/* the wooden stand from the sheet; the statue is drawn over it */}
      <div aria-hidden style={D(230, 362, 292, 96, { pointerEvents: 'none' })}><UiFit n="prop-table" w={584} /></div>
      {/* the 3D stage sits under every control */}
      <div ref={stageRef} style={D(stage.x, stage.y, stage.w, stage.h, { overflow: 'hidden' })}>
        {p.parts && <StatueCanvas def={p.def} parts={p.parts} painter={p.painter} brushRef={p.brushRef} onBrush={p.onBrush} onStroke={p.onStroke} onEmpty={p.onEmpty} handle={p.handle} zoom={p.zoom} />}
      </div>

      <HomeBtn x={18} y={15} />

      {(
        <>
          <TitlePill color="pink" />
          {/* top-right row as in the mock: smaller / bigger, eraser, camera, Xong. Icons only (children cannot read yet). */}
          {([['Thu nhỏ', 438, -1], ['Phóng to', 490, 1]] as const).map(([label, x, dir]) => {
            const off = dir > 0 ? p.zoom >= MAX_ZOOM : p.zoom <= 1;
            return (
              <button key={label} type="button" aria-label={label} disabled={off} onClick={() => p.setZoom(Math.min(MAX_ZOOM, Math.max(1, +(p.zoom + dir * 0.4).toFixed(1))))} style={{ ...round(x), cursor: off ? 'default' : 'pointer', opacity: off ? 0.5 : 1 }}>
                <svg width="52" height="52" viewBox="0 0 64 64" aria-hidden>
                  <circle cx="27" cy="27" r="17" fill="#e9f6ff" stroke="#6b3f2a" strokeWidth="5" />
                  <path d="M40 40L55 55" stroke="#6b3f2a" strokeWidth="7" strokeLinecap="round" />
                  <path d="M19 27H35" stroke="#e9578a" strokeWidth="5" strokeLinecap="round" />
                  {dir > 0 && <path d="M27 19V35" stroke="#e9578a" strokeWidth="5" strokeLinecap="round" />}
                </svg>
              </button>
            );
          })}
          <button type="button" aria-label="Xóa hết" onClick={p.askReset} style={{ ...round(542), cursor: 'pointer' }}><EraserIcon size={54} /></button>
          <button type="button" aria-label="Chụp ảnh" onClick={p.snapshot} style={{ ...round(594), cursor: 'pointer' }}>
            <svg width="52" height="52" viewBox="0 0 24 24" aria-hidden fill="none" stroke="#2a8cf0" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M4 8h3l2-3h6l2 3h3v11H4z" fill="#e4f2ff" /><circle cx="12" cy="13.5" r="3.6" fill="#fff" /></svg>
          </button>
          <button type="button" aria-label="Xong" onClick={p.finish} style={D(646, 14, 104, 50, { border: '3px solid #fff', borderRadius: 30, background: 'linear-gradient(180deg,#ff8fb4,#f2487f)', boxShadow: '0 5px 0 #c8346a, 0 8px 14px rgba(120,40,70,.3)', color: '#fff', fontWeight: 800, fontSize: 30, display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 8, cursor: 'pointer', textShadow: '0 2px 0 rgba(0,0,0,.2)', padding: 0 })}>
            <svg width="38" height="38" viewBox="0 0 24 24" aria-hidden fill="none" stroke="#fff" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round"><path d="M5 12.5l5 5 9-11" /></svg>Xong
          </button>

          <div style={D(12, 100, 180, 332, card())}>
            <div style={{ textAlign: 'center', fontWeight: 800, fontSize: 34, color: '#5a2f1f', marginTop: 12 }}>Chọn tượng</div>
          </div>
          <div aria-hidden style={D(4, 92, 28, 28, { pointerEvents: 'none' })}><UiFit n="star-face" w={56} /></div>
          <div role="group" aria-label="Danh sách tượng" style={D(18, 142, 168, 284, { overflowY: 'auto', overflowX: 'hidden', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 10, alignContent: 'start', paddingRight: 2, touchAction: 'pan-y' })}>
            {p.statues.map(({ def, thumb }) => (
              <button key={def.id} type="button" aria-label={`Tượng ${def.name}`} aria-pressed={def.id === p.def.id} onClick={() => p.onPickStatue(def.id)} style={{ height: 176, borderRadius: 20, border: `5px solid ${def.id === p.def.id ? '#ffd400' : 'transparent'}`, background: '#e9d3b4', display: 'grid', placeItems: 'center', alignContent: 'center', cursor: 'pointer', padding: 0, overflow: 'hidden', position: 'relative' }}>
                {thumb ? <img src={thumb} alt="" draggable={false} style={{ width: '100%', height: '100%', objectFit: 'contain' }} /> : <span aria-hidden style={{ fontSize: 56, filter: 'grayscale(1) brightness(1.4)' }}>{def.emoji}</span>}
              </button>
            ))}
          </div>

          {/* the designer's turn arrows (docs/Tô Tượng/design/image copy 5.png), shown as sprites of that image */}
          {/* left button shows the sheet's right-hand arrow and vice versa (heads point inwards, as in the mock) */}
          {([["Quay trái", 222, -1, { x: 1136, y: 289, w: 320, h: 383 }], ['Quay phải', 504, 1, { x: 316, y: 285, w: 324, h: 389 }]] as const).map(([label, x, dir, r]) => {
            const k = 22 / r.w;
            return (
              <button key={label} type="button" aria-label={label} onClick={() => p.handle.current?.rotateBy(dir * 40)} style={{ ...D(x, 338, 22, r.h * k, {}), background: 'none', border: 0, padding: 0, cursor: 'pointer', filter: 'drop-shadow(0 2px 3px rgba(50,25,10,.7))' }}>
                <span aria-hidden style={{ display: 'block', width: '100%', height: '100%', backgroundImage: 'url(/assets/statue-ui/arrows.webp)', backgroundRepeat: 'no-repeat', backgroundSize: `${1774 * k * 2}px ${887 * k * 2}px`, backgroundPosition: `${-r.x * k * 2}px ${-r.y * k * 2}px` }} />
              </button>
            );
          })}
    
          <div style={D(558, 100, 205, 262, card())}>
            <div style={{ textAlign: 'center', fontWeight: 800, fontSize: 32, color: '#5a2f1f', marginTop: 12 }}>Bảng màu cơ bản</div>
          </div>
          <div aria-hidden style={D(742, 92, 28, 28, { pointerEvents: 'none' })}><UiFit n="fx-flower" w={56} /></div>
          <div aria-hidden style={D(548, 340, 24, 24, { pointerEvents: 'none' })}><UiFit n="fx-flower" w={48} /></div>
          <div aria-hidden style={D(740, 344, 24, 24, { pointerEvents: 'none' })}><UiFit n="star-face" w={48} /></div>
          <div role="group" aria-label="Bảng màu cơ bản" className={empty && p.hasStrokes ? 'hint-on hint-ring' : undefined}>
            {PIGMENTS.map((c, i) => (
              <button key={c.id} type="button" aria-label={`Chấm màu ${c.name}`} data-target={(empty && p.hasStrokes) || undefined} onClick={() => { setPicked(c.id); p.pickColor(c.hex, c.name); }} style={D(WELL_X[i % 3] - 30, WELL_Y[Math.floor(i / 3)] - 30, 60, 60, { borderRadius: '50%', border: 0, background: picked === c.id ? 'radial-gradient(circle, rgba(255,214,60,.95) 60%, transparent 64%)' : 'none', cursor: 'pointer', padding: 0, display: 'grid', placeItems: 'center' })}>
                <UiFit n={`well-${c.id}`} w={108} />
              </button>
            ))}
          </div>

          <div style={D(176, 466, 372, 84, card({ borderRadius: 22 }))}>
          </div>
          <div role="radiogroup" aria-label="Cọ vẽ">
            {BRUSH_KINDS.map((k, i) => (
              <button key={k.id} type="button" role="radio" aria-checked={p.brush.kind === k.id} aria-label={k.name} title={k.name} onClick={() => p.setKind(k.id)} style={D(176 + (372 - 344) / 2 + i * 72, 480, 56, 56, { borderRadius: 14, border: `4px solid ${p.brush.kind === k.id ? '#ffd400' : 'transparent'}`, background: 'transparent', display: 'grid', placeItems: 'center', cursor: 'pointer', padding: 0 })}>
                <Ui n={KIT_BRUSH[k.id]} k={0.28 * 2 / 2 + 0.0} style={{ height: 96, width: 'auto' }} />
              </button>
            ))}
          </div>
          <BrushCursor host={stageRef} kind={p.brush.kind} color={empty ? null : color} size={{ w: stage.w * 2, h: stage.h * 2 }} origin={{ x: stage.x * 2, y: stage.y * 2 }} />
          <div aria-hidden style={abs(1112, 716, 410, 410, { pointerEvents: 'none' })}><Mascot mascot={mascot} sprite={pose} size={410} talking={state.activity === 'TALKING'} /></div>
        </>
      )}
    </>
  );
}

const INK = '#2a2230';

/** Mix a #rrggbb colour toward white (amount > 0) or black (amount < 0). */
export function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1), 16);
  const to = amount < 0 ? 0 : 255;
  const k = Math.abs(amount);
  const ch = (shift: number) => Math.round(((n >> shift) & 255) * (1 - k) + to * k);
  return `#${[16, 8, 0].map((s) => ch(s).toString(16).padStart(2, '0')).join('')}`;
}

/**
 * One slim pencil, tip up: sharpened wood cone with a coloured lead, body in three facets. The pencil is long (140 units,
 * its slot only 70 tall): the rest hangs below its slot, to be cut off by whatever the box sits in, so a lifted pencil
 * never shows a loose end.
 */
function PencilShapes({ color }: { color: string }) {
  const light = shade(color, 0.22);
  const dark = shade(color, -0.22);
  return (
    <>
      <path d="M2 26L12 4L7 26Z" fill="#f8dfb8" />
      <path d="M7 26L12 4L17 26Z" fill="#f4d09b" />
      <path d="M17 26L12 4L22 26Z" fill="#d9b383" />
      <path d="M8.6 14L12 4L15.4 14Z" fill={color} />
      <path d="M2 26H7V140H2Z" fill={light} />
      <path d="M7 26H17V140H7Z" fill={color} />
      <path d="M17 26H22V140H17Z" fill={dark} />
      <path d="M2 26L12 4L22 26V140H2Z M7 26V140M17 26V140M2 26H22" fill="none" stroke={INK} strokeWidth="1.6" strokeLinejoin="round" strokeLinecap="round" />
    </>
  );
}

function Pencil({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 24 140" width="100%" style={{ position: 'absolute', left: 0, top: 0, display: 'block', overflow: 'hidden' }} aria-hidden focusable={false}>
      <PencilShapes color={color} />
    </svg>
  );
}

/** The same pencil lying down, tip to the right, its body running off to the left (to be cut off by the page edge). */
function PencilSide({ color }: { color: string }) {
  return (
    <svg viewBox="0 0 140 24" style={{ position: 'absolute', right: 0, top: 0, height: '100%', width: 'auto', aspectRatio: '140 / 24', display: 'block', overflow: 'hidden' }} aria-hidden focusable={false}>
      <g transform="translate(140 0) rotate(90)"><PencilShapes color={color} /></g>
    </svg>
  );
}

/**
 * The pencil box: all the colours stand in one row at the bottom, tips up, slim enough that every pencil is in view.
 * The chosen pencil is lifted out.
 */
export function PencilBox({ colors, value, onPick, names = {}, bare, pencilWidth = 34, side }: { colors: readonly string[]; value: string; onPick: (c: string) => void; names?: Record<string, string>; /** No box lip: the pencils stand on the edge of whatever holds them (a notebook page). */ bare?: boolean; /** Widest a pencil may be, px. */ pencilWidth?: number; /** Lying in a column that fills its (positioned) parent, tips to the right, instead of standing in a row. */ side?: boolean }) {
  if (side) {
    return (
      <div role="radiogroup" aria-label="Chọn màu bút chì" style={{ position: 'absolute', inset: 0, display: 'grid', gridTemplateRows: `repeat(${colors.length}, minmax(0, 1fr))`, gap: 2, padding: '2px 0' }}>
        {colors.map((c) => {
          const on = c === value;
          return (
            <button
              key={c} type="button" role="radio" aria-checked={on} aria-label={`Bút chì màu ${names[c] ?? c}`} onClick={() => onPick(c)}
              style={{ position: 'relative', padding: 0, border: 0, background: 'none', cursor: 'pointer', transform: on ? 'translateX(14px)' : undefined, transition: 'transform .14s', zIndex: on ? 1 : undefined, filter: on ? 'drop-shadow(3px 2px 2px rgba(60,30,50,.35))' : undefined }}
            >
              <PencilSide color={c} />
            </button>
          );
        })}
      </div>
    );
  }
  return (
    <div style={{ overflow: bare ? undefined : 'hidden' }}>
      <div role="radiogroup" aria-label="Chọn màu bút chì" style={{ display: 'grid', gridTemplateColumns: `repeat(${colors.length}, minmax(0, ${pencilWidth}px))`, justifyContent: 'center', gap: 2, alignItems: 'end', padding: '16px 4px 0' }}>
        {colors.map((c) => {
          const on = c === value;
          return (
            <button
              key={c} type="button" role="radio" aria-checked={on} aria-label={`Bút chì màu ${names[c] ?? c}`} onClick={() => onPick(c)}
              style={{ position: 'relative', aspectRatio: '24 / 70', padding: 0, border: 0, background: 'none', cursor: 'pointer', transform: on ? 'translateY(-14px) scale(1.12)' : undefined, transformOrigin: '50% 100%', transition: 'transform .14s', filter: on ? 'drop-shadow(0 3px 2px rgba(60,30,50,.35))' : undefined }}
            >
              <Pencil color={c} />
            </button>
          );
        })}
      </div>
      {/* the front lip of the box the pencils stand in */}
      {!bare && <div aria-hidden style={{ height: 10, marginTop: -2, borderRadius: '0 0 12px 12px', background: 'linear-gradient(#e9c58f, #c99a62)', position: 'relative' }} />}
    </div>
  );
}

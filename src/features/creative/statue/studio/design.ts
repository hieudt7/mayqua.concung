/** The designer's tablet layout (iPad, landscape ~4:3): every screen is positioned in this space and scaled to fit. */
export const DW = 1536;
export const DH = 1120;

export const C = {
  cream: '#fff6e6',
  creamEdge: '#f7dcae',
  ink: '#7a4a3a',
  inkSoft: '#a97d6a',
  pink: '#ff7fa8',
  pinkDeep: '#e9578a',
  blue: '#5db4ff',
  blueDeep: '#3c8fe0',
  green: '#4cc77a',
  yellow: '#ffd24d',
  purple: '#a77bf0',
} as const;

export const panel = (extra: React.CSSProperties = {}): React.CSSProperties => ({
  background: `linear-gradient(180deg, #fffaf0, ${C.cream})`,
  border: `5px solid ${C.creamEdge}`,
  borderRadius: 40,
  boxShadow: '0 10px 0 rgba(222,176,120,.35), 0 18px 30px rgba(120,70,40,.18)',
  ...extra,
});

export const abs = (x: number, y: number, w?: number, h?: number, extra: React.CSSProperties = {}): React.CSSProperties => ({ position: 'absolute', left: x, top: y, width: w, height: h, ...extra });

/** Chunky rounded title lettering like the design: white fill, coloured outline. */
export const outlined = (stroke: string, size: number): React.CSSProperties => ({
  fontFamily: "'Baloo 2', sans-serif", fontWeight: 800, fontSize: size, color: '#fff', lineHeight: 1,
  WebkitTextStroke: `${Math.round(size / 9)}px ${stroke}`, paintOrder: 'stroke fill', textShadow: `0 ${Math.round(size / 14)}px 0 ${stroke}`,
});

/** Position in the mock-up's own pixels (the stage is the mock-up at 2×). */
export const D = (x: number, y: number, w?: number, h?: number, extra: React.CSSProperties = {}): React.CSSProperties => abs(x * 2, y * 2, w === undefined ? undefined : w * 2, h === undefined ? undefined : h * 2, extra);

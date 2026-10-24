import { useId, useMemo, useRef, useState, type PointerEvent as RPointerEvent } from 'react';
import { ERASE_ALL, addSticker, addStroke, baseColor, farEnough, fillRegion, moveSticker, removeSticker, resetRegionPaint, stickerAt, viewBoxOf } from './ops';
import { strokeCoveredRegions, type NumberLabel } from './numbering';
import type { ArtDocument, ArtState, PaintStroke, Tool } from './types';

export const OUTLINE = '#3b2a35';
const OUTLINE_W = 5;
const newId = () => globalThis.crypto?.randomUUID?.() ?? `k-${Date.now()}-${Math.random().toString(16).slice(2)}`;

interface Props {
  doc: ArtDocument;
  state: ArtState;
  tool?: Tool;
  color?: string;
  /** Brush/eraser width in artwork units. */
  brush?: number;
  /** Selected sticker glyph (tool 'sticker'). */
  glyph?: string | null;
  /** Called once per finished action (tap, stroke, sticker drop): this is one undo step. */
  onCommit?: (next: ArtState) => void;
  /** Number labels marking what can be coloured: each shows until its region is fully coloured, then disappears. */
  numbers?: NumberLabel[];
  /** Thumbnails: no interaction. */
  readOnly?: boolean;
  label?: string;
}

type Gesture =
  | { kind: 'stroke'; regionId: string; stroke: PaintStroke }
  | { kind: 'sticker'; id: string; regionId: string; x: number; y: number; isNew: boolean; glyph: string; size: number };

/**
 * One painting surface for every picture. Rendering invariants (they are what keeps paint inside the lines):
 *  – every region is its own group: base fill, then its strokes and stickers inside THAT region's clipPath;
 *  – a stroke belongs to the region it started in and never switches region mid-stroke;
 *  – the outline layer is last, so nothing ever covers the black lines.
 */
export function RegionCanvas({ doc, state, tool = 'fill', color = '#ff8fc8', brush = 28, glyph = null, onCommit, numbers, readOnly, label }: Props) {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const svg = useRef<SVGSVGElement>(null);
  const [gesture, setGesture] = useState<Gesture | null>(null);
  const active = useRef<number | null>(null);
  const regions = useMemo(() => [...doc.regions].sort((a, b) => a.z - b.z), [doc.regions]);
  const vb = viewBoxOf(doc);
  // brushed (not tap-filled) regions lose their number only once the brush has covered them
  const brushed = useMemo(() => (numbers?.length ? strokeCoveredRegions(doc, state) : new Set<string>()), [numbers, doc, state]);
  const sizeOfSticker = doc.stickerSize ?? Math.round(Math.min(doc.width, doc.height) * 0.07);

  const toArt = (e: { clientX: number; clientY: number }): [number, number] => {
    const el = svg.current!;
    const m = el.getScreenCTM?.();
    if (!m || !el.createSVGPoint) return [e.clientX, e.clientY];
    const p = el.createSVGPoint();
    p.x = e.clientX;
    p.y = e.clientY;
    const q = p.matrixTransform(m.inverse());
    return [q.x, q.y];
  };

  const down = (e: RPointerEvent<SVGSVGElement>) => {
    if (readOnly || active.current !== null || e.button > 0) return; // one drawing pointer at a time
    const regionId = (e.target as Element).closest?.('[data-region]')?.getAttribute('data-region');
    if (!regionId) return;
    const [x, y] = toArt(e);
    if (tool === 'fill') {
      onCommit?.(fillRegion(state, regionId, color));
      return;
    }
    if (tool === 'erase') {
      const st = stickerAt(state, regionId, x, y);
      if (st) {
        onCommit?.(removeSticker(state, st.id));
        return;
      }
    }
    if (tool === 'sticker') {
      const hit = stickerAt(state, regionId, x, y);
      if (hit) setGesture({ kind: 'sticker', id: hit.id, regionId, x: hit.x, y: hit.y, isNew: false, glyph: hit.glyph, size: hit.size });
      else if (glyph) setGesture({ kind: 'sticker', id: newId(), regionId, x, y, isNew: true, glyph, size: sizeOfSticker });
      else return;
    } else {
      setGesture({ kind: 'stroke', regionId, stroke: { id: newId(), regionId: tool === 'erase' ? ERASE_ALL : regionId, color: tool === 'erase' ? 'erase' : color, width: brush, points: [[x, y], [x, y]] } });
    }
    active.current = e.pointerId;
    try {
      svg.current?.setPointerCapture(e.pointerId);
    } catch {
      /* capture is best effort */
    }
  };

  const move = (e: RPointerEvent<SVGSVGElement>) => {
    if (e.pointerId !== active.current || !gesture) return;
    const p = toArt(e);
    if (gesture.kind === 'sticker') setGesture({ ...gesture, x: p[0], y: p[1] });
    else {
      const pts = gesture.stroke.points;
      if (farEnough(pts[pts.length - 1], p)) setGesture({ ...gesture, stroke: { ...gesture.stroke, points: [...pts, p] } });
    }
  };

  const finish = (e: RPointerEvent<SVGSVGElement>, ok: boolean) => {
    if (e.pointerId !== active.current) return;
    active.current = null;
    const g = gesture;
    setGesture(null);
    try {
      svg.current?.releasePointerCapture(e.pointerId);
    } catch {
      /* already released */
    }
    if (!ok || !g) return;
    if (g.kind === 'stroke') {
      // a lone tap with the eraser resets the region instead of leaving a dot
      const moved = g.stroke.points.length > 2;
      if (g.stroke.color === 'erase' && !moved) onCommit?.(resetRegionPaint(state, g.regionId));
      else onCommit?.(addStroke(state, g.stroke));
    } else {
      onCommit?.(g.isNew ? addSticker(state, { id: g.id, regionId: g.regionId, glyph: g.glyph, x: g.x, y: g.y, size: g.size }) : moveSticker(state, g.id, g.x, g.y));
    }
  };

  // what is on screen while a gesture is in flight
  const shownStickers = state.stickers.map((s) => (gesture?.kind === 'sticker' && gesture.id === s.id ? { ...s, x: gesture.x, y: gesture.y } : s));
  if (gesture?.kind === 'sticker' && gesture.isNew) shownStickers.push({ id: gesture.id, regionId: gesture.regionId, glyph: gesture.glyph, x: gesture.x, y: gesture.y, size: gesture.size });

  return (
    <svg
      ref={svg}
      role="img"
      aria-label={label ?? doc.title}
      viewBox={vb.join(' ')}
      preserveAspectRatio="xMidYMid meet"
      onPointerDown={down}
      onPointerMove={move}
      onPointerUp={(e) => finish(e, true)}
      onPointerCancel={(e) => finish(e, false)}
      style={{ width: '100%', height: '100%', display: 'block', touchAction: 'none', userSelect: 'none', WebkitUserSelect: 'none', pointerEvents: readOnly ? 'none' : undefined }}
    >
      <defs>
        {regions.map((r) => (
          <clipPath key={r.id} id={`${uid}-${r.id}`}>
            <path d={r.d} transform={r.transform} />
          </clipPath>
        ))}
        {/* a region's outline is hidden wherever a region above it covers it, so lines of hidden parts never show through */}
        {!doc.partition && regions.map((r, i) =>
          i === regions.length - 1 ? null : (
            <mask key={r.id} id={`${uid}-o-${r.id}`} maskUnits="userSpaceOnUse" x={-100} y={-100} width={doc.width + 200} height={doc.height + 200}>
              <rect x={-100} y={-100} width={doc.width + 200} height={doc.height + 200} fill="#fff" />
              {regions.slice(i + 1).map((h) => <path key={h.id} d={h.d} transform={h.transform} fill="#000" />)}
            </mask>
          ),
        )}
      </defs>
      <rect x={vb[0]} y={vb[1]} width={vb[2]} height={vb[3]} fill={doc.backgroundColor} />
      {doc.underlay?.map((u, i) => <path key={i} d={u.d} transform={u.transform} fill={u.fill} stroke={OUTLINE} strokeWidth={OUTLINE_W} strokeLinejoin="round" />)}
      {regions.map((r) => (
        <g key={r.id} data-region-group={r.id}>
          <path data-region={r.paintable ? r.id : undefined} d={r.d} transform={r.transform} fill={baseColor(doc, state, r.id)} pointerEvents={r.paintable ? 'all' : 'none'} />
          <g clipPath={`url(#${uid}-${r.id})`} pointerEvents="none" data-clip={r.id}>
            {[...state.strokes, ...(gesture?.kind === 'stroke' ? [gesture.stroke] : [])]
              .filter((k) => k.regionId === r.id || k.regionId === ERASE_ALL)
              .map((k) => (
                <polyline key={k.id} points={k.points.map((p) => p.join(',')).join(' ')} fill="none" stroke={k.color === 'erase' ? baseColor(doc, state, r.id) : k.color} strokeWidth={k.width} strokeLinecap="round" strokeLinejoin="round" data-stroke={k.id} />
              ))}
            {shownStickers.filter((s) => s.regionId === r.id).map((s) => (
              <text key={s.id} x={s.x} y={s.y} fontSize={s.size} textAnchor="middle" dominantBaseline="central" data-sticker={s.id}>{s.glyph}</text>
            ))}
          </g>
        </g>
      ))}
      {/* a number is only a hint: thin, over the lines, gone once its region is fully coloured */}
      <g data-layer="numbers" pointerEvents="none" textAnchor="middle" dominantBaseline="central" fontWeight={300} fontFamily="system-ui, -apple-system, 'Segoe UI', sans-serif" fill={OUTLINE}>
        {numbers?.filter((l) => !(l.regionId in state.fills) && !brushed.has(l.regionId)).map((l) => (
          <text key={l.regionId} data-number={l.regionId} x={l.x} y={l.y} fontSize={l.size}>{l.n}</text>
        ))}
      </g>
      <g data-layer="outline" pointerEvents="none" fill="none" stroke={OUTLINE} strokeWidth={OUTLINE_W} strokeLinejoin="round" strokeLinecap="round">
        {!doc.partition && regions.map((r, i) => <path key={r.id} d={r.d} transform={r.transform} mask={i === regions.length - 1 ? undefined : `url(#${uid}-o-${r.id})`} />)}
        {doc.outlineImage && <image href={doc.outlineImage} x={0} y={0} width={doc.width} height={doc.height} preserveAspectRatio="none" />}
        {doc.outline.map((d, i) => <path key={`o${i}`} d={d} />)}
      </g>
    </svg>
  );
}

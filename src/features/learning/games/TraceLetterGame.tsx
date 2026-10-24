import { useCallback, useEffect, useRef, useState } from 'react';
import { LetterGlyph } from '../components/Glyph';
import { composeLetterSvg } from '../components/composeLetterSvg';
import { letterGeometry } from '../components/letterGeometry';
import { effectiveCoverage, scoreTrace, type Point } from '../engine/traceScoring';
import type { GameProps } from './gameKit';
import { useUnit } from '@/shared/hooks/UnitContext';
import { useViewport } from '@/shared/hooks/useViewport';

const W = 340; // CSS px
const H = 420;
const GRID = 4; // CSS px per grid cell
const GW = W / GRID;
const GH = H / GRID;
const BRUSH = 14; // CSS px radius

/** Where the letter is drawn inside the W×H box (contain, centred). Shared by the guide and the mask. */
function letterRect(letter: string) {
  const [, , vw, vh] = letterGeometry(letter).viewBox;
  const scale = Math.min((W * 0.86) / vw, (H * 0.86) / vh);
  return { w: vw * scale, h: vh * scale, x: (W - vw * scale) / 2, y: (H - vh * scale) / 2 };
}

export function TraceLetterGame({ q, locked, onSubmit }: GameProps<'TRACE_LETTER'>) {
  const letter = q.payload.letter;
  const canvas = useRef<HTMLCanvasElement>(null);
  const strokes = useRef<Point[][]>([]);
  const drawing = useRef(false);
  const mask = useRef<Uint8Array | null>(null);
  const [progress, setProgress] = useState(0);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState(false);
  const rect = letterRect(letter);
  const { h: vh } = useViewport();
  const ux = useUnit();
  // Fit the drawing box in the viewport height (leaving room for header and buttons) without changing logical coords.
  const fit = Math.min(1, Math.max(0.5, Math.min(ux + 0.1, (vh - 330) / (H + 24))));

  // Rasterise the letter silhouette into a coarse grid for scoring.
  useEffect(() => {
    let alive = true;
    composeLetterSvg(letter)
      .then(
        (svg) =>
          new Promise<HTMLImageElement>((res, rej) => {
            const img = new Image();
            img.onload = () => res(img);
            img.onerror = rej;
            img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
          }),
      )
      .then((img) => {
        if (!alive) return;
        const off = document.createElement('canvas');
        off.width = GW;
        off.height = GH;
        const ctx = off.getContext('2d', { willReadFrequently: true })!;
        ctx.drawImage(img, rect.x / GRID, rect.y / GRID, rect.w / GRID, rect.h / GRID);
        const data = ctx.getImageData(0, 0, GW, GH).data;
        const m = new Uint8Array(GW * GH);
        for (let i = 0; i < m.length; i++) m[i] = data[i * 4 + 3] > 40 ? 1 : 0;
        mask.current = m;
        setReady(true);
      })
      .catch(() => alive && setError(true));
    return () => {
      alive = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [letter]);

  useEffect(() => {
    const c = canvas.current!;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    c.width = W * dpr;
    c.height = H * dpr;
    c.getContext('2d')!.scale(dpr, dpr);
  }, []);

  const rescore = useCallback(() => {
    if (!mask.current) return 0;
    const grid = strokes.current.map((s) => s.map((p) => ({ x: p.x / GRID, y: p.y / GRID })));
    const score = effectiveCoverage(scoreTrace(mask.current, GW, GH, grid, BRUSH / GRID));
    setProgress(score);
    return score;
  }, []);

  const pos = (e: React.PointerEvent): Point => {
    const r = canvas.current!.getBoundingClientRect();
    return { x: ((e.clientX - r.left) / r.width) * W, y: ((e.clientY - r.top) / r.height) * H };
  };
  const paint = (a: Point, b: Point) => {
    const ctx = canvas.current!.getContext('2d')!;
    ctx.strokeStyle = 'rgba(242,127,168,0.85)';
    ctx.lineWidth = BRUSH * 2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
  };
  const down = (e: React.PointerEvent) => {
    if (locked) return;
    canvas.current!.setPointerCapture(e.pointerId);
    drawing.current = true;
    const p = pos(e);
    strokes.current.push([p]);
    paint(p, p);
  };
  const move = (e: React.PointerEvent) => {
    if (!drawing.current || locked) return;
    const s = strokes.current[strokes.current.length - 1];
    const p = pos(e);
    paint(s[s.length - 1], p);
    s.push(p);
  };
  const up = () => {
    if (!drawing.current) return;
    drawing.current = false;
    rescore();
  };
  const clear = () => {
    strokes.current = [];
    const c = canvas.current!;
    c.getContext('2d')!.clearRect(0, 0, W, H);
    setProgress(0);
  };
  const done = () => onSubmit({ type: 'TRACE_LETTER', value: { coverage: rescore() } });
  const needed = q.answer.minCoverage;

  return (
    <div style={{ display: 'grid', gap: 18, justifyItems: 'center' }}>
      <div style={{ width: (W + 24) * fit, height: (H + 24) * fit }}>
        <div className="card" style={{ position: 'relative', width: W + 24, height: H + 24, padding: 12, transform: `scale(${fit})`, transformOrigin: 'top left' }}>
          <div style={{ position: 'absolute', left: 12 + rect.x, top: 12 + rect.y, pointerEvents: 'none' }}>
            <LetterGlyph letter={letter} boxHeight={rect.h} faded />
          </div>
          <canvas ref={canvas} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-label={`Khung tô chữ ${letter}`} style={{ position: 'absolute', left: 12, top: 12, width: W, height: H, touchAction: 'none', cursor: 'crosshair' }} />
        </div>
      </div>
      <div role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(progress / needed, 1) * 100)} aria-label="Tiến độ tô" style={{ width: (W + 24) * fit, height: 18, borderRadius: 9, background: '#fff', border: '3px solid #fff', boxShadow: '0 3px 0 #e2d3da', overflow: 'hidden' }}>
        <div style={{ width: `${Math.min(progress / needed, 1) * 100}%`, height: '100%', background: 'var(--mint-deep)', transition: 'width .2s' }} />
      </div>
      {error && <p role="alert" className="subtitle">Không tải được hình chữ. Bé bấm “Xong” để đi tiếp nhé.</p>}
      <div style={{ display: 'flex', gap: 14 }}>
        <button type="button" className="btn ghost" onClick={clear} disabled={locked}>Tô lại</button>
        <button type="button" className="btn mint" onClick={done} disabled={locked || (!ready && !error)}>Xong</button>
      </div>
    </div>
  );
}

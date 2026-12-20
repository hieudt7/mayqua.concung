import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { ASPECT, extendTrail, houseAt, moveOnPath, routeBetween, thin, type Pt } from '@/features/maze/walk';
import { Mascot } from '@/features/companion/components/Mascot';
import type { SpriteState } from '@/shared/lib/assets';
import { PICKUP, getLevelMap, mapImg } from './maps';

/** The buttons painted in the pictures (home, restart, sound), as fractions of the picture: centre and radius. */
const PAINTED = {
  home: { x: 96 / 1672, y: 60 / 941, r: 50 / 1672 },
  reset: { x: 1457 / 1672, y: 57 / 941, r: 48 / 1672 },
  sound: { x: 1580 / 1672, y: 57 / 941, r: 48 / 1672 },
};
/** Cells the mascot walks between two squish sounds, and the pitches the steps climb through. */
const STEP_EVERY = 13;
const STEP_PITCH = [0, 2, 4, 2];

interface Puff { id: number; x: number; y: number; kind: 'dot' | 'star' }
interface Props {
  level: number;
  /** Width of the picture in pixels. */
  width: number;
  /** Show the way for a moment. */
  hint: boolean;
  locked: boolean;
  soundOn: boolean;
  onStep: (pitch: number) => void;
  onBump: () => void;
  onStar: (index: number, found: number) => void;
  onArrive: () => void;
  onFirstMove: () => void;
  onHome: () => void;
  onRestart: () => void;
  onSound: () => void;
}

/** The island with the bánh bao mascot the child drags along the path to its house, picking up the stars in the dead ends. */
export function Board({ level, width, hint, locked, soundOn, onStep, onBump, onStar, onArrive, onFirstMove, onHome, onRestart, onSound }: Props) {
  const { map, door, stars } = useMemo(() => getLevelMap(level), [level]);
  const W = width;
  const H = width * ASPECT;
  const [pos, setPos] = useState<Pt>(map.start);
  const [trail, setTrail] = useState<Pt[]>([map.start]);
  const [found, setFound] = useState<number[]>([]);
  const [pose, setPose] = useState<SpriteState>('idle');
  const [walking, setWalking] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [moved, setMoved] = useState(false);
  const [bumped, setBumped] = useState(0);
  const [home, setHome] = useState(false);
  const [puffs, setPuffs] = useState<Puff[]>([]);
  const posRef = useRef(pos);
  const trailRef = useRef(trail);
  const foundRef = useRef<number[]>([]);
  const drag = useRef<Pt | null>(null);
  const walked = useRef(0);
  const stepNo = useRef(0);
  const lastBump = useRef(0);
  const puffId = useRef(0);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const boardRef = useRef<HTMLDivElement>(null);
  const later = (fn: () => void, ms: number) => { timers.current.push(setTimeout(fn, ms)); };
  useEffect(() => () => timers.current.forEach(clearTimeout), []);

  const cellsApart = (a: Pt, b: Pt) => Math.hypot((a.x - b.x) * map.w, (a.y - b.y) * map.h);
  const toNorm = (e: { clientX: number; clientY: number }): Pt => {
    const r = boardRef.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };
  const puff = (p: Pt, kind: Puff['kind']) => {
    const id = ++puffId.current;
    setPuffs((list) => [...list.slice(-14), { id, x: p.x, y: p.y, kind }]);
    later(() => setPuffs((list) => list.filter((q) => q.id !== id)), 700);
  };

  const moveTo = (target: Pt) => {
    const from = posRef.current;
    const p = moveOnPath(map, from, target);
    if (p.x === from.x && p.y === from.y) {
      // the finger is far away but the mascot stays: it is against a wall
      const now = Date.now();
      if (cellsApart(from, target) > 10 && now - lastBump.current > 600) {
        lastBump.current = now;
        setBumped((n) => n + 1);
        setPose('thinking');
        later(() => setPose((s) => (s === 'thinking' ? 'idle' : s)), 700);
        onBump();
      }
      return;
    }
    if (!moved) { setMoved(true); onFirstMove(); }
    const gone = cellsApart(from, p);
    posRef.current = p;
    trailRef.current = extendTrail(map, trailRef.current, p);
    setPos(p);
    setTrail(trailRef.current);
    setWalking(true);
    setPose((s) => (s === 'thinking' || s === 'idle' ? 'happy' : s));
    walked.current += gone;
    if (walked.current >= STEP_EVERY) {
      walked.current = 0;
      onStep(STEP_PITCH[stepNo.current++ % STEP_PITCH.length]);
      puff(p, 'dot');
    }
    later(() => { setWalking(false); setPose((s) => (s === 'happy' ? 'idle' : s)); }, 260);
    // the stars lying on the way
    stars.forEach((s, i) => {
      if (!foundRef.current.includes(i) && cellsApart(p, s) < PICKUP) {
        foundRef.current = [...foundRef.current, i];
        setFound(foundRef.current);
        puff(s, 'star');
        onStar(i, foundRef.current.length);
      }
    });
    if (houseAt(map, p) >= 0) {
      drag.current = null;
      setDragging(false);
      setWalking(false);
      setHome(true);
      setPose('celebrate');
      onArrive();
    }
  };
  const onDown = (e: PointerEvent) => {
    if (locked || home) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const u = toNorm(e);
    // the finger holds the mascot where it touched it, so it does not jump under the finger
    drag.current = { x: u.x - posRef.current.x, y: u.y - posRef.current.y };
    setDragging(true);
  };
  const onMove = (e: PointerEvent) => {
    if (!drag.current || locked || home) return;
    const u = toNorm(e);
    moveTo({ x: u.x - drag.current.x, y: u.y - drag.current.y });
  };
  const onUp = () => { drag.current = null; setDragging(false); setWalking(false); };
  // the arrow keys move the mascot too (for the keyboard and for assistive technology)
  const onKey = (e: KeyboardEvent) => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d || locked || home) return;
    e.preventDefault();
    moveTo({ x: posRef.current.x + d[0] * 0.012, y: posRef.current.y + d[1] * 0.012 / ASPECT });
  };

  const route = useMemo(() => (hint ? routeBetween(map, pos, door) : null), [hint, map, pos, door]);
  const line = (pts: Pt[]) => pts.map((p) => `${p.x * W},${p.y * H}`).join(' ');
  const size = Math.max(64, W * 0.1);
  const hit = (b: { x: number; y: number; r: number }) => ({ left: (b.x - b.r) * W, top: b.y * H - b.r * W, width: b.r * 2 * W, height: b.r * 2 * W });

  return (
    <div ref={boardRef} className={`mm-board ${home ? 'home' : ''}`} style={{ width: W, height: H }}>
      <img className="mm-map" src={mapImg(level)} alt="" draggable={false} />
      <svg className="mm-lines" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden>
        {trail.length > 1 && <polyline points={line(trail)} fill="none" stroke="#fff" strokeOpacity="0.95" strokeWidth={Math.max(4, W * 0.0048)} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={`0.1 ${Math.max(10, W * 0.012)}`} />}
        {route && route.length > 1 && <polyline className="mm-hint" points={line(thin(route, 4))} fill="none" stroke="#ff7a1f" strokeWidth={Math.max(5, W * 0.0055)} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={`${Math.max(8, W * 0.01)} ${Math.max(8, W * 0.01)}`} />}
      </svg>

      <div className="mm-start" aria-hidden style={{ left: map.start.x * W, top: map.start.y * H, width: size * 1.3, height: size * 0.5 }} />
      {stars.map((s, i) => (
        <img key={i} className={`mm-star ${found.includes(i) ? 'got' : ''}`} src="/assets/maze/sprites/star.webp" alt="" draggable={false} style={{ left: s.x * W, top: s.y * H, width: Math.max(26, W * 0.032), animationDelay: `${i * 0.35}s` }} />
      ))}
      <div className="mm-door" aria-hidden style={{ left: door.x * W, top: door.y * H, width: size * 1.2, height: size * 1.2 }} />
      {puffs.map((p) => <span key={p.id} className={`mm-puff ${p.kind}`} aria-hidden style={{ left: p.x * W, top: p.y * H, width: p.kind === 'star' ? size * 0.9 : size * 0.18, height: p.kind === 'star' ? size * 0.9 : size * 0.18 }} />)}

      <button type="button" className="mm-hit" aria-label="Về danh sách màn chơi" onClick={onHome} style={hit(PAINTED.home)} />
      <button type="button" className="mm-hit" aria-label="Chơi lại màn này" onClick={onRestart} style={hit(PAINTED.reset)} />
      <button type="button" className="mm-hit" aria-pressed={soundOn} aria-label={soundOn ? 'Tắt nhạc' : 'Bật nhạc'} onClick={onSound} style={hit(PAINTED.sound)}>
        {!soundOn && <span className="mm-mute" aria-hidden />}
      </button>

      {!moved && !locked && (
        <div className="mm-tip" aria-hidden style={{ left: (map.start.x + 0.012) * W, top: (map.start.y - 0.2) * H }}>Kéo mình về nhà nhé!</div>
      )}
      <button
        type="button"
        className={`mm-token ${dragging ? 'drag' : ''} ${walking ? 'walk' : ''} ${home ? 'home' : ''}`}
        data-bumped={bumped}
        aria-label="Bạn Bánh Bao. Kéo bạn theo đường đi về nhà, hoặc dùng các phím mũi tên"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onKeyDown={onKey}
        disabled={locked && !home}
        style={{ left: pos.x * W - size / 2, top: pos.y * H - size * 0.84, width: size, height: size }}
      >
        <span className="shadow" aria-hidden />
        <span key={bumped} className={`body ${bumped ? 'bump' : ''}`}>
          <Mascot mascot="squishy" sprite={pose} size={Math.round(size)} />
        </span>
      </button>
    </div>
  );
}

import { useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { ASPECT, extendTrail, getMap, houseAt, moveOnPath, routeBetween, thin, type Pt } from './walk';
import { HOUSE_COLORS, mapImg } from './assets';
import { ALPHABET } from './maze';
import { LetterSprite } from './LetterSprite';

interface Props {
  /** Which picture (1–5). */
  mapN: number;
  /** The letter on each house of the picture, in the order of the map's houses. */
  houses: string[];
  /** The letter being taken home. */
  letter: string;
  /** Width of the picture in pixels. */
  width: number;
  /** Show the way for a moment. */
  hint: boolean;
  /** Changes when the letter must go back to the start. */
  resetKey: number;
  locked: boolean;
  onArrive: (houseLetter: string) => void;
}

/** The garden picture with our plaques on the houses and the letter the child drags home along the path. */
export function Board({ mapN, houses, letter, width, hint, resetKey, locked, onArrive }: Props) {
  const map = useMemo(() => getMap(mapN), [mapN]);
  const W = width;
  const H = width * ASPECT;
  const [pos, setPos] = useState<Pt>(map.start);
  const [trail, setTrail] = useState<Pt[]>([map.start]);
  const [dragging, setDragging] = useState(false);
  const [walking, setWalking] = useState(false);
  const posRef = useRef(pos);
  const trailRef = useRef(trail);
  const drag = useRef<Pt | null>(null);
  // the house the letter is standing at: it counts as arriving only on entering a house, not while it stays or leaves
  const inHouse = useRef(-1);
  const stopWalking = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const boardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    posRef.current = map.start;
    trailRef.current = [map.start];
    setPos(map.start);
    setTrail([map.start]);
    drag.current = null;
    inHouse.current = -1;
    setDragging(false);
    setWalking(false);
  }, [resetKey, map]);
  useEffect(() => () => clearTimeout(stopWalking.current), []);

  const tokenH = Math.max(52, H * 0.13);
  const toNorm = (e: { clientX: number; clientY: number }): Pt => {
    const r = boardRef.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };
  const moveTo = (target: Pt) => {
    const from = posRef.current;
    const p = moveOnPath(map, from, target);
    if (p.x === from.x && p.y === from.y) return;
    posRef.current = p;
    trailRef.current = extendTrail(map, trailRef.current, p);
    setPos(p);
    setTrail(trailRef.current);
    setWalking(true);
    clearTimeout(stopWalking.current);
    stopWalking.current = setTimeout(() => setWalking(false), 220);
    const i = houseAt(map, p);
    const entered = i >= 0 && i !== inHouse.current;
    inHouse.current = i;
    if (entered) {
      drag.current = null;
      setDragging(false);
      setWalking(false);
      onArrive(houses[i]);
    }
  };
  const onDown = (e: PointerEvent) => {
    if (locked) return;
    e.currentTarget.setPointerCapture?.(e.pointerId);
    const u = toNorm(e);
    // the finger holds the letter where it touched it, so it does not jump under the finger
    drag.current = { x: u.x - posRef.current.x, y: u.y - posRef.current.y };
    setDragging(true);
  };
  const onMove = (e: PointerEvent) => {
    if (!drag.current || locked) return;
    const u = toNorm(e);
    moveTo({ x: u.x - drag.current.x, y: u.y - drag.current.y });
  };
  const onUp = () => { drag.current = null; setDragging(false); setWalking(false); };
  // the arrow keys move the letter too (for the keyboard and for assistive technology)
  const onKey = (e: KeyboardEvent) => {
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!d || locked) return;
    e.preventDefault();
    moveTo({ x: posRef.current.x + d[0] * 0.012, y: posRef.current.y + d[1] * 0.012 / ASPECT });
  };

  const target = houses.indexOf(letter);
  const route = useMemo(() => (hint && target >= 0 ? routeBetween(map, pos, map.houses[target].door) : null), [hint, target, map, pos]);
  const line = (pts: Pt[]) => pts.map((p) => `${p.x * W},${p.y * H}`).join(' ');
  const plaque = Math.max(26, map.plaque * W);

  return (
    <div ref={boardRef} className="mz-board" style={{ width: W, height: H }}>
      <img className="mz-map" src={mapImg(mapN)} alt="" draggable={false} />
      {map.houses.map((h, i) => {
        const color = HOUSE_COLORS[Math.max(0, ALPHABET.indexOf(houses[i])) % 4];
        return (
          <span key={i} className="mz-plaque" role="img" aria-label={`Nhà chữ ${houses[i]}`} data-letter={houses[i]} style={{ left: h.label.x * W, top: h.label.y * H, width: plaque, height: plaque, color, borderColor: color, fontSize: plaque * 0.62 }}>
            {houses[i]}
          </span>
        );
      })}
      {map.sign && (
        <span className="mz-sign" aria-hidden style={{ left: map.sign.x * W, top: map.sign.y * H - map.sign.w * W * 0.02, fontSize: map.sign.w * W * 0.2 }}>START</span>
      )}
      <svg className="mz-lines" width={W} height={H} viewBox={`0 0 ${W} ${H}`} aria-hidden>
        {trail.length > 1 && <polyline className="mz-trail" points={line(trail)} fill="none" stroke="#fff" strokeOpacity="0.9" strokeWidth={Math.max(4, W * 0.0045)} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={`0.1 ${Math.max(10, W * 0.012)}`} />}
        {route && route.length > 1 && <polyline className="mz-hint" points={line(thin(route, 4))} fill="none" stroke="#ff8a3d" strokeWidth={Math.max(4, W * 0.005)} strokeLinecap="round" strokeLinejoin="round" strokeDasharray={`${Math.max(8, W * 0.01)} ${Math.max(8, W * 0.01)}`} />}
      </svg>
      <button
        type="button"
        className={`mz-token ${dragging ? 'drag' : ''}`}
        aria-label={`Chữ ${letter}. Kéo chữ theo đường đi về nhà, hoặc dùng các phím mũi tên`}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
        onKeyDown={onKey}
        disabled={locked}
        style={{ left: pos.x * W - tokenH * 0.6, top: pos.y * H - tokenH * 1.05, width: tokenH * 1.2, height: tokenH * 1.3 }}
      >
        <LetterSprite letter={letter} state={walking ? 'walk' : 'idle'} height={`${tokenH}px`} label={`Chữ ${letter}`} />
      </button>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { MiniFrame2 } from '../kit/MiniFrame2';
import { useMiniGame } from '../components/MiniFrame';
import { Abs, useStage } from '../kit/KitStage';
import { KitKeyboard, kitLetter, LETTERS_AZ, spokenLetter } from '../kit/parts';
import { box, boxes } from '../kit/layouts';
import { effectiveCoverage, scoreTrace, type Point } from '@/features/learning/engine/traceScoring';
import { shuffle, type Rand } from '../rounds';
import { shake } from '@/shared/fx/fx';
import { miniById } from '../registry';
import { SPEECH, fill } from '@/features/companion/speech';

const def = miniById('trace-letter')!;
const make = (r: Rand, prev?: { letter: string }) => ({ letter: shuffle(LETTERS_AZ.filter((l) => l !== prev?.letter), r)[0] });
const MIN_COVERAGE = 0.6;
const GUIDE_SCALE = 2.82; // the design draws the dotted A at 364×451 from a 129×160 glyph
const CELL = 4;
const BRUSH = 22;

export default function TraceMini() {
  const game = useMiniGame<{ letter: string }>(def.id, make);
  const [pick, setPick] = useState<{ round: string; letter: string } | null>(null);
  const roundId = game.key.split(':')[0];
  const letter = pick && pick.round === roundId ? pick.letter : game.round.letter;
  return (
    <MiniFrame2 gameId={def.id} def={def} game={game} voicePrompt={fill(SPEECH.minigames['trace-letter'], { letter: spokenLetter(letter) })}>
      <Board game={game} letter={letter} onPick={(l) => setPick({ round: roundId, letter: l })} />
    </MiniFrame2>
  );
}

function Board({ game, letter, onPick }: { game: ReturnType<typeof useMiniGame<{ letter: string }>>; letter: string; onPick: (l: string) => void }) {
  const { layout, toDesign } = useStage();
  const board = box(layout, 'board');
  const keys = boxes(layout, 'keys');
  const g = kitLetter(letter);
  const gw = g.w * GUIDE_SCALE;
  const gh = g.h * GUIDE_SCALE;
  // the design centres the guide on the board, nudged 4px left and 6px up
  const gx = board.x + (board.w - gw) / 2 - 4 - board.x;
  const gy = board.y + (board.h - gh) / 2 - 6 - board.y;
  const canvas = useRef<HTMLCanvasElement>(null);
  const mask = useRef<Uint8Array | null>(null);
  const strokes = useRef<Point[][]>([]);
  const drawing = useRef(false);
  const [coverage, setCoverage] = useState(0);
  const GW = Math.ceil(board.w / CELL);
  const GH = Math.ceil(board.h / CELL);

  // silhouette of the coloured letter at the same scale/position as the guide, on a coarse grid
  useEffect(() => {
    let alive = true;
    mask.current = null;
    const img = new Image();
    img.onload = () => {
      if (!alive) return;
      const off = document.createElement('canvas');
      off.width = GW;
      off.height = GH;
      const ctx = off.getContext('2d', { willReadFrequently: true })!;
      ctx.drawImage(img, gx / CELL, gy / CELL, gw_(gw), gh_(gh));
      const d = ctx.getImageData(0, 0, GW, GH).data;
      const m = new Uint8Array(GW * GH);
      for (let i = 0; i < m.length; i++) m[i] = d[i * 4 + 3] > 40 ? 1 : 0;
      mask.current = m;
    };
    img.src = g.colored;
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [letter]);
  const gw_ = (v: number) => v / CELL;
  const gh_ = (v: number) => v / CELL;

  const pos = (e: React.PointerEvent): Point => {
    const p = toDesign(e.clientX, e.clientY);
    return { x: p.x - board.x, y: p.y - board.y };
  };
  const paint = (a: Point, b: Point) => {
    const ctx = canvas.current!.getContext('2d')!;
    ctx.strokeStyle = 'rgba(242,127,168,0.8)';
    ctx.lineWidth = BRUSH * 2;
    ctx.lineCap = ctx.lineJoin = 'round';
    ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
  };
  const rescore = () => {
    if (!mask.current) return { cov: 0, spill: 0 };
    const grid = strokes.current.map((s) => s.map((p) => ({ x: p.x / CELL, y: p.y / CELL })));
    const sc = scoreTrace(mask.current, GW, GH, grid, BRUSH / CELL);
    const cov = effectiveCoverage(sc);
    setCoverage(cov);
    return { cov, spill: sc.spill };
  };
  const down = (e: React.PointerEvent) => {
    if (game.done) return;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    drawing.current = true;
    const p = pos(e);
    strokes.current.push([p]);
    paint(p, p);
  };
  const move = (e: React.PointerEvent) => {
    if (!drawing.current || game.done) return;
    const s = strokes.current[strokes.current.length - 1];
    const p = pos(e);
    paint(s[s.length - 1], p);
    s.push(p);
  };
  const up = () => {
    if (!drawing.current) return;
    drawing.current = false;
    const { cov } = rescore();
    if (cov >= MIN_COVERAGE) game.win(canvas.current);
  };
  const clear = () => {
    strokes.current = [];
    canvas.current?.getContext('2d')?.clearRect(0, 0, board.w, board.h);
    setCoverage(0);
  };
  useEffect(clear, [letter]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <Abs b={{ x: board.x, y: board.y, w: board.w, h: board.h }}>
        <img src={g.outline} alt={`Nét chấm chữ ${letter}`} draggable={false} style={{ position: 'absolute', left: gx, top: gy, width: gw, height: gh, pointerEvents: 'none' }} />
        <canvas ref={canvas} width={board.w} height={board.h} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} aria-label={`Khung tô chữ ${letter}`} style={{ position: 'absolute', inset: 0, width: board.w, height: board.h, touchAction: 'none', cursor: 'crosshair' }} />
        <span className="sr-only" role="progressbar" aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(Math.min(coverage / MIN_COVERAGE, 1) * 100)}>Tiến độ tô</span>
      </Abs>
      <KitKeyboard gameId="trace-letter" keys={keys} selected={letter} onKey={(l, el) => { if (game.done) return; if (l !== letter) onPick(l); else shake(el); }} disabled={game.done} />
    </>
  );
}

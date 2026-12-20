import { useCallback, useRef, useState } from 'react';
import { selectRegion, useProfileStore } from '@/features/onboarding/profileStore';
import { ring, shake } from '@/shared/fx/fx';
import { speak, voiceFor } from '@/features/companion/audio/TextToSpeech';
import { useCompanion } from '@/features/companion/CompanionProvider';
import { MiniFrame2 } from '../kit/MiniFrame2';
import { useMiniGame, type MiniGame } from '../components/MiniFrame';
import { useStage } from '../kit/KitStage';
import { boxes, center } from '../kit/layouts';
import { Hit, LetterIn, ObjIn } from '../kit/parts';
import { makeMatchLetters, type MatchLettersRound } from '../rounds';
import { miniById } from '../registry';
import { SPEECH } from '@/features/companion/speech';

const def = miniById('match-letters')!;
// the dotted connector in the design: #6a50b4, 4.79px, dash 6.81 9.53, round caps
const LINE = { stroke: '#6a50b4', strokeWidth: 4.79, strokeDasharray: '6.81 9.53', strokeLinecap: 'round' as const, fill: 'none' };

export default function MatchLetters() {
  const region = useProfileStore(selectRegion);
  const make = useCallback((r: () => number) => makeMatchLetters(r, 6, region), [region]);
  const game = useMiniGame<MatchLettersRound>(def.id, make);
  return (
    <MiniFrame2 gameId={def.id} def={def} game={game} voicePrompt={SPEECH.minigames["match-letters"]}>
      <Board key={game.key} game={game} />
    </MiniFrame2>
  );
}

function Board({ game }: { game: MiniGame<MatchLettersRound> }) {
  const { layout, toDesign } = useStage();
  const { mascot } = useCompanion();
  const top = boxes(layout, 'tilesTop');
  const bottom = boxes(layout, 'tilesBottom');
  const { pairs, pictures } = game.round;
  const [linked, setLinked] = useState<string[]>([]);
  const [selected, setSelected] = useState<string | null>(null);
  const [drag, setDrag] = useState<{ letter: string; to: { x: number; y: number } } | null>(null);
  const moved = useRef(false);
  const topEls = useRef(new Map<string, HTMLElement>());
  const picEls = useRef(new Map<string, HTMLElement>());

  const picIndex = (l: string) => pictures.findIndex((p) => p.letter === l);
  const anchorTop = (l: string) => { const b = top[pairs.findIndex((p) => p.letter === l)]; return { x: center(b).x, y: b.y + b.h - 9 }; };
  const anchorBottom = (l: string) => { const b = bottom[picIndex(l)]; return { x: center(b).x, y: b.y }; };

  const nextLetter = pairs.find((p) => !linked.includes(p.letter))?.letter;
  const attempt = (letter: string, pic: string) => {
    if (linked.includes(letter) || game.done) return;
    const picEl = picEls.current.get(pic);
    const letEl = topEls.current.get(letter);
    if (letter === pic) {
      const next = [...linked, letter];
      setLinked(next);
      if (picEl) ring(picEl, 'good');
      if (letEl) ring(letEl, 'good');
      speak(pairs.find((p) => p.letter === letter)!.word, { voice: voiceFor(mascot) });
      if (next.length === pairs.length) game.win(picEl);
    } else {
      game.mistake();
      if (picEl) { ring(picEl, 'bad'); shake(picEl); }
      if (letEl) shake(letEl);
    }
    setSelected(null);
  };

  const onDown = (letter: string) => (e: React.PointerEvent) => {
    if (linked.includes(letter) || game.done) return;
    moved.current = false;
    (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId);
    setDrag({ letter, to: toDesign(e.clientX, e.clientY) });
  };
  const onMove = (e: React.PointerEvent) => {
    if (!drag) return;
    moved.current = true;
    setDrag({ ...drag, to: toDesign(e.clientX, e.clientY) });
  };
  const onUp = (e: React.PointerEvent) => {
    if (!drag) return;
    const { letter } = drag;
    setDrag(null);
    const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest('[data-pic]') as HTMLElement | null;
    if (moved.current && hit) attempt(letter, hit.dataset.pic!);
    else if (!moved.current) setSelected((s) => (s === letter ? null : letter));
  };

  return (
    <div style={{ position: 'absolute', inset: 0, touchAction: 'none' }} onPointerMove={onMove} onPointerUp={onUp} onPointerCancel={() => setDrag(null)}>
      {pairs.map((p, i) => (
        <div key={p.letter} ref={(el) => { if (el) topEls.current.set(p.letter, el); }} role="button" data-target={(!selected && p.letter === nextLetter) || undefined} aria-label={`Chữ ${p.letter}`} aria-pressed={selected === p.letter} onPointerDown={onDown(p.letter)} style={{ position: 'absolute', left: top[i].x, top: top[i].y, width: top[i].w, height: top[i].h - 9, cursor: 'pointer', borderRadius: 26, touchAction: 'none', boxShadow: selected === p.letter ? '0 0 0 8px #f5b942' : undefined }}>
          <LetterIn letter={p.letter} box={{ x: 0, y: 0, w: top[i].w, h: top[i].h - 9 }} scale={0.645} dy={-1} />
        </div>
      ))}
      {pictures.map((p, i) => (
        <Hit key={p.letter} target={!!selected && p.letter === selected} b={{ x: bottom[i].x, y: bottom[i].y, w: bottom[i].w, h: bottom[i].h - 9 }} label={p.word} disabled={game.done || linked.includes(p.letter)} onClick={() => selected && attempt(selected, p.letter)} style={{ borderRadius: 26 }}>
          <span ref={(el) => { if (el) picEls.current.set(p.letter, el.parentElement as HTMLElement); }} data-pic={p.letter} style={{ position: 'absolute', inset: 0 }} />
          <ObjIn id={p.objectId} box={{ x: 0, y: 0, w: bottom[i].w, h: bottom[i].h - 9 }} pad={16} />
        </Hit>
      ))}
      <svg width={1920} height={1080} style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }} aria-hidden>
        {linked.map((l) => { const a = anchorTop(l); const b = anchorBottom(l); const ym = (a.y + b.y) / 2; return <path key={l} d={`M${a.x} ${a.y} C ${a.x} ${ym}, ${b.x} ${ym}, ${b.x} ${b.y}`} {...LINE} />; })}
        {drag && (() => { const a = anchorTop(drag.letter); return <path d={`M${a.x} ${a.y} L ${drag.to.x} ${drag.to.y}`} {...LINE} />; })()}
      </svg>
    </div>
  );
}

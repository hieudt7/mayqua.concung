import { useEffect, useRef, useState } from 'react';
import { ring, shake, celebrateAt, centerOf } from '@/shared/fx/fx';
import { speak, voiceFor } from '@/features/companion/audio/TextToSpeech';
import { useCompanion } from '@/features/companion/CompanionProvider';
import { MiniFrame2 } from '../kit/MiniFrame2';
import { useMiniGame, type MiniGame } from '../components/MiniFrame';
import { useStage } from '../kit/KitStage';
import { boxes } from '../kit/layouts';
import { ObjIn } from '../kit/parts';
import { makeMemory, type MemoryRound } from '../rounds';
import { miniById } from '../registry';
import { SPEECH } from '@/features/companion/speech';

const def = miniById('memory')!;
const make = (r: () => number) => makeMemory(r, 4);
const CENTER_CELL = 3; // the design's face-up centre card; the 3×3 grid keeps eight cards (four pairs)

export default function MemoryMini() {
  const game = useMiniGame<MemoryRound>(def.id, make);
  return (
    <MiniFrame2 gameId={def.id} def={def} game={game} voicePrompt={SPEECH.minigames["memory"]}>
      <Board key={game.key} game={game} />
    </MiniFrame2>
  );
}

function Board({ game }: { game: MiniGame<MemoryRound> }) {
  const { layout } = useStage();
  const { mascot } = useCompanion();
  const { cards, pairs } = game.round;
  const cells = boxes(layout, 'cards').filter((_, i) => i !== CENTER_CELL);
  const drums = boxes(layout, 'drums');
  const [open, setOpen] = useState<string[]>([]);
  const [matched, setMatched] = useState<string[]>([]);
  const [last, setLast] = useState<string | null>(null);
  const lock = useRef(false);
  const els = useRef(new Map<string, HTMLElement>());
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  // cards to point at: the match of the open card, else the first pair still face down
  const pending = cards.filter((c) => !matched.includes(c.objectId));
  const openCard = open.length === 1 ? cards.find((c) => c.id === open[0]) : undefined;
  const targetObj = openCard ? openCard.objectId : pending[0]?.objectId;
  const isTarget = (c: (typeof cards)[number]) => c.objectId === targetObj && !open.includes(c.id) && !matched.includes(c.objectId);
  const flip = (id: string) => {
    if (lock.current || game.done || open.includes(id)) return;
    const card = cards.find((c) => c.id === id)!;
    if (matched.includes(card.objectId)) return;
    const next = [...open, id];
    setOpen(next);
    if (next.length < 2) return;
    lock.current = true;
    const [x, y] = next.map((n) => cards.find((c) => c.id === n)!);
    if (x.objectId === y.objectId) {
      timer.current = setTimeout(() => {
        const m = [...matched, x.objectId];
        setMatched(m);
        setLast(x.objectId);
        setOpen([]);
        lock.current = false;
        const el = els.current.get(y.id);
        if (el) { ring(el, 'good'); celebrateAt(centerOf(el).x, centerOf(el).y); }
        speak(SPEECH.minigames.memoryMatch, { voice: voiceFor(mascot) });
        if (m.length === pairs) game.win(el);
      }, 450);
    } else {
      game.mistake();
      timer.current = setTimeout(() => {
        for (const n of next) { const el = els.current.get(n); if (el) shake(el); }
        setOpen([]);
        lock.current = false;
      }, 900);
    }
  };

  return (
    <>
      {cards.map((c, i) => {
        const b = cells[i];
        const up = open.includes(c.id) || matched.includes(c.objectId);
        return (
          <button key={c.id} type="button" ref={(el) => { if (el) els.current.set(c.id, el); }} aria-label={up ? c.objectId : 'Thẻ úp'} aria-pressed={up} data-target={isTarget(c) || undefined} onClick={() => flip(c.id)} className={`flip${up ? ' up' : ''}${matched.includes(c.objectId) ? ' matched' : ''}`} style={{ position: 'absolute', left: b.x, top: b.y, width: b.w, height: b.h, padding: 0, border: 0, background: 'none' }}>
            <div className="inner">
              <div className="face" style={{ borderRadius: 0, background: 'none', border: 0 }}><img src="/assets/kit/memory/cardBack.svg" alt="" draggable={false} style={{ width: '100%', height: '100%' }} /></div>
              <div className="face front" style={{ borderRadius: 0, background: 'none', border: 0, boxShadow: 'none' }}>
                <img src="/assets/kit/memory/cardFace.svg" alt="" draggable={false} style={{ position: 'absolute', inset: 0, width: '100%', height: '100%' }} />
                <ObjIn id={c.objectId} box={{ x: 0, y: 0, w: b.w, h: b.h }} pad={34} />
              </div>
            </div>
          </button>
        );
      })}
      {last && (
        <>
          <ObjIn id={last} box={drums[3]} style={{ animation: 'pop .4s cubic-bezier(.3,1.6,.5,1)' }} />
          <ObjIn id={last} box={drums[2]} style={{ animation: 'pop .4s cubic-bezier(.3,1.6,.5,1) .08s both' }} />
        </>
      )}
    </>
  );
}

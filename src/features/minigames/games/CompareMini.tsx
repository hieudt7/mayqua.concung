import { useRef, useState } from 'react';
import { ring, shake } from '@/shared/fx/fx';
import { speak, voiceFor } from '@/features/companion/audio/TextToSpeech';
import { numberWord } from '@/features/learning/content/numberWords';
import { useCompanion } from '@/features/companion/CompanionProvider';
import { MiniFrame2 } from '../kit/MiniFrame2';
import { useMiniGame, type MiniGame } from '../components/MiniFrame';
import { useStage } from '../kit/KitStage';
import { box, boxes, type Box } from '../kit/layouts';
import { Hit, NumIn } from '../kit/parts';
import { makeCompare, type CompareRound, type CompareSign } from '../rounds';
import { miniById } from '../registry';
import { SPEECH } from '@/features/companion/speech';

const def = miniById('compare')!;
const make = (r: () => number) => makeCompare(r);
const SIGNS: { sign: CompareSign; part: string; label: string; say: (a: number, b: number) => string }[] = [
  { sign: '<', part: 'signLt', label: 'Bé hơn', say: (a, b) => `${numberWord(a)} bé hơn ${numberWord(b)}` },
  { sign: '=', part: 'signEq', label: 'Bằng', say: (a, b) => `${numberWord(a)} bằng ${numberWord(b)}` },
  { sign: '>', part: 'signGt', label: 'Lớn hơn', say: (a, b) => `${numberWord(a)} lớn hơn ${numberWord(b)}` },
];

export default function CompareMini() {
  const game = useMiniGame<CompareRound>(def.id, make);
  return (
    <MiniFrame2 gameId={def.id} def={def} game={game} voicePrompt={SPEECH.minigames["compare"]}>
      <Board key={game.key} game={game} />
    </MiniFrame2>
  );
}

function Board({ game }: { game: MiniGame<CompareRound> }) {
  const { layout } = useStage();
  const { mascot } = useCompanion();
  const { a, b, answer } = game.round;
  const slot = box(layout, 'slot');
  const opts = boxes(layout, 'options');
  const [left] = boxes(layout, 'numLeft');
  const [right] = boxes(layout, 'numRight');
  const signs = boxes(layout, 'signs');
  const [placed, setPlaced] = useState<CompareSign | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const choose = (s: (typeof SIGNS)[number], el: HTMLElement) => {
    if (game.done || placed) return;
    setPlaced(s.sign);
    if (s.sign === answer) { ring(el, 'good'); speak(s.say(a, b), { voice: voiceFor(mascot) }); game.win(el); }
    else { game.mistake(); ring(el, 'bad'); shake(el); timer.current = setTimeout(() => setPlaced(null), 900); }
  };
  const at = (bx: Box, w = bx.w, h = bx.h): Box => ({ x: bx.x + (bx.w - w) / 2, y: bx.y + (bx.h - h) / 2, w, h });
  const shown = SIGNS.findIndex((s) => s.sign === placed);

  return (
    <>
      <NumIn n={a} box={left} />
      <NumIn n={b} box={right} />
      {shown >= 0 && <img src={`/assets/kit/compare/${SIGNS[shown].part}.svg`} alt={SIGNS[shown].label} draggable={false} style={{ position: 'absolute', left: at(slot, signs[shown].w, signs[shown].h).x, top: at(slot, signs[shown].w, signs[shown].h).y - 6, width: signs[shown].w, height: signs[shown].h, animation: 'pop .35s cubic-bezier(.3,1.6,.5,1)' }} />}
      {SIGNS.map((s, i) => (
        <Hit key={s.sign} b={opts[i]} target={s.sign === answer} label={s.label} disabled={game.done || !!placed} onClick={(el) => choose(s, el)}>
          <img src={`/assets/kit/compare/${s.part}.svg`} alt="" draggable={false} style={{ position: 'absolute', left: signs[i].x - opts[i].x, top: signs[i].y - opts[i].y, width: signs[i].w, height: signs[i].h }} />
        </Hit>
      ))}
    </>
  );
}

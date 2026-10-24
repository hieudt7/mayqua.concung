import { useRef, useState } from 'react';
import { ring, shake } from '@/shared/fx/fx';
import { speak, voiceFor } from '@/features/companion/audio/TextToSpeech';
import { numberWord } from '@/features/learning/content/numberWords';
import { useCompanion } from '@/features/companion/CompanionProvider';
import { MiniFrame2 } from '../kit/MiniFrame2';
import { useMiniGame, type MiniGame } from '../components/MiniFrame';
import { useStage } from '../kit/KitStage';
import { box, boxes, type Box } from '../kit/layouts';
import { Hit, NumIn, Pile, numBox } from '../kit/parts';
import type { ArithRound } from '../rounds';
import type { MiniDef } from '../registry';
import { SPEECH } from '@/features/companion/speech';

const union = (bs: Box[]): Box => {
  const x0 = Math.min(...bs.map((b) => b.x)), y0 = Math.min(...bs.map((b) => b.y));
  const x1 = Math.max(...bs.map((b) => b.x + b.w)), y1 = Math.max(...bs.map((b) => b.y + b.h));
  return { x: x0, y: y0, w: x1 - x0, h: y1 - y0 };
};

/** Addition / Subtraction on the design stage: two different pictures, +/− and = are the design's own artwork. */
export function ArithGame({ gameId, def, make, voicePrompt }: { gameId: 'add' | 'sub'; def: MiniDef; make: (r: () => number) => ArithRound; voicePrompt: string }) {
  const game = useMiniGame<ArithRound>(def.id, make);
  return (
    <MiniFrame2 gameId={gameId} def={def} game={game} voicePrompt={voicePrompt}>
      <Board key={game.key} game={game} />
    </MiniFrame2>
  );
}

function Board({ game }: { game: MiniGame<ArithRound> }) {
  const { layout } = useStage();
  const { mascot } = useCompanion();
  const { op, a, b, objA, objB, answer, options } = game.round;
  const result = box(layout, 'result');
  const opts = boxes(layout, 'options');
  const A = union(boxes(layout, 'objA'));
  const B = union(boxes(layout, 'objB'));
  const [chosen, setChosen] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const pick = (n: number, el: HTMLElement) => {
    if (game.done || chosen !== null) return;
    setChosen(n);
    if (n === answer) {
      ring(el, 'good');
      speak(`${numberWord(a)} ${op === '+' ? SPEECH.minigames.plus : SPEECH.minigames.minus} ${numberWord(b)} ${SPEECH.minigames.equals} ${numberWord(answer)}`, { voice: voiceFor(mascot) });
      game.win(el);
    } else { game.mistake(); ring(el, 'bad'); shake(el); timer.current = setTimeout(() => setChosen(null), 900); }
  };

  return (
    <>
      <Pile region={A} n={a} id={objA} />
      <Pile region={B} n={b} id={objB} />
      {chosen !== null && <NumIn n={chosen} box={result} style={{ animation: 'pop .35s cubic-bezier(.3,1.6,.5,1)' }} />}
      {options.map((n, i) => (
        <Hit key={n} b={opts[i]} target={n === answer} label={`Số ${n}`} disabled={game.done || chosen !== null} onClick={(el) => pick(n, el)}>
          <NumIn n={n} box={{ x: numBox(opts[i]).x - opts[i].x, y: numBox(opts[i]).y - opts[i].y, w: numBox(opts[i]).w, h: numBox(opts[i]).h }} />
        </Hit>
      ))}
    </>
  );
}

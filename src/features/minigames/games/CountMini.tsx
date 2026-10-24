import { useRef, useState } from 'react';
import { ring, shake } from '@/shared/fx/fx';
import { speak, voiceFor } from '@/features/companion/audio/TextToSpeech';
import { numberWord } from '@/features/learning/content/numberWords';
import { useCompanion } from '@/features/companion/CompanionProvider';
import { MiniFrame2 } from '../kit/MiniFrame2';
import { useMiniGame, type MiniGame } from '../components/MiniFrame';
import { useStage } from '../kit/KitStage';
import { box, boxes } from '../kit/layouts';
import { Hit, NumIn, ObjIn, numBox } from '../kit/parts';
import { makeCount, type CountRound } from '../rounds';
import { miniById } from '../registry';
import { SPEECH } from '@/features/companion/speech';

const def = miniById('count')!;
const make = (r: () => number) => makeCount(r);

export default function CountMini() {
  const game = useMiniGame<CountRound>(def.id, make);
  return (
    <MiniFrame2 gameId={def.id} def={def} game={game} voicePrompt={SPEECH.minigames["count"]}>
      <Board key={game.key} game={game} />
    </MiniFrame2>
  );
}

function Board({ game }: { game: MiniGame<CountRound> }) {
  const { layout } = useStage();
  const { mascot } = useCompanion();
  const { objectId, count, options } = game.round;
  const tray = box(layout, 'tray');
  const slot = box(layout, 'slot');
  const opts = boxes(layout, 'options');
  const [counted, setCounted] = useState<number[]>([]);
  const [chosen, setChosen] = useState<number | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  // two rows like the design (top row has the smaller half); objects shrink when a row gets long
  const top = count <= 3 ? 0 : Math.floor(count / 2);
  const rows = [count - top, top].filter((n) => n > 0);
  const maxRow = Math.max(...rows);
  const s = Math.min(150, (tray.w - 220) / (maxRow * 1.02), rows.length === 2 ? 170 : 220);
  const objs: { x: number; y: number; i: number }[] = [];
  let i = 0;
  const ordered = rows.length === 2 ? [top, count - top] : [count];
  ordered.forEach((n, r) => {
    const y = tray.y + tray.h * (ordered.length === 2 ? (r === 0 ? 0.30 : 0.70) : 0.5) - s / 2;
    for (let c = 0; c < n; c++) objs.push({ x: tray.x + tray.w / 2 + (c - (n - 1) / 2) * (s * 1.02) - s / 2, y, i: i++ });
  });

  const tapObj = (k: number) => {
    if (game.done || counted.includes(k)) return;
    setCounted([...counted, k]);
    speak(numberWord(counted.length + 1), { rate: 1, voice: voiceFor(mascot) });
  };
  const choose = (n: number, el: HTMLElement) => {
    if (game.done || chosen !== null) return;
    setChosen(n);
    if (n === count) {
      ring(el, 'good');
      speak(numberWord(count), { voice: voiceFor(mascot) });
      game.win(el);
    } else {
      game.mistake();
      ring(el, 'bad');
      shake(el);
      timer.current = setTimeout(() => setChosen(null), 900);
    }
  };

  return (
    <>
      {objs.map((o) => (
        <Hit key={o.i} b={{ x: o.x, y: o.y, w: s, h: s }} label={`Vật thứ ${o.i + 1}`} onClick={() => tapObj(o.i)} disabled={game.done}>
          <ObjIn id={objectId} box={{ x: 0, y: 0, w: s, h: s }} />
          {counted.includes(o.i) && <span className="pop" style={{ position: 'absolute', right: 6, top: 4, background: '#5cc2a3', color: '#fff', borderRadius: '50%', width: 44, height: 44, display: 'grid', placeItems: 'center', fontWeight: 800, fontSize: 26, fontFamily: "'Baloo 2'" }}>{counted.indexOf(o.i) + 1}</span>}
        </Hit>
      ))}
      {chosen !== null && <NumIn n={chosen} box={{ x: slot.x + 70, y: slot.y + 50, w: slot.w - 140, h: slot.h - 110 }} style={{ animation: 'pop .35s cubic-bezier(.3,1.6,.5,1)' }} />}
      {options.map((n, k) => (
        <Hit key={n} b={opts[k]} target={n === count} label={`Số ${n}`} disabled={game.done || chosen !== null} onClick={(el) => choose(n, el)}>
          <NumIn n={n} box={{ x: numBox(opts[k]).x - opts[k].x, y: numBox(opts[k]).y - opts[k].y, w: numBox(opts[k]).w, h: numBox(opts[k]).h }} />
        </Hit>
      ))}
    </>
  );
}

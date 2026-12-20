import { useCallback, useRef, useState } from 'react';
import { selectRegion, useProfileStore } from '@/features/onboarding/profileStore';
import { ring, shake } from '@/shared/fx/fx';
import { speak, voiceFor } from '@/features/companion/audio/TextToSpeech';
import { useCompanion } from '@/features/companion/CompanionProvider';
import { MiniFrame2 } from '../kit/MiniFrame2';
import { useMiniGame, type MiniGame } from '../components/MiniFrame';
import { Abs, useStage } from '../kit/KitStage';
import { box, boxes } from '../kit/layouts';
import { KitKeyboard, LetterIn, ObjIn } from '../kit/parts';
import { makeBuildWord, type SpellRound } from '../rounds';
import { miniById } from '../registry';
import { SPEECH } from '@/features/companion/speech';

const def = miniById('build-word')!;

export default function BuildWord() {
  const region = useProfileStore(selectRegion);
  const make = useCallback((r: () => number, prev?: SpellRound) => makeBuildWord(r, prev?.word, region), [region]);
  const game = useMiniGame<SpellRound>(def.id, make);
  return (
    <MiniFrame2 gameId={def.id} def={def} game={game} voicePrompt={SPEECH.minigames["build-word"]}>
      <Board key={game.key} game={game} />
    </MiniFrame2>
  );
}

function Board({ game }: { game: MiniGame<SpellRound> }) {
  const { layout } = useStage();
  const { mascot } = useCompanion();
  const { word, objectId, letters } = game.round;
  const slots = boxes(layout, 'slots');
  const keys = boxes(layout, 'keys');
  const picture = box(layout, 'picture');
  const label = box(layout, 'label');
  const card = box(layout, 'card');
  const [filled, setFilled] = useState<string[]>([]);
  const slotEls = useRef<(HTMLElement | null)[]>([]);

  // the design shows five slots from x=573 with a 164px pitch; fewer letters are centred on the same row
  const pitch = slots[1].x - slots[0].x;
  const rowCenter = (slots[0].x + slots[4].x + slots[0].w) / 2;
  const x0 = rowCenter - (letters.length * pitch - (pitch - slots[0].w)) / 2;

  const press = (l: string, el: HTMLElement) => {
    if (game.done || filled.length >= letters.length) return;
    if (l === letters[filled.length]) {
      const next = [...filled, l];
      setFilled(next);
      const slot = slotEls.current[filled.length];
      if (slot) ring(slot, 'good');
      if (next.length === letters.length) { speak(word, { voice: voiceFor(mascot) }); game.win(slot); }
    } else {
      game.mistake();
      shake(el);
    }
  };

  return (
    <>
      <ObjIn id={objectId} box={picture} />
      <Abs b={{ x: card.x, y: label.y, w: card.w, h: label.h }} style={{ display: 'grid', placeItems: 'center', color: 'rgb(109,104,96)', fontWeight: 800, fontSize: 50, fontFamily: "'Baloo 2', sans-serif", textTransform: 'uppercase', letterSpacing: 2 }}>{word}</Abs>
      {letters.map((_, i) => {
        const b = { x: x0 + i * pitch, y: slots[0].y, w: slots[0].w, h: slots[0].h };
        return (
          <button key={i} type="button" ref={(el) => { slotEls.current[i] = el; }} aria-label={filled[i] ? `Ô ${i + 1}: ${filled[i]}, chạm để bỏ` : `Ô ${i + 1} trống`} onClick={() => i === filled.length - 1 && !game.done && setFilled(filled.slice(0, -1))} style={{ position: 'absolute', left: b.x, top: b.y, width: b.w, height: b.h, padding: 0, border: 0, background: 'none' }}>
            <img src="/assets/kit/build-word/slot.svg" alt="" draggable={false} style={{ width: '100%', height: '100%', display: 'block' }} />
            {filled[i] && <span className="pop"><LetterIn letter={filled[i]} box={{ x: 0, y: 0, w: b.w, h: b.h - 10 }} scale={0.62} dy={0} /></span>}
          </button>
        );
      })}
      <KitKeyboard gameId="build-word" keys={keys} onKey={press} disabled={game.done} target={letters[filled.length]} />
    </>
  );
}

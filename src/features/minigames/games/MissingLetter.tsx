import { useCallback, useRef, useState } from 'react';
import { selectRegion, useProfileStore } from '@/features/onboarding/profileStore';
import { ring, shake } from '@/shared/fx/fx';
import { speak, voiceFor } from '@/features/companion/audio/TextToSpeech';
import { useCompanion } from '@/features/companion/CompanionProvider';
import { MiniFrame2 } from '../kit/MiniFrame2';
import { useMiniGame, type MiniGame } from '../components/MiniFrame';
import { useStage } from '../kit/KitStage';
import { box, boxes } from '../kit/layouts';
import { KitKeyboard, LetterIn, ObjIn } from '../kit/parts';
import { makeMissingLetter, type MissingRound } from '../rounds';
import { miniById } from '../registry';
import { SPEECH } from '@/features/companion/speech';

const def = miniById('missing-letter')!;

export default function MissingLetter() {
  const region = useProfileStore(selectRegion);
  const make = useCallback((r: () => number, prev?: MissingRound) => makeMissingLetter(r, prev?.word, region), [region]);
  const game = useMiniGame<MissingRound>(def.id, make);
  return (
    <MiniFrame2 gameId={def.id} def={def} game={game} voicePrompt={SPEECH.minigames["missing-letter"]}>
      <Board key={game.key} game={game} />
    </MiniFrame2>
  );
}

function Board({ game }: { game: MiniGame<MissingRound> }) {
  const { layout } = useStage();
  const { mascot } = useCompanion();
  const { word, objectId, letters, missingIndex } = game.round;
  const keys = boxes(layout, 'keys');
  const card = box(layout, 'pictureCard');
  const pill = box(layout, 'pill');
  const blank = boxes(layout, 'underscore')[0];
  const [filled, setFilled] = useState(false);
  const blankEl = useRef<HTMLDivElement>(null);

  // design: letters ~69px apart, 76px tall (kit glyph × 0.475), row centred in the pill
  const PITCH = 69;
  const x0 = pill.x + pill.w / 2 - (letters.length * PITCH) / 2;
  const row = { y: 741, h: 76 };

  const press = (l: string, el: HTMLElement) => {
    if (game.done) return;
    if (l === letters[missingIndex]) {
      setFilled(true);
      if (blankEl.current) ring(blankEl.current, 'good');
      speak(word, { voice: voiceFor(mascot) });
      game.win(blankEl.current);
    } else {
      game.mistake();
      shake(el);
    }
  };

  return (
    <>
      <ObjIn id={objectId} box={{ x: card.x + 40, y: card.y + 40, w: card.w - 80, h: card.h - 90 }} />
      {letters.map((l, i) => {
        const cell = { x: x0 + i * PITCH, y: row.y, w: PITCH, h: row.h };
        return i === missingIndex ? (
          <div key={i} ref={blankEl} aria-label="Chữ còn thiếu" style={{ position: 'absolute', left: cell.x, top: cell.y, width: cell.w, height: cell.h }}>
            {filled ? <LetterIn letter={l} box={{ x: 0, y: 0, w: cell.w, h: cell.h }} scale={0.475} dy={0} /> : <img src="/assets/kit/missing-letter/blank.svg" alt="" draggable={false} style={{ position: 'absolute', left: (cell.w - blank.w) / 2, top: cell.h - blank.h - 2, width: blank.w, height: blank.h }} />}
          </div>
        ) : (
          <div key={i} style={{ position: 'absolute', left: cell.x, top: cell.y, width: cell.w, height: cell.h }}><LetterIn letter={l} box={{ x: 0, y: 0, w: cell.w, h: cell.h }} scale={0.475} dy={0} /></div>
        );
      })}
      <KitKeyboard gameId="missing-letter" keys={keys} onKey={press} disabled={game.done} target={letters[missingIndex]} />
    </>
  );
}

import { useCallback, useState } from 'react';
import { ring, shake } from '@/shared/fx/fx';
import { speak, voiceFor } from '@/features/companion/audio/TextToSpeech';
import { useCompanion } from '@/features/companion/CompanionProvider';
import { selectRegion, useProfileStore } from '@/features/onboarding/profileStore';
import { viLetter } from '@/features/learning/content/viLetters';
import { MiniFrame2 } from '../kit/MiniFrame2';
import { useMiniGame, type MiniGame } from '../components/MiniFrame';
import { Abs, useStage } from '../kit/KitStage';
import { box, boxes, type Box } from '../kit/layouts';
import { Hit, LetterIn, ObjIn } from '../kit/parts';
import { makeFindLetter, type FindLetterRound } from '../rounds';
import { miniById } from '../registry';
import { SPEECH, fill } from '@/features/companion/speech';

const def = miniById('find-letter')!;

/** Snap the 15 design picture boxes to a clean 5×3 grid of cell centres (rows by y, columns averaged over rows). */
function gridCenters(pics: Box[]): { x: number; y: number }[] {
  const byY = [...pics].sort((a, b) => a.y + a.h / 2 - (b.y + b.h / 2));
  const rows = [byY.slice(0, 5), byY.slice(5, 10), byY.slice(10, 15)].map((r) => r.sort((a, b) => a.x - b.x));
  const colX = Array.from({ length: 5 }, (_, c) => rows.reduce((s, r) => s + r[c].x + r[c].w / 2, 0) / 3);
  const rowY = rows.map((r) => r.reduce((s, b) => s + b.y + b.h / 2, 0) / 5);
  return rows.flatMap((_, ri) => colX.map((x) => ({ x, y: rowY[ri] })));
}

export default function FindLetter() {
  const region = useProfileStore(selectRegion);
  const make = useCallback((r: () => number) => makeFindLetter(r, 15, 1, region), [region]);
  const game = useMiniGame<FindLetterRound>(def.id, make);
  return (
    <MiniFrame2 gameId={def.id} def={def} game={game} voicePrompt={fill(SPEECH.minigames['find-letter'], { letter: viLetter(game.round.letter).spoken })}>
      <Board key={game.key} game={game} />
    </MiniFrame2>
  );
}

function Board({ game }: { game: MiniGame<FindLetterRound> }) {
  const { layout } = useStage();
  const { mascot } = useCompanion();
  const { letter, tiles } = game.round;
  const centers = gridCenters(boxes(layout, 'pics'));
  const card = box(layout, 'card');
  const cardLetter = box(layout, 'cardLetter');
  const [missed, setMissed] = useState<string[]>([]);
  const CELL = 168;

  return (
    <>
      <img src="/assets/kit/find-letter/card.svg" alt="" draggable={false} style={{ position: 'absolute', left: card.x, top: card.y, width: card.w, height: card.h }} />
      <LetterIn letter={letter} box={cardLetter} scale={0.79} dy={0} />
      <Abs b={{ x: card.x - 20, y: 528, w: card.w + 40, h: 56 }} style={{ display: 'grid', placeItems: 'center', color: '#fff', fontWeight: 800, fontSize: 40, fontFamily: "'Baloo 2', sans-serif", textShadow: '0 3px 0 rgba(60,40,120,.45)', whiteSpace: 'nowrap' }}>Tìm chữ</Abs>
      {tiles.map((t, i) => {
        const c = centers[i];
        const b = { x: c.x - CELL / 2, y: c.y - CELL / 2, w: CELL, h: CELL };
        return (
          <Hit key={t.objectId} b={b} target={t.correct} label={t.word} disabled={game.done || missed.includes(t.objectId)} style={{ opacity: missed.includes(t.objectId) ? 0.35 : 1 }}
            onClick={(el) => {
              speak(t.word, { voice: voiceFor(mascot) });
              if (t.correct) { ring(el, 'good'); game.win(el); }
              else { setMissed((m) => [...m, t.objectId]); game.mistake(); ring(el, 'bad'); shake(el); }
            }}>
            <ObjIn id={t.objectId} box={{ x: 0, y: 0, w: CELL, h: CELL }} pad={14} />
          </Hit>
        );
      })}
    </>
  );
}

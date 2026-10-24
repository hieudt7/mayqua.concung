import { useState } from 'react';
import { NumberGlyph, ObjectImg } from '../components/Glyph';
import { Row, Tile, type GameProps } from './gameKit';
import { numberWord } from '../content/numberWords';
import { useUnit } from '@/shared/hooks/UnitContext';
import { speak } from '@/features/companion/audio/TextToSpeech';

export function CountObjectsGame({ q, locked, onSubmit }: GameProps<'COUNT_OBJECTS'>) {
  const [counted, setCounted] = useState<number[]>([]);
  const u = useUnit();
  const tap = (i: number) => {
    if (locked || counted.includes(i)) return;
    const n = counted.length + 1;
    setCounted([...counted, i]);
    speak(numberWord(n), { rate: 1 });
  };
  return (
    <div style={{ display: 'grid', gap: 24, justifyItems: 'center' }}>
      <div className="card" style={{ maxWidth: 640 }}>
        <Row gap={10}>
          {Array.from({ length: q.payload.count }, (_, i) => (
            <button key={i} type="button" aria-label={`Vật thứ ${i + 1}`} onClick={() => tap(i)} style={{ position: 'relative', border: 0, background: 'none', padding: 4, minWidth: 84 * u, minHeight: 84 * u }}>
              <ObjectImg id={q.payload.objectId} size={78} />
              {counted.includes(i) && (
                <span className="pop" style={{ position: 'absolute', right: 0, top: 0, background: 'var(--mint-deep)', color: '#fff', borderRadius: '50%', width: 34, height: 34, display: 'grid', placeItems: 'center', fontWeight: 800 }}>
                  {counted.indexOf(i) + 1}
                </span>
              )}
            </button>
          ))}
        </Row>
      </div>
      <p className="subtitle">Chạm từng vật để đếm, rồi chọn số</p>
      <Row>
        {q.payload.options.map((n) => (
          <Tile key={n} target={n === q.answer} disabled={locked} aria-label={`Số ${n}`} onClick={() => onSubmit({ type: 'COUNT_OBJECTS', value: n })}>
            <NumberGlyph n={n} />
          </Tile>
        ))}
      </Row>
    </div>
  );
}

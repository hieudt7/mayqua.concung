import { useState } from 'react';
import { useUnit } from '@/shared/hooks/UnitContext';
import { NumberGlyph } from '../components/Glyph';
import { Row, Tile, type GameProps } from './gameKit';

export function SequenceGame({ q, locked, onSubmit }: GameProps<'SEQUENCE'>) {
  const p = q.payload;
  const [placed, setPlaced] = useState<number[]>([]);
  const u = useUnit();

  if (p.mode === 'fill') {
    return (
      <div style={{ display: 'grid', gap: 28, justifyItems: 'center' }}>
        <Row gap={12}>
          {p.series.map((n, i) =>
            n === null ? (
              <div key={i} aria-label="Chỗ trống" style={{ width: 110 * u, height: 140 * u, borderRadius: 28, border: '6px dashed var(--lilac-deep)', background: '#ffffffaa' }} />
            ) : (
              <div key={i} className="card" style={{ padding: 10 }}><NumberGlyph n={n} /></div>
            ),
          )}
        </Row>
        <Row>
          {p.options.map((n) => (
            <Tile key={n} target={n === q.answer} disabled={locked} aria-label={`Số ${n}`} onClick={() => onSubmit({ type: 'SEQUENCE', value: n })}>
              <NumberGlyph n={n} />
            </Tile>
          ))}
        </Row>
      </div>
    );
  }

  const remaining = p.numbers.filter((n) => !placed.includes(n));
  const add = (n: number) => {
    if (locked) return;
    const next = [...placed, n];
    setPlaced(next);
    if (next.length === p.numbers.length) onSubmit({ type: 'SEQUENCE', value: next });
  };
  const removeAt = (i: number) => {
    if (locked) return;
    setPlaced(placed.filter((_, k) => k !== i));
  };
  return (
    <div style={{ display: 'grid', gap: 28, justifyItems: 'center' }}>
      <Row gap={12}>
        {p.numbers.map((_, i) => (
          <button key={i} type="button" aria-label={placed[i] === undefined ? `Ô ${i + 1} trống` : `Ô ${i + 1}: số ${placed[i]}, chạm để bỏ`} onClick={() => placed[i] !== undefined && removeAt(i)} style={{ width: 120 * u, height: 150 * u, borderRadius: 28, border: '6px dashed var(--lilac-deep)', background: '#ffffffcc', display: 'grid', placeItems: 'center' }}>
            {placed[i] !== undefined && <NumberGlyph n={placed[i]} />}
          </button>
        ))}
      </Row>
      <Row>
        {remaining.map((n) => (
          <Tile key={n} target={Array.isArray(q.answer) && placed.every((v, i) => v === (q.answer as number[])[i]) && n === (q.answer as number[])[placed.length]} disabled={locked} aria-label={`Số ${n}`} onClick={() => add(n)}>
            <NumberGlyph n={n} />
          </Tile>
        ))}
      </Row>
    </div>
  );
}

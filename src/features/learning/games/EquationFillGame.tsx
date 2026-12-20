import { useState } from 'react';
import { useUnit } from '@/shared/hooks/UnitContext';
import { NumberGlyph } from '../components/Glyph';
import { Row, Tile, type GameProps } from './gameKit';

/**
 * A sum with two hidden numbers, x and y. The numbers are listed below: tap one to put it in the next empty box, or
 * drag it onto a box. Tap a filled box to take its number back. When both boxes are full the answer is sent.
 */
export function EquationFillGame({ q, locked, onSubmit }: GameProps<'EQUATION_FILL'>) {
  const { tokens, options } = q.payload;
  const u = useUnit();
  const [filled, setFilled] = useState<{ x: number | null; y: number | null }>({ x: null, y: null });
  const [over, setOver] = useState<'x' | 'y' | null>(null);

  const put = (slot: 'x' | 'y', n: number) => {
    if (locked) return;
    const next = { ...filled, [slot]: n };
    setFilled(next);
    if (next.x !== null && next.y !== null) onSubmit({ type: 'EQUATION_FILL', value: { x: next.x, y: next.y } });
  };
  const tap = (n: number) => {
    const slot = filled.x === null ? 'x' : filled.y === null ? 'y' : null;
    if (slot) put(slot, n);
  };
  const clear = (slot: 'x' | 'y') => { if (!locked) setFilled({ ...filled, [slot]: null }); };

  return (
    <div style={{ display: 'grid', gap: 28, justifyItems: 'center' }}>
      <div className="card">
        <Row gap={12}>
          {tokens.map((t, i) =>
            t === 'x' || t === 'y' ? (
              <button
                key={i}
                type="button"
                aria-label={filled[t] === null ? `Ô ${t} trống` : `Ô ${t}: số ${filled[t]}, chạm để bỏ`}
                onClick={() => clear(t)}
                onDragOver={(e) => { e.preventDefault(); setOver(t); }}
                onDragLeave={() => setOver(null)}
                onDrop={(e) => { e.preventDefault(); setOver(null); const n = Number(e.dataTransfer.getData('text/plain')); if (Number.isInteger(n)) put(t, n); }}
                style={{ minWidth: 110 * u, height: 140 * u, borderRadius: 28, border: `6px dashed ${over === t ? 'var(--sun-deep)' : 'var(--lilac-deep)'}`, background: over === t ? '#fff6d8' : '#ffffffcc', display: 'grid', placeItems: 'center', fontSize: 64 * u, fontWeight: 800, color: 'var(--lilac-deep)' }}
              >
                {filled[t] === null ? t : <NumberGlyph n={filled[t]!} height={90} />}
              </button>
            ) : typeof t === 'number' ? (
              <NumberGlyph key={i} n={t} height={100} />
            ) : (
              <span key={i} aria-label={t === '+' ? 'cộng' : t === '-' ? 'trừ' : 'bằng'} style={{ fontSize: 72 * u, fontWeight: 800, color: t === '=' ? 'var(--ink)' : 'var(--pink-deep)' }}>{t === '-' ? '−' : t}</span>
            ),
          )}
        </Row>
      </div>
      <Row>
        {options.map((n) => (
          <Tile
            key={n}
            disabled={locked}
            aria-label={`Số ${n}`}
            draggable={!locked}
            onDragStart={(e) => e.dataTransfer.setData('text/plain', String(n))}
            onClick={() => tap(n)}
          >
            <NumberGlyph n={n} />
          </Tile>
        ))}
      </Row>
    </div>
  );
}

import { useUnit } from '@/shared/hooks/UnitContext';
import { NumberGlyph } from '../components/Glyph';
import { Row, Tile, type GameProps } from './gameKit';

/** A sum in numerals with one hidden number "x" (a dashed box); the child taps the number that fits. */
export function EquationGame({ q, locked, onSubmit }: GameProps<'EQUATION'>) {
  const { tokens, options } = q.payload;
  const u = useUnit();
  return (
    <div style={{ display: 'grid', gap: 28, justifyItems: 'center' }}>
      <div className="card">
        <Row gap={12}>
          {tokens.map((t, i) =>
            t === 'x' ? (
              <div key={i} role="img" aria-label="Số x cần tìm" style={{ minWidth: 100 * u, height: 130 * u, borderRadius: 28, border: '6px dashed var(--lilac-deep)', background: '#ffffffcc', display: 'grid', placeItems: 'center', fontSize: 72 * u, fontWeight: 800, color: 'var(--lilac-deep)' }}>x</div>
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
          <Tile key={n} target={n === q.answer} disabled={locked} aria-label={`Số ${n}`} onClick={() => onSubmit({ type: 'EQUATION', value: n })}>
            <NumberGlyph n={n} />
          </Tile>
        ))}
      </Row>
    </div>
  );
}

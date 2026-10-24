import { useUnit } from '@/shared/hooks/UnitContext';
import { NumberGlyph, ObjectGroup } from '../components/Glyph';
import { Row, Tile, type GameProps } from './gameKit';

export function VisualArithmeticGame({ q, locked, onSubmit }: GameProps<'VISUAL_ARITHMETIC'>) {
  const { op, a, b, objectId, options } = q.payload;
  const u = useUnit();
  return (
    <div style={{ display: 'grid', gap: 28, justifyItems: 'center' }}>
      <div className="card">
        <Row gap={20}>
          {op === '+' ? (
            <>
              <ObjectGroup objectId={objectId} count={a} size={50} />
              <span style={{ fontSize: 64 * u, fontWeight: 800, color: 'var(--pink-deep)' }} aria-label="cộng">+</span>
              <ObjectGroup objectId={objectId} count={b} size={50} />
            </>
          ) : (
            <>
              <ObjectGroup objectId={objectId} count={a} size={50} crossed={b} />
              <span style={{ fontSize: 40 * u, fontWeight: 800, color: 'var(--ink-soft)' }}>bớt {b}</span>
            </>
          )}
          <span style={{ fontSize: 64 * u, fontWeight: 800 }}>= ?</span>
        </Row>
      </div>
      <Row>
        {options.map((n) => (
          <Tile key={n} target={n === q.answer} disabled={locked} aria-label={`Số ${n}`} onClick={() => onSubmit({ type: 'VISUAL_ARITHMETIC', value: n })}>
            <NumberGlyph n={n} />
          </Tile>
        ))}
      </Row>
    </div>
  );
}

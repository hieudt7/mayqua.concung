import { useUnit } from '@/shared/hooks/UnitContext';
import { ObjectImg } from '../components/Glyph';
import { Row, Tile, type GameProps } from './gameKit';

export function MissingLetterGame({ q, locked, onSubmit }: GameProps<'MISSING_LETTER'>) {
  const { objectId, word, missingIndex, options } = q.payload;
  const u = useUnit();
  return (
    <div style={{ display: 'grid', gap: 26, justifyItems: 'center' }}>
      <div className="card"><ObjectImg id={objectId} size={150} /></div>
      <Row gap={10}>
        {[...word].map((ch, i) =>
          i === missingIndex ? (
            <div key={i} aria-label="Chữ còn thiếu" style={{ width: 100 * u, height: 130 * u, borderRadius: 24, border: '6px dashed var(--lilac-deep)', background: '#ffffffcc' }} />
          ) : (
            <span key={i} style={{ fontSize: 96 * u, fontWeight: 800, lineHeight: 1.2 }}>{ch}</span>
          ),
        )}
      </Row>
      <Row>
        {options.map((o) => (
          <Tile key={o} target={o === q.answer} disabled={locked} aria-label={`Chữ ${o}`} onClick={() => onSubmit({ type: 'MISSING_LETTER', value: o })} style={{ fontSize: 72 * u, fontWeight: 800 }}>{o}</Tile>
        ))}
      </Row>
    </div>
  );
}

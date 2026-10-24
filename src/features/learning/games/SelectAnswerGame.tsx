import { useUnit } from '@/shared/hooks/UnitContext';
import { StimulusView } from '../components/Glyph';
import { Row, Tile, type GameProps } from './gameKit';

export function SelectAnswerGame({ q, locked, onSubmit }: GameProps<'SELECT_ANSWER'>) {
  const { stimulus, options } = q.payload;
  const u = useUnit();
  return (
    <div style={{ display: 'grid', gap: 28, justifyItems: 'center' }}>
      {stimulus && (
        <div className="card" style={{ minWidth: 220 * u, display: 'grid', placeItems: 'center' }}>
          <StimulusView s={stimulus} size={1.5} />
        </div>
      )}
      <Row>
        {options.map((o) => (
          <Tile key={o.id} target={o.id === q.answer} disabled={locked} onClick={() => onSubmit({ type: 'SELECT_ANSWER', value: o.id })}>
            <StimulusView s={o.item} />
          </Tile>
        ))}
      </Row>
    </div>
  );
}

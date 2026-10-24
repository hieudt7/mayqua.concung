import { useUnit } from '@/shared/hooks/UnitContext';
import { ObjectGroup } from '../components/Glyph';
import { Tile, type GameProps } from './gameKit';

export function CompareGroupsGame({ q, locked, onSubmit }: GameProps<'COMPARE_GROUPS'>) {
  const { objectId, left, right } = q.payload;
  const u = useUnit();
  return (
    <div style={{ display: 'flex', gap: 28, justifyContent: 'center', flexWrap: 'wrap' }}>
      {([['left', left], ['right', right]] as const).map(([side, count]) => (
        <Tile key={side} target={side === q.answer} disabled={locked} aria-label={`Bên ${side === 'left' ? 'trái' : 'phải'}`} onClick={() => onSubmit({ type: 'COMPARE_GROUPS', value: side })} style={{ minWidth: 300 * u, minHeight: 260 * u, padding: 22 * u }}>
          <ObjectGroup objectId={objectId} count={count} size={52} />
        </Tile>
      ))}
    </div>
  );
}

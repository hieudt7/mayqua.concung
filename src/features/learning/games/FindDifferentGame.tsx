import { useUnit } from '@/shared/hooks/UnitContext';
import { LetterGlyph } from '../components/Glyph';
import { Tile, type GameProps } from './gameKit';

export function FindDifferentGame({ q, locked, onSubmit }: GameProps<'FIND_DIFFERENT'>) {
  const { base, odd, tiles, oddIndex } = q.payload;
  const u = useUnit();
  return (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 'min(18px, 2.4vw)', justifyContent: 'center', maxWidth: 560, margin: '0 auto' }}>
      {Array.from({ length: tiles }, (_, i) => (
        <Tile key={i} target={i === q.answer} disabled={locked} aria-label={`Chữ thứ ${i + 1}`} onClick={() => onSubmit({ type: 'FIND_DIFFERENT', value: i })} style={{ minHeight: 170 * u }}>
          <LetterGlyph letter={i === oddIndex ? odd : base} height={110} />
        </Tile>
      ))}
    </div>
  );
}

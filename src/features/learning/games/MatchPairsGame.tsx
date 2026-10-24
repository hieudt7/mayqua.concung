import { useMemo, useState } from 'react';
import { useUnit } from '@/shared/hooks/UnitContext';
import { StimulusView } from '../components/Glyph';
import { Tile, type GameProps } from './gameKit';

const COLORS = ['var(--pink-deep)', 'var(--sky-deep)', 'var(--mint-deep)'];

export function MatchPairsGame({ q, locked, onSubmit }: GameProps<'MATCH_PAIRS'>) {
  const pairs = q.payload.pairs;
  const u = useUnit();
  // Right column is the left order rotated by one, so it never lines up with the left column.
  const rightOrder = useMemo(() => [...pairs.slice(1), ...pairs.slice(0, 1)], [pairs]);
  const [leftSel, setLeftSel] = useState<string | null>(null);
  const [map, setMap] = useState<Record<string, string>>({});
  const nextLeft = pairs.find((p) => map[p.id] !== q.answer[p.id])?.id;
  const colorOf = (leftId: string) => COLORS[Object.keys(map).indexOf(leftId) % COLORS.length];
  const rightTaken = (rightId: string) => Object.entries(map).find(([, r]) => r === rightId)?.[0];

  const pickLeft = (id: string) => {
    if (locked) return;
    if (map[id]) {
      const { [id]: _drop, ...rest } = map;
      setMap(rest);
    }
    setLeftSel(id);
  };
  const pickRight = (id: string) => {
    if (locked || !leftSel) return;
    const holder = rightTaken(id);
    const next = { ...map };
    if (holder) delete next[holder];
    next[leftSel] = id;
    setMap(next);
    setLeftSel(null);
    if (Object.keys(next).length === pairs.length) onSubmit({ type: 'MATCH_PAIRS', value: next });
  };

  return (
    <div style={{ display: 'flex', gap: 'clamp(16px, 6vw, 48px)', justifyContent: 'center', alignItems: 'flex-start', flexWrap: 'wrap' }}>
      <div style={{ display: 'grid', gap: 16 * u }}>
        {pairs.map((p) => (
          <Tile key={p.id} target={!leftSel && p.id === nextLeft} selected={leftSel === p.id} disabled={locked} onClick={() => pickLeft(p.id)} ring={map[p.id] ? colorOf(p.id) : undefined}>
            <StimulusView s={p.left} />
          </Tile>
        ))}
      </div>
      <div style={{ display: 'grid', gap: 16 * u }}>
        {rightOrder.map((p) => {
          const holder = rightTaken(p.id);
          return (
            <Tile key={p.id} target={!!leftSel && p.id === q.answer[leftSel]} disabled={locked || !leftSel} onClick={() => pickRight(p.id)} ring={holder ? colorOf(holder) : undefined} style={{ opacity: !leftSel && !holder ? 0.85 : 1 }}>
              <StimulusView s={p.right} />
            </Tile>
          );
        })}
      </div>
    </div>
  );
}

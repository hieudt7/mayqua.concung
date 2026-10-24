import { useState } from 'react';
import { useUnit } from '@/shared/hooks/UnitContext';
import { ObjectImg } from '../components/Glyph';
import { Row, Tile, type GameProps } from './gameKit';

const Slot = ({ value, label }: { value: string | null; label: string }) => {
  const u = useUnit();
  return <div aria-label={label} style={{ minWidth: 120 * u, height: 130 * u, padding: '0 18px', borderRadius: 28, border: '6px dashed var(--lilac-deep)', background: '#ffffffcc', display: 'grid', placeItems: 'center', fontSize: 64 * u, fontWeight: 800 }}>{value}</div>;
};

export function BuildSyllableGame({ q, locked, onSubmit }: GameProps<'BUILD_SYLLABLE'>) {
  const { objectId, onsets, rhymes } = q.payload;
  const [onset, setOnset] = useState<string | null>(null);
  const [rhyme, setRhyme] = useState<string | null>(null);
  const u = useUnit();
  const choose = (kind: 'onset' | 'rhyme', v: string) => {
    if (locked) return;
    const o = kind === 'onset' ? v : onset;
    const r = kind === 'rhyme' ? v : rhyme;
    if (kind === 'onset') setOnset(v);
    else setRhyme(v);
    if (o && r) onSubmit({ type: 'BUILD_SYLLABLE', value: { onset: o, rhyme: r } });
  };
  return (
    <div style={{ display: 'grid', gap: 22, justifyItems: 'center' }}>
      <div className="card"><ObjectImg id={objectId} size={150} /></div>
      <Row gap={10}>
        <Slot value={onset} label="Phần đầu" />
        <span style={{ fontSize: 48 * u, fontWeight: 800 }}>+</span>
        <Slot value={rhyme} label="Phần sau" />
      </Row>
      <Row>
        {onsets.map((o) => (
          <Tile key={o} target={o === q.answer.onset && onset !== o} selected={onset === o} disabled={locked} onClick={() => choose('onset', o)} style={{ fontSize: 56 * u, fontWeight: 800, background: '#e9f6ff' }}>{o}</Tile>
        ))}
      </Row>
      <Row>
        {rhymes.map((r) => (
          <Tile key={r} target={r === q.answer.rhyme && rhyme !== r} selected={rhyme === r} disabled={locked} onClick={() => choose('rhyme', r)} style={{ fontSize: 56 * u, fontWeight: 800, background: '#fff0f6' }}>{r}</Tile>
        ))}
      </Row>
    </div>
  );
}

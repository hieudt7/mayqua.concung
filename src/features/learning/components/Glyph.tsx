import { objectSrc, numberSrc } from '@/shared/lib/assets';
import { useUnit } from '@/shared/hooks/UnitContext';
import { letterGeometry } from './letterGeometry';
import type { Stimulus } from '../types';

/**
 * `height` is the height of the base glyph, so a letter with a diacritic keeps the same letter size as its plain
 * neighbours (the mark sits in extra space above/beside). Pass `boxHeight` to size the whole viewBox instead.
 */
export function LetterGlyph({ letter, height = 120, boxHeight, faded = false, label }: { letter: string; height?: number; boxHeight?: number; faded?: boolean; label?: string }) {
  const g = letterGeometry(letter);
  const u = useUnit();
  const [x, y, w, h] = g.viewBox;
  const total = boxHeight ?? (height * u * h) / g.glyph.h;
  return (
    <svg viewBox={`${x} ${y} ${w} ${h}`} height={total} width={(total * w) / h} role="img" aria-label={label ?? `Chữ ${letter}`} style={{ opacity: faded ? 0.6 : 1, overflow: 'visible' }}>
      <image href={g.src} x={g.glyph.x} y={g.glyph.y} width={g.glyph.w} height={g.glyph.h} />
      {g.marks.map((m, i) => (
        <path key={i} d={m.d} fill="none" stroke={m.color === 'outline' ? g.outlineColor : g.fillColor} strokeWidth={m.width} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </svg>
  );
}

export function LowerGlyph({ letter, size: base = 96 }: { letter: string; size?: number }) {
  const size = base * useUnit();
  return (
    <span
      role="img"
      aria-label={`Chữ ${letter} thường`}
      style={{ fontSize: size, lineHeight: 1, fontWeight: 800, color: '#fff', WebkitTextStroke: '8px var(--lilac-deep)', paintOrder: 'stroke fill', textShadow: '0 4px 0 rgba(107,74,94,.2)' }}
    >
      {letter}
    </span>
  );
}

export function NumberGlyph({ n, height: base = 110 }: { n: number; height?: number }) {
  const height = base * useUnit();
  return <img src={numberSrc(n)} alt={`Số ${n}`} height={height} style={{ height, width: 'auto' }} draggable={false} />;
}

export function ObjectImg({ id, size: base = 72 }: { id: string; size?: number }) {
  const size = base * useUnit();
  return <img src={objectSrc(id)} alt="" width={size} height={size} style={{ width: size, height: size, objectFit: 'contain' }} draggable={false} />;
}

export function ObjectGroup({ objectId, count, size: base = 56, crossed = 0 }: { objectId: string; count: number; size?: number; crossed?: number }) {
  const u0 = useUnit();
  const size = base * u0;
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, justifyContent: 'center', maxWidth: size * 5 + 30 }} role="img" aria-label={`${count} vật`}>
      {Array.from({ length: count }, (_, i) => (
        <span key={i} style={{ position: 'relative', display: 'inline-block', opacity: i < crossed ? 0.35 : 1 }}>
          <ObjectImg id={objectId} size={size / u0} />
          {i < crossed && <span style={{ position: 'absolute', inset: 0, display: 'grid', placeItems: 'center', fontSize: size * 0.9, color: 'var(--pink-deep)', fontWeight: 800 }}>✕</span>}
        </span>
      ))}
    </div>
  );
}

export function StimulusView({ s, size = 1 }: { s: Stimulus; size?: number }) {
  switch (s.kind) {
    case 'letter':
      return <LetterGlyph letter={s.value} height={110 * size} />;
    case 'lower':
      return <LowerGlyph letter={s.value} size={90 * size} />;
    case 'number':
      return <NumberGlyph n={s.value} height={100 * size} />;
    case 'object':
      return <ObjectImg id={s.value} size={140 * size} />;
    case 'group':
      return <ObjectGroup objectId={s.objectId} count={s.count} size={44 * size} />;
    case 'text':
      return <span style={{ fontSize: 48 * size, fontWeight: 800 }}>{s.value}</span>;
  }
}

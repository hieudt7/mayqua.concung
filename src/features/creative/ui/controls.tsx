import type { ReactNode } from 'react';
import { T } from '@/features/dollhouse/ui/theme';
import { useViewport } from '@/shared/hooks/useViewport';

const useTight = () => { const v = useViewport(); return v.compact || v.short; };

export function ToolBtn({ emoji, icon, label, active, onClick, disabled }: { emoji?: string; /** Replaces the emoji (e.g. a brush drawn in the current colour). */ icon?: (size: number) => ReactNode; label: string; active?: boolean; onClick: () => void; disabled?: boolean }) {
  const tight = useTight();
  return (
    <button type="button" aria-pressed={active} disabled={disabled} onClick={onClick} style={{ display: 'grid', placeItems: 'center', gap: 2, minWidth: tight ? 58 : 68, padding: tight ? '4px 6px' : '8px 10px', borderRadius: 20, border: `${tight ? 3 : 4}px solid ${active ? T.pinkDeep : '#fff'}`, background: active ? '#ffe3ee' : '#fff', boxShadow: T.shadow, color: T.ink, fontWeight: 800, fontSize: tight ? 12 : 14, cursor: disabled ? 'default' : 'pointer', opacity: disabled ? 0.4 : 1, flex: '0 0 auto', transform: active ? 'translateY(-3px)' : undefined, transition: 'transform .12s' }}>
      {icon ? icon(tight ? 30 : 40) : <span aria-hidden style={{ fontSize: tight ? 22 : 28, lineHeight: 1 }}>{emoji}</span>}
      {label}
    </button>
  );
}

export function Swatches({ colors, value, onPick, names = {}, size }: { colors: readonly string[]; value: string; onPick: (c: string) => void; names?: Record<string, string>; size?: number }) {
  const tight = useTight();
  const px = size ?? (tight ? 36 : 46);
  return (
    <div role="radiogroup" aria-label="Chọn màu" style={{ display: 'flex', gap: 8, flexWrap: 'wrap', justifyContent: 'center' }}>
      {colors.map((c) => {
        const on = c === value;
        return (
          <button key={c} type="button" role="radio" aria-checked={on} aria-label={`Màu ${names[c] ?? c}`} onClick={() => onPick(c)} style={{ width: px, height: px, borderRadius: '50%', border: `${on ? 5 : 3}px solid ${on ? T.ink : '#fff'}`, background: c, boxShadow: on ? `0 0 0 3px #fff, ${T.shadow}` : T.shadow, cursor: 'pointer', padding: 0, transform: on ? 'scale(1.15)' : undefined, transition: 'transform .12s' }} />
        );
      })}
    </div>
  );
}

export function Chips<V extends string>({ items, value, onPick, label }: { items: { id: V; label: string }[]; value: V; onPick: (v: V) => void; label: string }) {
  const tight = useTight();
  return (
    <div role="radiogroup" aria-label={label} style={{ display: 'flex', gap: 6, justifyContent: 'center', flexWrap: 'wrap' }}>
      {items.map((it) => (
        <button key={it.id} type="button" role="radio" aria-checked={it.id === value} onClick={() => onPick(it.id)} style={{ padding: tight ? '6px 12px' : '8px 16px', borderRadius: 999, border: 0, background: it.id === value ? T.pink : '#fff', color: it.id === value ? '#fff' : T.ink, fontWeight: 800, fontSize: tight ? 13 : 15, boxShadow: T.shadow, cursor: 'pointer' }}>{it.label}</button>
      ))}
    </div>
  );
}

/** Centered question/answer sheet (reuses the app's modal look). */
export function Sheet({ title, children, tone = 'good' }: { title: string; children: ReactNode; tone?: 'good' | 'reveal' }) {
  return (
    <div className="modal-backdrop">
      <div role="alertdialog" aria-modal="true" aria-label={title} className={`sheet ${tone}`}>
        <h2>{title}</h2>
        {children}
      </div>
    </div>
  );
}

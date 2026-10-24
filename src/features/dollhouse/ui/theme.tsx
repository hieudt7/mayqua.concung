import type { ButtonHTMLAttributes, CSSProperties, ReactNode } from 'react';
import { Icon } from './icons';

export const T = {
  ink: '#6b4a5e',
  soft: '#9a7b8c',
  pink: '#ffb3cf',
  pinkDeep: '#f27fa8',
  panel: 'rgba(255,255,255,0.96)',
  shadow: '0 6px 18px rgba(150,90,120,0.18)',
  line: '#f1e3ea',
  blue: '#e4ecff',
} as const;

export const panelStyle: CSSProperties = { background: T.panel, borderRadius: 28, boxShadow: T.shadow, border: '3px solid #fff' };

/** Round white icon button (top bar, zoom rail). */
export function RoundBtn({ icon, label, size = 56, active, tint, children, ...rest }: { icon?: string; label: string; size?: number; active?: boolean; tint?: string; children?: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  return (
    <button type="button" aria-label={label} title={label} {...rest} style={{ width: size, height: size, borderRadius: '50%', border: 0, background: active ? T.pink : '#fff', color: tint ?? (active ? '#fff' : T.ink), boxShadow: T.shadow, display: 'grid', placeItems: 'center', padding: 0, opacity: rest.disabled ? 0.45 : 1, cursor: rest.disabled ? 'default' : 'pointer', flex: '0 0 auto', ...rest.style }}>
      {icon ? <Icon name={icon} size={Math.round(size * 0.5)} /> : children}
    </button>
  );
}

export const Chip = ({ active, children, onClick, compact }: { active?: boolean; children: ReactNode; onClick: () => void; compact?: boolean }) => (
  <button type="button" onClick={onClick} aria-pressed={active} style={{ display: 'inline-flex', alignItems: 'center', gap: 6, padding: compact ? '6px 12px' : '8px 16px', borderRadius: 999, border: 0, background: active ? T.pink : 'transparent', color: active ? '#fff' : T.ink, fontWeight: 800, fontSize: compact ? 14 : 16, whiteSpace: 'nowrap', flex: '0 0 auto', cursor: 'pointer', textShadow: active ? '0 1px 0 rgba(0,0,0,.12)' : undefined }}>{children}</button>
);

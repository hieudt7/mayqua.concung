import type { ButtonHTMLAttributes, ReactNode } from 'react';
import { useUnit } from '@/shared/hooks/UnitContext';
import type { GameType, QuestionBase } from '../types';
import type { Response } from '../engine/AnswerValidator';

export interface GameProps<T extends GameType> {
  q: QuestionBase<T>;
  /** True while feedback is on screen or the question is finished: ignore input. */
  locked: boolean;
  onSubmit: (r: Extract<Response, { type: T }>) => void;
}

export function Tile({ selected, state, ring, target, children, style, ...rest }: { /** The tile to press next: highlighted when the hint cue is on. */ target?: boolean; selected?: boolean; state?: 'good' | 'bad' | null; /** Explicit border colour (e.g. a matched pair). */ ring?: string; children: ReactNode } & ButtonHTMLAttributes<HTMLButtonElement>) {
  const u = useUnit();
  return (
    <button
      type="button"
      {...rest}
      data-target={target || undefined}
      style={{
        position: 'relative',
        minWidth: Math.max(80, 120 * u),
        minHeight: Math.max(84, 132 * u),
        padding: 14 * u,
        borderRadius: 32,
        border: `6px solid ${ring ?? (state === 'good' ? 'var(--good)' : state === 'bad' ? 'var(--oops)' : selected ? 'var(--sun-deep)' : '#fff')}`,
        background: selected ? '#fff6d8' : '#ffffffee',
        boxShadow: '0 6px 0 #e2d3da',
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        transition: 'transform .1s',
        transform: selected ? 'scale(1.06)' : undefined,
        ...style,
      }}
    >
      {children}
    </button>
  );
}

export const Row = ({ children, gap = 18 }: { children: ReactNode; gap?: number }) => (
  <div style={{ display: 'flex', flexWrap: 'wrap', gap: `min(${gap}px, 2.4vw)`, justifyContent: 'center', alignItems: 'center' }}>{children}</div>
);

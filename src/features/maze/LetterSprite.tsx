import type { CSSProperties } from 'react';
import { letterHeightFactor, letterRatio, letterStrip, type LetterState } from './assets';

/**
 * An animated letter: a strip of 8 frames played with CSS steps(). `height` is the height of a standing letter; the frames
 * of every letter are sized from it, so a letter keeps its size when it changes from idle to walking. `still` shows
 * the first frame only (a letter in a list).
 */
export function LetterSprite({ letter, state = 'idle', height, still = false, label, className = '', style }: { letter: string; state?: LetterState; height: string; still?: boolean; label?: string; className?: string; style?: CSSProperties }) {
  const f = letterHeightFactor(letter, state);
  const css = {
    height: `calc(${height} * ${f})`,
    width: `calc(${height} * ${f * letterRatio(letter, state)})`,
    backgroundImage: `url(${letterStrip(letter, state)})`,
    '--dur': state === 'walk' ? '0.6s' : '1.6s',
    ...style,
  } as CSSProperties;
  return <span key={state} className={`mz-strip ${still ? 'still' : ''} ${className}`} style={css} role="img" aria-label={label ?? `Chữ ${letter}`} />;
}

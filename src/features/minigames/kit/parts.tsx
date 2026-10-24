import type { CSSProperties } from 'react';
import { assetManifest } from '@/shared/lib/assets';
import { Abs } from './KitStage';
import type { Box } from './layouts';

import { VI_LETTERS } from '@/features/learning/content/viLetters';

/** How a letter's name is read aloud; F J W Z are not Vietnamese letters but the kit's keyboard has them. */
const FOREIGN_NAMES: Record<string, string> = { F: 'ép', J: 'gi', W: 'vê kép', Z: 'dét' };
export const spokenLetter = (l: string): string => VI_LETTERS.find((x) => x.upper === l)?.spoken ?? FOREIGN_NAMES[l] ?? l;

export const LETTERS_AZ = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
type L = { colored: string; outline: string; w: number; h: number };
export const kitLetter = (l: string): L => (assetManifest.letters as unknown as Record<string, L>)[l];

/** The design draws each letter at 0.413 of the kit glyph's own size on the keyboard. */
const KEY_SCALE = 0.413;

/** Kit letter centred in a box at design scale (box = the frame it sits in). */
export function LetterIn({ letter, box, scale = KEY_SCALE, dy = -3, style }: { letter: string; box: Box; scale?: number; dy?: number; style?: CSSProperties }) {
  const g = kitLetter(letter);
  const w = g.w * scale;
  const h = g.h * scale;
  return <img src={g.colored} alt="" draggable={false} style={{ position: 'absolute', left: box.x + (box.w - w) / 2, top: box.y + (box.h - h) / 2 + dy, width: w, height: h, pointerEvents: 'none', ...style }} />;
}

/** The design's A–Z keyboard: frames come from the extracted key template, positions from the design. */
export function KitKeyboard({ gameId, keys, onKey, selected, disabled, done, target }: { /** Letter to highlight when the hint cue is on. */ target?: string; gameId: string; keys: Box[]; onKey: (l: string, el: HTMLElement) => void; selected?: string | null; disabled?: boolean; done?: Set<string> }) {
  return (
    <>
      {LETTERS_AZ.map((l, i) => {
        const b = keys[i];
        const sel = selected === l;
        return (
          <button key={l} type="button" aria-label={`Chữ ${l}`} aria-pressed={sel} disabled={disabled} onClick={(e) => onKey(l, e.currentTarget)} className="kit-key" data-target={target === l || undefined} style={{ position: 'absolute', left: b.x, top: b.y, width: b.w, height: b.h, padding: 0, border: 0, background: 'none', filter: sel ? 'drop-shadow(0 0 10px #f5b942)' : undefined, transform: sel ? 'scale(1.06)' : undefined, opacity: done?.has(l) ? 0.55 : 1 }}>
            <img src={`/assets/kit/${gameId}/key.svg`} alt="" draggable={false} style={{ width: '100%', height: '100%', display: 'block' }} />
            <LetterIn letter={l} box={{ x: 0, y: 0, w: b.w, h: b.h }} />
          </button>
        );
      })}
    </>
  );
}

export { Abs };

import { objectSrc, numberSrc } from '@/shared/lib/assets';

/** Picture centred and contained in a design box (the object SVGs are trimmed to their drawing). */
export function ObjIn({ id, box, pad = 0, style }: { id: string; box: Box; pad?: number; style?: CSSProperties }) {
  return <img src={objectSrc(id)} alt="" draggable={false} style={{ position: 'absolute', left: box.x + pad, top: box.y + pad, width: box.w - 2 * pad, height: box.h - 2 * pad, objectFit: 'contain', pointerEvents: 'none', ...style }} />;
}
/** Kit number glyph centred and contained in a design box. */
export function NumIn({ n, box, style }: { n: number; box: Box; style?: CSSProperties }) {
  return <img src={numberSrc(n)} alt={`Số ${n}`} draggable={false} style={{ position: 'absolute', left: box.x, top: box.y, width: box.w, height: box.h, objectFit: 'contain', pointerEvents: 'none', ...style }} />;
}
/** Transparent hit area over a design box. */
export function Hit({ b, label, onClick, disabled, target, style, children }: { target?: boolean; b: Box; label: string; onClick: (el: HTMLElement) => void; disabled?: boolean; style?: CSSProperties; children?: React.ReactNode }) {
  return (
    <button type="button" aria-label={label} disabled={disabled} data-target={target || undefined} onClick={(e) => onClick(e.currentTarget)} style={{ position: 'absolute', left: b.x, top: b.y, width: b.w, height: b.h, padding: 0, border: 0, background: 'none', cursor: disabled ? 'default' : 'pointer', borderRadius: 24, ...style }}>{children}</button>
  );
}
export const insetBox = (b: Box, dx: number, dy: number, dw = 0, dh = 0): Box => ({ x: b.x + dx, y: b.y + dy, w: b.w - dw - 2 * dx, h: b.h - dh - 2 * dy });

/** Content area of a kit answer frame (188×221 or 276×234 including its 9px shadow). */
export const numBox = (f: Box): Box => ({ x: f.x + 14, y: f.y + 12, w: f.w - 28, h: f.h - 36 });

/** Loose pile of `n` pictures inside a design region (the design stacks them with overlap). */
export function Pile({ region, n, id, size }: { region: Box; n: number; id: string; size?: number }) {
  const cols = n <= 2 ? n : n <= 4 ? 2 : 3;
  const rows = Math.ceil(n / cols);
  const cw = region.w / cols;
  const ch = region.h / rows;
  const s = size ?? Math.min(cw * 1.12, ch * 1.12, 150);
  return (
    <>
      {Array.from({ length: n }, (_, i) => {
        const c = i % cols;
        const r = Math.floor(i / cols);
        const rowCount = r === rows - 1 ? n - r * cols : cols;
        const off = ((cols - rowCount) * cw) / 2; // centre a short last row
        return <ObjIn key={i} id={id} box={{ x: region.x + off + c * cw + (cw - s) / 2, y: region.y + r * ch + (ch - s) / 2 + (c % 2 ? 10 : -6), w: s, h: s }} />;
      })}
    </>
  );
}

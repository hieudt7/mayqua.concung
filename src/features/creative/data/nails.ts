import type { ArtDocument, PaintRegion, UnderlayShape } from '../painting/types';
import { ell, rrect } from './shapes';

export type NailShape = 'round' | 'square' | 'oval' | 'almond';
export type Hand = 'right' | 'left';

export const NAIL_SHAPES: { id: NailShape; label: string }[] = [
  { id: 'round', label: 'Tròn' },
  { id: 'square', label: 'Vuông' },
  { id: 'oval', label: 'Bầu dục' },
  { id: 'almond', label: 'Nhọn' },
];
export const HANDS: { id: Hand; label: string }[] = [{ id: 'right', label: 'Tay phải' }, { id: 'left', label: 'Tay trái' }];

/** Polish colours: 12 glossy shades. */
export const POLISH = ['#ff6b81', '#ff4757', '#ff9f43', '#ffd93d', '#7bed9f', '#2ed573', '#70a1ff', '#5352ed', '#a29bfe', '#ff9ff3', '#f8c291', '#ffffff'] as const;

export const STICKERS = ['⭐', '💖', '🌸', '🦋', '🍓', '🌈', '🎀', '✨', '🐱', '🐰', '🍭', '🌼', '💎', '🍒', '🐥', '🌙', '☁️', '🍀', '🧁', '🦄'] as const;

/** Nail outline centred on (0,0), tip at the top. Pre-authored shapes, never inferred from an image. */
export function nailPath(shape: NailShape, w: number, h: number): string {
  const x = w / 2;
  const y = h / 2;
  switch (shape) {
    case 'square':
      return rrect(-x, -y, w, h, 7);
    case 'oval':
      return ell(0, 0, x, y);
    case 'almond':
      return `M${-x} ${y}L${-x} ${h * 0.05}Q${-x} ${-h * 0.25} 0 ${-y}Q${x} ${-h * 0.25} ${x} ${h * 0.05}L${x} ${y}Z`;
    default:
      return `M${-x} ${y}L${-x} ${-y + x}A${x} ${x} 0 0 1 ${x} ${-y + x}L${x} ${y}Z`;
  }
}

const SKIN = '#ffd9c2';
const FINGERS = [
  { left: 172, top: 228 },
  { left: 238, top: 196 },
  { left: 304, top: 222 },
  { left: 370, top: 272 },
];
const FINGER_W = 58;
const NAIL = { w: 40, h: 52 };
const THUMB = { cx: 112, cy: 478, angle: -34, len: 170, w: 62 };

/** One cartoon hand (back view) with five nail regions; the left hand is the right one mirrored. */
export function buildNailDoc(hand: Hand, shape: NailShape): ArtDocument {
  const mirror = hand === 'left' ? 'translate(600 0) scale(-1 1) ' : '';
  const tf = (s = '') => (mirror + s).trim() || undefined;
  const underlay: UnderlayShape[] = [
    { d: rrect(150, 330, 300, 270, 100), fill: SKIN, transform: tf() },
    { d: rrect(-THUMB.w / 2, -THUMB.len / 2, THUMB.w, THUMB.len, THUMB.w / 2), fill: SKIN, transform: tf(`translate(${THUMB.cx} ${THUMB.cy}) rotate(${THUMB.angle})`) },
    ...FINGERS.map((f) => ({ d: rrect(f.left, f.top, FINGER_W, 430 - f.top, FINGER_W / 2), fill: SKIN, transform: tf() })),
  ];
  const nails: PaintRegion[] = [
    ...FINGERS.map((f, i): PaintRegion => ({
      id: `nail-${i + 1}`,
      label: ['ngón trỏ', 'ngón giữa', 'ngón áp út', 'ngón út'][i],
      d: nailPath(shape, NAIL.w, NAIL.h),
      transform: tf(`translate(${f.left + FINGER_W / 2} ${f.top + 16 + NAIL.h / 2})`),
      initialColor: '#ffe7dc', paintable: true, z: i + 1,
    })),
    {
      id: 'nail-0', label: 'ngón cái', d: nailPath(shape, NAIL.w + 6, NAIL.h + 6),
      transform: tf(`translate(${THUMB.cx} ${THUMB.cy}) rotate(${THUMB.angle}) translate(0 ${-THUMB.len / 2 + 16 + (NAIL.h + 6) / 2})`),
      initialColor: '#ffe7dc', paintable: true, z: 0,
    },
  ];
  return { schemaVersion: 1, id: `nails-${hand}`, revision: 1, title: 'Tiệm Nail', width: 600, height: 640, viewBox: hand === 'left' ? [130, 175, 460, 440] : [10, 175, 460, 440], stickerSize: 30, backgroundColor: '#fff4f8', regions: nails, outline: [], underlay };
}

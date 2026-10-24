import type { PaintRegion } from '../painting/types';

const f = (n: number) => +n.toFixed(2);
const rad = (deg: number) => (deg * Math.PI) / 180;

/** Ellipse as path data; `rot` turns the rx axis by that many degrees around the centre. */
export function ell(cx: number, cy: number, rx: number, ry: number, rot = 0): string {
  const c = Math.cos(rad(rot));
  const s = Math.sin(rad(rot));
  const p = (dx: number) => `${f(cx + dx * c)} ${f(cy + dx * s)}`;
  return `M${p(-rx)}A${rx} ${ry} ${rot} 1 0 ${p(rx)}A${rx} ${ry} ${rot} 1 0 ${p(-rx)}Z`;
}
export const circ = (cx: number, cy: number, r: number) => ell(cx, cy, r, r);
export function rrect(x: number, y: number, w: number, h: number, r = 0): string {
  const k = Math.min(r, w / 2, h / 2);
  return `M${x + k} ${y}H${x + w - k}A${k} ${k} 0 0 1 ${x + w} ${y + k}V${y + h - k}A${k} ${k} 0 0 1 ${x + w - k} ${y + h}H${x + k}A${k} ${k} 0 0 1 ${x} ${y + h - k}V${y + k}A${k} ${k} 0 0 1 ${x + k} ${y}Z`;
}
export const poly = (pts: [number, number][]) => `M${pts.map((p) => p.join(' ')).join('L')}Z`;

/** Region builder: ids and drawing order come from the call order. */
export function regionsOf(list: [id: string, d: string, label?: string][], initial = '#ffffff'): PaintRegion[] {
  return list.map(([id, d, label], i) => ({ id, d, label, initialColor: initial, paintable: true, z: i + 1 }));
}

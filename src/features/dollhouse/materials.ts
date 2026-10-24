import * as THREE from 'three';
import type { FloorMaterial, WallColor } from './types';

/** Flat wall colours (the mock's "Màu tường" row). */
export const wallColors: WallColor[] = [
  { id: 'w-pink', name: 'Hồng phấn', hex: '#ffd6e7' },
  { id: 'w-coral', name: 'San hô', hex: '#ffb0a5' },
  { id: 'w-yellow', name: 'Vàng kem', hex: '#ffe9a8' },
  { id: 'w-green', name: 'Xanh lá', hex: '#cdeab8' },
  { id: 'w-blue', name: 'Xanh trời', hex: '#c6e4ff' },
  { id: 'w-lilac', name: 'Tím nhạt', hex: '#dcd2fa' },
  { id: 'w-rose', name: 'Hồng đậm', hex: '#f4b3d6' },
  { id: 'w-cream', name: 'Kem', hex: '#fbeadb' },
];

export interface Pattern {
  id: string;
  name: string;
  draw: (ctx: CanvasRenderingContext2D, s: number) => void;
}

const star = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string) => {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const rr = i % 2 ? r * 0.45 : r;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fillStyle = fill;
  ctx.fill();
};
const heart = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, fill: string) => {
  ctx.beginPath();
  ctx.moveTo(x, y + r * 0.9);
  ctx.bezierCurveTo(x - r * 1.6, y - r * 0.1, x - r * 0.7, y - r * 1.2, x, y - r * 0.4);
  ctx.bezierCurveTo(x + r * 0.7, y - r * 1.2, x + r * 1.6, y - r * 0.1, x, y + r * 0.9);
  ctx.fillStyle = fill;
  ctx.fill();
};
const cloud = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number) => {
  ctx.fillStyle = '#fff';
  for (const [dx, dy, k] of [[-0.9, 0.2, 0.7], [0, -0.2, 1], [0.9, 0.2, 0.7], [0.3, 0.35, 0.8], [-0.4, 0.35, 0.8]] as const) {
    ctx.beginPath();
    ctx.arc(x + dx * r, y + dy * r, r * k * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
};
const flower = (ctx: CanvasRenderingContext2D, x: number, y: number, r: number, petal: string) => {
  ctx.fillStyle = petal;
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.arc(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.42, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#ffd25e';
  ctx.beginPath();
  ctx.arc(x, y, r * 0.3, 0, Math.PI * 2);
  ctx.fill();
};
const fillBg = (ctx: CanvasRenderingContext2D, s: number, c: string) => {
  ctx.fillStyle = c;
  ctx.fillRect(0, 0, s, s);
};

export const wallpapers: Pattern[] = [
  { id: 'wp-stars', name: 'Ngôi sao', draw: (c, s) => { fillBg(c, s, '#ffeaa8'); star(c, s * 0.3, s * 0.3, s * 0.14, '#ffd25e'); star(c, s * 0.78, s * 0.72, s * 0.14, '#ffd25e'); star(c, s * 0.75, s * 0.2, s * 0.07, '#fff'); star(c, s * 0.22, s * 0.78, s * 0.07, '#fff'); } },
  { id: 'wp-hearts', name: 'Trái tim', draw: (c, s) => { fillBg(c, s, '#ffdbe8'); heart(c, s * 0.3, s * 0.3, s * 0.1, '#ff9fc0'); heart(c, s * 0.75, s * 0.7, s * 0.1, '#ff9fc0'); heart(c, s * 0.75, s * 0.22, s * 0.055, '#fff'); heart(c, s * 0.25, s * 0.78, s * 0.055, '#fff'); } },
  { id: 'wp-clouds', name: 'Đám mây', draw: (c, s) => { fillBg(c, s, '#bfe3ff'); cloud(c, s * 0.3, s * 0.32, s * 0.16); cloud(c, s * 0.75, s * 0.75, s * 0.14); } },
  { id: 'wp-rainbow', name: 'Cầu vồng', draw: (c, s) => { fillBg(c, s, '#ffd0dc'); ['#ff9aa8', '#ffd25e', '#9edba0', '#9fd0ff'].forEach((col, i) => { c.strokeStyle = col; c.lineWidth = s * 0.05; c.beginPath(); c.arc(s / 2, s * 0.78, s * (0.38 - i * 0.06), Math.PI, 0); c.stroke(); }); } },
  { id: 'wp-gingham', name: 'Ca-rô', draw: (c, s) => { fillBg(c, s, '#fff'); c.fillStyle = 'rgba(255,150,185,0.55)'; for (let i = 0; i < 4; i++) { c.fillRect(0, (i * s) / 4, s, s / 8); c.fillRect((i * s) / 4, 0, s / 8, s); } } },
  { id: 'wp-flowers', name: 'Hoa nhỏ', draw: (c, s) => { fillBg(c, s, '#fff1e6'); flower(c, s * 0.28, s * 0.3, s * 0.1, '#ffb3cf'); flower(c, s * 0.74, s * 0.7, s * 0.1, '#ffc27a'); flower(c, s * 0.75, s * 0.2, s * 0.06, '#c9bff5'); flower(c, s * 0.22, s * 0.78, s * 0.06, '#c9bff5'); } },
  { id: 'wp-dots', name: 'Chấm bi', draw: (c, s) => { fillBg(c, s, '#e4dbff'); c.fillStyle = '#fff'; for (const [x, y] of [[0.25, 0.25], [0.75, 0.25], [0.5, 0.75], [0, 0.75], [1, 0.75]]) { c.beginPath(); c.arc(x * s, y * s, s * 0.09, 0, Math.PI * 2); c.fill(); } } },
  { id: 'wp-stripes', name: 'Kẻ sọc', draw: (c, s) => { fillBg(c, s, '#ffe3d3'); c.fillStyle = '#ffc9ad'; for (let i = 0; i < 4; i++) c.fillRect((i * s) / 4, 0, s / 8, s); } },
];

export const floorMaterials: FloorMaterial[] = [
  { id: 'f-wood', name: 'Sàn gỗ', hex: '#f0d3a8' },
  { id: 'f-tile', name: 'Sàn gạch', hex: '#f5e7d6' },
  { id: 'f-carpet', name: 'Thảm sàn', hex: '#ffd2bd' },
  { id: 'f-pink', name: 'Sàn hồng', hex: '#f8c8d8' },
  { id: 'f-mint', name: 'Sàn xanh', hex: '#cfeadb' },
];

export const floorPatterns: Pattern[] = [
  { id: 'f-wood', name: 'Sàn gỗ', draw: (c, s) => { fillBg(c, s, '#f0d3a8'); c.strokeStyle = '#dcb783'; c.lineWidth = 3; for (let i = 0; i < 4; i++) { const y = (i * s) / 4; c.beginPath(); c.moveTo(0, y); c.lineTo(s, y); c.stroke(); const off = i % 2 ? s * 0.25 : s * 0.7; c.beginPath(); c.moveTo(off, y); c.lineTo(off, y + s / 4); c.stroke(); } } },
  { id: 'f-tile', name: 'Sàn gạch', draw: (c, s) => { fillBg(c, s, '#f8ecdc'); c.strokeStyle = '#e6d3bd'; c.lineWidth = 4; c.strokeRect(2, 2, s - 4, s - 4); c.beginPath(); c.moveTo(s / 2, 0); c.lineTo(s / 2, s); c.moveTo(0, s / 2); c.lineTo(s, s / 2); c.stroke(); } },
  { id: 'f-carpet', name: 'Thảm sàn', draw: (c, s) => { fillBg(c, s, '#ffd2bd'); c.fillStyle = 'rgba(255,255,255,0.35)'; for (let i = 0; i < 60; i++) { c.beginPath(); c.arc(((i * 53) % 100) / 100 * s, ((i * 37) % 100) / 100 * s, 2.5, 0, Math.PI * 2); c.fill(); } } },
  { id: 'f-pink', name: 'Sàn hồng', draw: (c, s) => { fillBg(c, s, '#f8c8d8'); c.strokeStyle = '#f2b2c8'; c.lineWidth = 3; c.strokeRect(0, 0, s, s); } },
  { id: 'f-mint', name: 'Sàn xanh', draw: (c, s) => { fillBg(c, s, '#cfeadb'); c.strokeStyle = '#b8dccb'; c.lineWidth = 3; c.strokeRect(0, 0, s, s); } },
];

export const patternById = (id: string): Pattern | undefined => [...wallpapers, ...floorPatterns].find((p) => p.id === id);

const canvasCache = new Map<string, HTMLCanvasElement>();
function patternCanvas(id: string, size: number): HTMLCanvasElement | null {
  const key = `${id}:${size}`;
  const hit = canvasCache.get(key);
  if (hit) return hit;
  const p = patternById(id);
  if (!p || typeof document === 'undefined') return null;
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  if (!ctx) return null;
  p.draw(ctx, size);
  canvasCache.set(key, c);
  return c;
}

/** Small PNG for UI swatches (the same drawing the 3D materials use). Empty string where canvas is unavailable. */
export function swatchUrl(id: string, size = 96): string {
  try {
    return patternCanvas(id, size)?.toDataURL('image/png') ?? '';
  } catch {
    return '';
  }
}

const texCache = new Map<string, THREE.CanvasTexture>();
/** Tiled texture for a wallpaper/floor id. `tiles` is how many times it repeats across the surface. */
export function patternTexture(id: string, repeatX: number, repeatY: number): THREE.CanvasTexture | null {
  const key = `${id}:${repeatX.toFixed(2)}:${repeatY.toFixed(2)}`;
  const hit = texCache.get(key);
  if (hit) return hit;
  const c = patternCanvas(id, 256);
  if (!c) return null;
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeatX, repeatY);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  texCache.set(key, t);
  return t;
}

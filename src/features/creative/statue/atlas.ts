import type * as THREE from 'three';

/** Paint texture size in texels. */
export const TEX = 1024;

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * A paintable statue part: geometry with its `PaintUV`, and where its UVs live in the paint texture. The scanned
 * statues are one mesh using the whole texture; `islands` (texel → island id) keeps a stroke on the UV island it
 * started on so paint never bleeds onto another body part.
 */
export interface StatuePart {
  id: string;
  geometry: THREE.BufferGeometry;
  /** u wraps around the part (sphere-like parts): a stroke crossing the seam continues on the other side. */
  wrapU: boolean;
  rect: Rect;
  pad: number;
  /** Texels covered by one full turn of u (wrapped parts). */
  turnPx: number;
  islands?: Uint16Array;
}

export const triangleCount = (parts: { geometry: THREE.BufferGeometry }[]) => parts.reduce((n, p) => n + (p.geometry.index ? p.geometry.index.count : p.geometry.getAttribute('position').count) / 3, 0);

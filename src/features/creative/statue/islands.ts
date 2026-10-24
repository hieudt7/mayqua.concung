import * as THREE from 'three';
import { TEX } from './atlas';

/**
 * UV islands of a mesh that arrives with its own UVs: triangles that share a vertex are one island. The result is a
 * texel map of island ids (0 = empty texture), dilated by `pad` texels so paint near an island's edge still lands, so
 * that a dab can be clipped to the island it started on and never bleeds onto a neighbouring body part.
 */
export function islandMap(geo: THREE.BufferGeometry, size = TEX, pad = 4): { map: Uint16Array; count: number } {
  const uv = geo.getAttribute('uv');
  const idx = geo.index;
  const n = idx ? idx.count : uv.count;
  const vert = (i: number) => (idx ? idx.getX(i) : i);
  const parent = new Int32Array(uv.count).map((_, i) => i);
  const find = (a: number): number => {
    while (parent[a] !== a) a = parent[a] = parent[parent[a]];
    return a;
  };
  for (let i = 0; i < n; i += 3) {
    const a = find(vert(i));
    parent[find(vert(i + 1))] = a;
    parent[find(vert(i + 2))] = a;
  }
  const ids = new Map<number, number>();
  const map = new Uint16Array(size * size);
  for (let i = 0; i < n; i += 3) {
    const root = find(vert(i));
    let id = ids.get(root);
    if (id === undefined) ids.set(root, (id = ids.size + 1));
    const px = [0, 1, 2].map((k) => [uv.getX(vert(i + k)) * size, (1 - uv.getY(vert(i + k))) * size]);
    const x0 = Math.max(0, Math.floor(Math.min(px[0][0], px[1][0], px[2][0])));
    const x1 = Math.min(size - 1, Math.ceil(Math.max(px[0][0], px[1][0], px[2][0])));
    const y0 = Math.max(0, Math.floor(Math.min(px[0][1], px[1][1], px[2][1])));
    const y1 = Math.min(size - 1, Math.ceil(Math.max(px[0][1], px[1][1], px[2][1])));
    const area = (px[1][0] - px[0][0]) * (px[2][1] - px[0][1]) - (px[2][0] - px[0][0]) * (px[1][1] - px[0][1]);
    if (Math.abs(area) < 1e-9) continue;
    for (let y = y0; y <= y1; y++)
      for (let x = x0; x <= x1; x++) {
        const cx = x + 0.5;
        const cy = y + 0.5;
        const w0 = ((px[1][0] - cx) * (px[2][1] - cy) - (px[2][0] - cx) * (px[1][1] - cy)) / area;
        const w1 = ((px[2][0] - cx) * (px[0][1] - cy) - (px[0][0] - cx) * (px[2][1] - cy)) / area;
        const w2 = 1 - w0 - w1;
        const e = -0.02; // a hair outside the triangle so no texel is left between neighbours
        if (w0 >= e && w1 >= e && w2 >= e) map[y * size + x] = id;
      }
  }
  // grow every island by `pad` texels into empty space (4-neighbour passes)
  for (let pass = 0; pass < pad; pass++) {
    const next = map.slice();
    for (let y = 0; y < size; y++)
      for (let x = 0; x < size; x++) {
        const o = y * size + x;
        if (map[o]) continue;
        next[o] = (x > 0 && map[o - 1]) || (x < size - 1 && map[o + 1]) || (y > 0 && map[o - size]) || (y < size - 1 && map[o + size]) || 0;
      }
    map.set(next);
  }
  return { map, count: ids.size };
}

/** Island id under a UV coordinate (0 when it falls in empty space). */
export const islandAt = (map: Uint16Array, u: number, v: number, size = TEX) => map[Math.min(size - 1, Math.max(0, Math.floor((1 - v) * size))) * size + Math.min(size - 1, Math.max(0, Math.floor(u * size)))];

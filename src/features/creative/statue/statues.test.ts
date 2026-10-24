// @vitest-environment node
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import { TEX, triangleCount } from './atlas';
import { STATUE_HEIGHT, ownUvPart } from './glbStatue';
import { islandAt, islandMap } from './islands';
import { STATUES } from './statues';

describe('the statue list', () => {
  it('offers the fifteen scanned models, with unique ids and names', () => {
    expect(STATUES).toHaveLength(15);
    expect(new Set(STATUES.map((s) => s.id)).size).toBe(15);
    expect(new Set(STATUES.map((x) => x.name)).size).toBe(15);
  });
});

describe('islands', () => {
  it('splits two separate UV quads into two islands and grows them by the padding', () => {
    const g = new THREE.BufferGeometry();
    const uv = [0.1, 0.1, 0.4, 0.1, 0.4, 0.4, 0.1, 0.4, 0.6, 0.6, 0.9, 0.6, 0.9, 0.9, 0.6, 0.9];
    g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(24), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(new Float32Array(uv), 2));
    g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
    const { map, count } = islandMap(g, TEX, 4);
    expect(count).toBe(2);
    const a = islandAt(map, 0.25, 0.25);
    const b = islandAt(map, 0.75, 0.75);
    expect(a).toBeGreaterThan(0);
    expect(b).toBeGreaterThan(0);
    expect(a).not.toBe(b);
    expect(islandAt(map, 0.5, 0.5)).toBe(0); // empty space between them stays empty
    expect(islandAt(map, 0.1 - 2 / TEX, 0.25)).toBe(a); // the 4-texel padding
  });
});

describe.each(STATUES)('scanned statue $id', (def) => {
  it('is web-sized, keeps its own UVs, stands on the floor and has an island map', async () => {
    const buf = readFileSync(join(process.cwd(), `public/assets/statues/new/${def.id}.glb`));
    expect(buf.length).toBeLessThan(2_000_000);
    const gltf = await new Promise<{ scene: THREE.Group }>((res, rej) => new GLTFLoader().parse(buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) as ArrayBuffer, '', res, rej));
    const part = ownUvPart(gltf.scene, def.id);
    const g = part.geometry;
    expect(triangleCount([part])).toBeLessThan(40000);
    expect(g.getAttribute('uv')).toBeDefined();
    g.computeBoundingBox();
    expect(g.boundingBox!.min.y).toBeCloseTo(0, 3);
    expect(g.boundingBox!.max.y).toBeCloseTo(STATUE_HEIGHT, 3);
    const ids = new Set(part.islands!);
    ids.delete(0);
    expect(ids.size).toBeGreaterThan(1);
  }, 60000);
});

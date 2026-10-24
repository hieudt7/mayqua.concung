import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { TEX, type StatuePart } from './atlas';
import { islandMap } from './islands';

/** Height every statue is scaled to (world units), feet on y=0, centred. */
export const STATUE_HEIGHT = 3.4;

/**
 * A single-mesh statue that already has its UV layout (the scanned models of docs/Tô Tượng/new_3D, decimated by
 * scripts/statue-models/prep.mjs). The UVs are used as they are (they form the artist's non-overlapping atlas), the
 * mesh is stood on the floor at STATUE_HEIGHT, and the texel→island map is built for clipping.
 */
export function ownUvPart(scene: THREE.Object3D, id: string): StatuePart {
  scene.updateMatrixWorld(true);
  let geo: THREE.BufferGeometry | null = null;
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (!geo && m.isMesh) {
      geo = m.geometry.clone();
      geo.applyMatrix4(m.matrixWorld);
    }
  });
  if (!geo) throw new Error('no mesh in model');
  const g = geo as THREE.BufferGeometry;
  g.deleteAttribute('color');
  g.computeBoundingBox();
  const b = g.boundingBox!;
  const k = STATUE_HEIGHT / (b.max.y - b.min.y);
  g.translate(-(b.min.x + b.max.x) / 2, -b.min.y, -(b.min.z + b.max.z) / 2);
  g.scale(k, k, k);
  g.computeVertexNormals();
  // the texel→island map costs a second of rasterising: built the first time painting needs it, not for thumbnails
  let map: Uint16Array | undefined;
  return {
    id, geometry: g, wrapU: false, rect: { x: 0, y: 0, w: TEX, h: TEX }, pad: 0, turnPx: 0,
    get islands() {
      return (map ??= islandMap(g).map);
    },
  };
}

const ownCache = new Map<string, Promise<StatuePart>>();
export function loadOwnUvStatue(url: string): Promise<StatuePart[]> {
  let hit = ownCache.get(url);
  if (!hit) {
    hit = new GLTFLoader().loadAsync(url).then((gltf) => ownUvPart(gltf.scene, url));
    ownCache.set(url, hit);
  }
  return hit.then((p) => [p]); // the parsed geometry is shared and never modified
}

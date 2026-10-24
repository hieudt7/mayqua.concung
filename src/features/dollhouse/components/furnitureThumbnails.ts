import * as THREE from 'three';
import { buildFurniture, furnitureColor } from './furnitureBuilder';

/**
 * Renders small PNG previews of the procedural models for Shop/Inventory with ONE shared offscreen renderer
 * (a single extra WebGL context), caching the result per item+colour.
 */
let renderer: THREE.WebGLRenderer | null = null;
const cache = new Map<string, string>();

export function furnitureThumbnail(furnitureId: string, variantId = 'c0', px = 192): string | null {
  const key = `${furnitureId}:${variantId}:${px}`;
  const hit = cache.get(key);
  if (hit) return hit;
  try {
    if (!renderer) {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
      renderer.setPixelRatio(1);
    }
    renderer.setSize(px, px, false);
    const scene = new THREE.Scene();
    scene.add(new THREE.AmbientLight('#ffffff', 1.25), new THREE.HemisphereLight('#fff7ee', '#c9d6f2', 0.5));
    const sun = new THREE.DirectionalLight('#ffffff', 1.7);
    sun.position.set(4, 8, 5);
    scene.add(sun);
    const model = buildFurniture(furnitureId, furnitureColor(furnitureId, variantId));
    scene.add(model);
    const box = new THREE.Box3().setFromObject(model);
    const c = box.getCenter(new THREE.Vector3());
    const r = box.getSize(new THREE.Vector3()).length() * 0.62;
    const cam = new THREE.OrthographicCamera(-r, r, r, -r, 0.1, 50);
    cam.position.set(c.x + 6, c.y + 6, c.z + 6);
    cam.lookAt(c);
    renderer.setClearColor(0x000000, 0);
    renderer.render(scene, cam);
    const url = renderer.domElement.toDataURL('image/png');
    cache.set(key, url);
    return url;
  } catch {
    return null; // WebGL unavailable: callers fall back to a text label
  }
}

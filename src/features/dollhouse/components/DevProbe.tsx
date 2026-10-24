import { useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useDollhouseStore } from '../stores/dollhouseStore';

/** Development only: lets browser tests read the store and project world points to screen pixels. Not rendered in production. */
export function DevProbe() {
  const { camera, gl, invalidate } = useThree();
  const w = window as unknown as Record<string, unknown>;
  w.__dollhouse = useDollhouseStore;
  w.__project = (x: number, y: number, z: number) => {
    camera.updateMatrixWorld();
    const v = new THREE.Vector3(x, y, z).project(camera);
    const r = gl.domElement.getBoundingClientRect();
    return { x: r.left + ((v.x + 1) / 2) * r.width, y: r.top + ((1 - v.y) / 2) * r.height };
  };
  w.__invalidate = invalidate;
  return null;
}

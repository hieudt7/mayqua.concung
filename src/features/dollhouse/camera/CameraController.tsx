import { useEffect, useRef } from 'react';
import { useFrame, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { useDollhouseStore } from '../stores/dollhouseStore';
import { azimuthFromSteps, cameraPosition, cameraTarget, zoomForViewport } from './cameraMath';

const DAMP = 7;
const EPS_POS = 0.002;
const EPS_ZOOM = 0.05;

/** Tweens an orthographic camera between House / Floor / Room targets, quarter-turn azimuths and zoom. */
export function CameraController() {
  const camera = useThree((s) => s.camera) as THREE.OrthographicCamera;
  const size = useThree((s) => s.size);
  const invalidate = useThree((s) => s.invalidate);
  const cur = useRef<{ target: THREE.Vector3; azimuth: number; zoom: number; off: number } | null>(null);

  const mode = useDollhouseStore((s) => s.camera.mode);
  const roomId = useDollhouseStore((s) => s.camera.selectedRoomId);
  const floorId = useDollhouseStore((s) => s.camera.selectedFloorId);
  const userZoom = useDollhouseStore((s) => s.camera.zoom);
  const steps = useDollhouseStore((s) => s.rotationSteps);
  const house = useDollhouseStore((s) => s.house);
  const inset = useDollhouseStore((s) => s.bottomInset);

  const desired = () => ({
    target: new THREE.Vector3(...cameraTarget(mode, house, floorId, roomId)),
    azimuth: azimuthFromSteps(steps),
    zoom: zoomForViewport(mode, userZoom, size),
  });

  // Snap straight to the first desired pose, then tween afterwards.
  if (!cur.current) {
    const d = desired();
    cur.current = { target: d.target.clone(), azimuth: d.azimuth, zoom: d.zoom, off: 0 };
  }

  useEffect(() => {
    invalidate();
  }, [mode, roomId, floorId, userZoom, steps, size.width, size.height, inset, invalidate]);

  useFrame((_, dt) => {
    const c = cur.current!;
    const d = desired();
    const k = 1 - Math.exp(-DAMP * Math.min(dt, 0.05));
    c.target.lerp(d.target, k);
    c.azimuth += (d.azimuth - c.azimuth) * k;
    c.zoom += (d.zoom - c.zoom) * k;
    // In ROOM view the tray/toolbar covers the bottom of the screen: shift the picture up by half of it (px, tweened).
    const wantOff = mode === 'ROOM' ? Math.round(inset / 2) : 0;
    c.off += (wantOff - c.off) * k;
    if (Math.abs(c.off) > 0.5) camera.setViewOffset(size.width, size.height, 0, c.off, size.width, size.height);
    else camera.clearViewOffset();
    const t: [number, number, number] = [c.target.x, c.target.y, c.target.z];
    const p = cameraPosition(t, c.azimuth);
    camera.position.set(p[0], p[1], p[2]);
    camera.zoom = c.zoom;
    camera.lookAt(c.target);
    camera.updateProjectionMatrix();
    const settled = c.target.distanceTo(d.target) < EPS_POS && Math.abs(d.azimuth - c.azimuth) < EPS_POS && Math.abs(d.zoom - c.zoom) < EPS_ZOOM && Math.abs(wantOff - c.off) < 0.5;
    if (!settled) invalidate();
  });
  return null;
}

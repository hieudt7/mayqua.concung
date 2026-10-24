import { memo, useEffect, useMemo, useRef } from 'react';
import { useFrame, useThree, type ThreeEvent } from '@react-three/fiber';
import * as THREE from 'three';
import { findFurniture } from '@/features/shop/catalog';
import type { FurnitureInstance, RoomDefinition } from '../types';
import { buildFurniture, furnitureColor } from './furnitureBuilder';
import { markDragEnd, useDollhouseStore } from '../stores/dollhouseStore';
import { snap } from '../placement/GridSnap';
import { clampToRoom, validatePlacement } from '../placement/PlacementRules';
import { FLOOR_HEIGHT } from '../house';

const DRAG_THRESHOLD_PX = 6;

let shadowTex: THREE.CanvasTexture | null = null;
const getShadowTexture = () => {
  if (shadowTex) return shadowTex;
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 4, 32, 32, 32);
  grad.addColorStop(0, 'rgba(107,74,94,0.28)');
  grad.addColorStop(1, 'rgba(107,74,94,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  shadowTex = new THREE.CanvasTexture(c);
  return shadowTex;
};

/** ✓ / ✗ badge shown above an item while it is being dragged. */
const badgeTextures = new Map<string, THREE.CanvasTexture>();
function badgeTexture(ok: boolean): THREE.CanvasTexture {
  const key = ok ? 'ok' : 'no';
  let t = badgeTextures.get(key);
  if (t) return t;
  const c = document.createElement('canvas');
  c.width = c.height = 96;
  const g = c.getContext('2d')!;
  g.fillStyle = ok ? '#5cc2a3' : '#f27fa8';
  g.beginPath();
  g.arc(48, 48, 40, 0, Math.PI * 2);
  g.fill();
  g.strokeStyle = '#fff';
  g.lineWidth = 9;
  g.lineCap = g.lineJoin = 'round';
  g.beginPath();
  if (ok) { g.moveTo(28, 50); g.lineTo(43, 65); g.lineTo(70, 33); } else { g.moveTo(32, 32); g.lineTo(64, 64); g.moveTo(64, 32); g.lineTo(32, 64); }
  g.stroke();
  t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  badgeTextures.set(key, t);
  return t;
}

export const FurnitureObject = memo(function FurnitureObject({ instance, room, hiddenByCamera = false }: { instance: FurnitureInstance; room: RoomDefinition; hiddenByCamera?: boolean }) {
  const item = findFurniture(instance.furnitureId)!;
  const isWall = !!item.mount;
  const model = useMemo(() => buildFurniture(instance.furnitureId, furnitureColor(instance.furnitureId, instance.colorVariantId)), [instance.furnitureId, instance.colorVariantId]);
  const { camera, gl, invalidate } = useThree();
  const level = useDollhouseStore((s) => s.house.floors.find((f) => f.rooms.some((r) => r.id === room.id))?.level ?? 1);
  const baseY = (level - 1) * FLOOR_HEIGHT;

  const selected = useDollhouseStore((s) => s.selectedInstanceId === instance.instanceId);
  const drag = useDollhouseStore((s) => (s.drag?.instanceId === instance.instanceId ? s.drag : null));
  const editable = useDollhouseStore((s) => s.camera.mode === 'ROOM' && s.camera.selectedRoomId === room.id);

  // Spawn animation: scale up with a small overshoot when the item first appears.
  const root = useRef<THREE.Group>(null);
  const born = useRef<number | null>(null);
  useFrame(({ clock }) => {
    const g = root.current;
    if (!g) return;
    if (born.current === null) born.current = clock.elapsedTime;
    const t = Math.min(1, (clock.elapsedTime - born.current) / 0.38);
    const c1 = 1.9;
    const k = t >= 1 ? 1 : 1 + (c1 + 1) * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); // easeOutBack
    g.scale.setScalar(Math.max(0.01, k));
    if (t < 1) invalidate();
  });

  const cleanup = useRef<(() => void) | null>(null);
  useEffect(() => () => cleanup.current?.(), []);

  const pos: [number, number, number] = drag ? [drag.x, instance.position[1] + (isWall ? 0 : 0.04), drag.z] : instance.position;
  const rotY = drag?.rotationY ?? instance.rotationY;
  const [fw, fd] = item.rule.footprint;

  const onPointerDown = (e: ThreeEvent<PointerEvent>) => {
    if (!editable || e.button > 0) return;
    e.stopPropagation();
    const st = useDollhouseStore.getState();
    st.select(instance.instanceId);

    const el = gl.domElement;
    const plane = new THREE.Plane(new THREE.Vector3(0, 1, 0), -(baseY + room.position[1] + instance.position[1]));
    const ray = new THREE.Raycaster();
    const hit = new THREE.Vector3();
    const toLocal = (ev: PointerEvent): [number, number] | null => {
      const r = el.getBoundingClientRect();
      ray.setFromCamera(new THREE.Vector2(((ev.clientX - r.left) / r.width) * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1), camera);
      if (!ray.ray.intersectPlane(plane, hit)) return null;
      return [hit.x - room.position[0], hit.z - room.position[2]];
    };
    const start = toLocal(e.nativeEvent);
    if (!start) return;
    // wall items follow the pointer's wall; floor items keep the grab offset so they don't jump
    const offset: [number, number] = isWall ? [0, 0] : [start[0] - instance.position[0], start[1] - instance.position[2]];
    const startPx = [e.nativeEvent.clientX, e.nativeEvent.clientY];
    const pid = e.pointerId;
    let dragging = false;
    let last: [number, number] = [instance.position[0], instance.position[2]];
    try {
      el.setPointerCapture(pid);
    } catch {
      /* capture is best-effort */
    }

    const onMove = (ev: PointerEvent) => {
      if (ev.pointerId !== pid) return;
      if (!dragging && Math.hypot(ev.clientX - startPx[0], ev.clientY - startPx[1]) < DRAG_THRESHOLD_PX) return;
      dragging = true;
      const p = toLocal(ev);
      if (!p) return;
      const s = useDollhouseStore.getState();
      let x = isWall ? p[0] : snap(p[0] - offset[0], item.rule.snapSize);
      let z = isWall ? p[1] : snap(p[1] - offset[1], item.rule.snapSize);
      if (!isWall) [x, z] = clampToRoom(room, item, x, z, instance.rotationY); // walls stop the item, they don't freeze it
      const check = (cx: number, cz: number) => validatePlacement({ room, item, x: cx, z: cz, rotationY: instance.rotationY, placements: s.placements, ignoreInstanceId: instance.instanceId });
      let v = check(x, z);
      if (!v.valid && !isWall && item.rule.surface === 'FLOOR') {
        // blocked by another item: slide along it on one axis, else stay at the last good spot
        const slide = [[x, last[1]], [last[0], z]].find(([sx, sz]) => check(sx, sz).valid);
        [x, z] = slide ?? last;
        v = check(x, z);
      }
      if (v.valid && !isWall) last = [x, z];
      s.setDrag({ instanceId: instance.instanceId, x: v.valid && v.pose ? v.pose.x : x, z: v.valid && v.pose ? v.pose.z : z, rotationY: v.valid ? v.pose?.rotationY : undefined, valid: v.valid });
      invalidate();
    };
    const finish = (ev: PointerEvent, commit: boolean) => {
      if (ev.pointerId !== pid) return;
      cleanup.current?.();
      const s = useDollhouseStore.getState();
      const d = s.drag;
      s.setDrag(null);
      if (dragging) markDragEnd();
      if (commit && dragging && d && d.instanceId === instance.instanceId) s.commitMove(instance.instanceId, d.x, d.z); // invalid → reverts with a notice
      invalidate();
    };
    const onUp = (ev: PointerEvent) => finish(ev, true);
    const onCancel = (ev: PointerEvent) => finish(ev, false);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onCancel);
    cleanup.current = () => {
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onCancel);
      try {
        el.releasePointerCapture(pid);
      } catch {
        /* already released */
      }
      cleanup.current = null;
    };
  };

  const ringColor = drag ? (drag.valid ? '#5cc2a3' : '#f27fa8') : '#ffd36e';
  const showRing = selected || !!drag;
  const supported = instance.supportId !== undefined;
  const top = isWall ? item.mount!.h / 2 + 0.25 : item.height + 0.3;
  const hidden = hiddenByCamera && !selected;

  return (
    <group ref={root} visible={!hidden} position={pos} rotation={[0, rotY, 0]} scale={0.01} onPointerDown={onPointerDown}>
      {!supported && !isWall && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.006, 0]}>
          <planeGeometry args={[fw * 1.25, fd * 1.25]} />
          <meshBasicMaterial map={getShadowTexture()} transparent depthWrite={false} />
        </mesh>
      )}
      {showRing && !isWall && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.012, 0]}>
          <planeGeometry args={[fw + 0.18, fd + 0.18]} />
          <meshBasicMaterial color={ringColor} transparent opacity={0.65} depthWrite={false} />
        </mesh>
      )}
      {showRing && isWall && (
        <mesh position={[0, 0, 0.07]}>
          <planeGeometry args={[fw + 0.2, item.mount!.h + 0.2]} />
          <meshBasicMaterial color={ringColor} transparent opacity={0.5} depthWrite={false} />
        </mesh>
      )}
      <primitive object={model} />
      {drag && (
        <sprite position={[0, top, 0]} scale={[0.34, 0.34, 1]} renderOrder={20}>
          <spriteMaterial map={badgeTexture(drag.valid)} transparent depthTest={false} toneMapped={false} />
        </sprite>
      )}
    </group>
  );
});

import { useEffect, useMemo, useRef, type MutableRefObject } from 'react';
import { Canvas, useThree } from '@react-three/fiber';
import * as THREE from 'three';
import { consume, brushColor, isEmpty, opacity, type BrushState } from './brush';
import { TEX, type StatuePart } from './atlas';
import { islandAt } from './islands';
import type { StatueDef } from './statues';
import type { Patch, TexturePainter } from './texturePainter';

export interface StatueHandle {
  rotateBy: (deg: number) => void;
  /** A small picture of the statue as it looks now (for the album). */
  capture: (size?: number, type?: string) => string | null;
}

interface RigProps {
  def: StatueDef;
  parts: StatuePart[];
  painter: TexturePainter;
  brushRef: MutableRefObject<BrushState>;
  onBrush: (b: BrushState) => void;
  onStroke: (patch: Patch | null, before: BrushState, after: BrushState) => void;
  onEmpty: () => void;
  handle: MutableRefObject<StatueHandle | null>;
  /** Camera zoom, 1 = whole statue. */
  zoom: number;
  /** Showcase mode: dragging only turns the statue, nothing is painted. */
  viewOnly?: boolean;
}

const STEP_PX = 4;
const _a = new THREE.Vector3();
const _b = new THREE.Vector3();
const _c = new THREE.Vector3();

/** Texels per world unit at a hit: how big a world-space brush is on the texture here (stretch-corrected). */
function texelsPerWorld(hit: THREE.Intersection<THREE.Mesh>): number {
  const f = hit.face;
  const mesh = hit.object;
  const uv = mesh.geometry.getAttribute('uv');
  const pos = mesh.geometry.getAttribute('position');
  if (!f) return 200;
  _a.fromBufferAttribute(pos, f.a).applyMatrix4(mesh.matrixWorld);
  _b.fromBufferAttribute(pos, f.b).applyMatrix4(mesh.matrixWorld);
  _c.fromBufferAttribute(pos, f.c).applyMatrix4(mesh.matrixWorld);
  const worldArea = _b.clone().sub(_a).cross(_c.clone().sub(_a)).length() / 2;
  const du1 = uv.getX(f.b) - uv.getX(f.a);
  const dv1 = uv.getY(f.b) - uv.getY(f.a);
  const du2 = uv.getX(f.c) - uv.getX(f.a);
  const dv2 = uv.getY(f.c) - uv.getY(f.a);
  const uvArea = Math.abs(du1 * dv2 - du2 * dv1) / 2;
  if (worldArea < 1e-9 || uvArea < 1e-12) return 200;
  return Math.sqrt((uvArea * TEX * TEX) / worldArea);
}

function Rig({ parts, painter, brushRef, onBrush, onStroke, onEmpty, handle, zoom, viewOnly }: RigProps) {
  const { gl, camera, scene, invalidate } = useThree();
  // Zoom glides slowly towards its target (0.45 zoom units per second), so a child is never startled by a jump.
  const shown = useRef(zoom);
  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    const place = (z: number) => {
      const lift = (z - 1) * 0.55; // zooming in also rises towards the face
      camera.position.set(0, 2.2 + lift, 8.6 / z);
      camera.lookAt(0, 1.5 + lift, 0);
      invalidate();
    };
    const step = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const d = zoom - shown.current;
      shown.current = Math.abs(d) < 0.01 ? zoom : shown.current + Math.sign(d) * Math.min(Math.abs(d), 0.45 * dt);
      place(shown.current);
      if (shown.current !== zoom) raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
    return () => cancelAnimationFrame(raf);
  }, [zoom, camera, invalidate]);
  const group = useRef<THREE.Group>(null);
  const material = useMemo(() => new THREE.MeshStandardMaterial({ map: painter.texture, roughness: 0.9, metalness: 0 }), [painter]);
  useEffect(() => () => material.dispose(), [material]);
  const shadow = useMemo(() => {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const grad = g.createRadialGradient(32, 32, 4, 32, 32, 32);
    grad.addColorStop(0, 'rgba(107,74,94,0.35)');
    grad.addColorStop(1, 'rgba(107,74,94,0)');
    g.fillStyle = grad;
    g.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  }, []);

  useEffect(() => {
    const el = gl.domElement;
    const meshes = (): THREE.Mesh[] => (group.current ? (group.current.children as THREE.Mesh[]) : []);
    const ray = new THREE.Raycaster();
    const ndc = new THREE.Vector2();
    const pick = (cx: number, cy: number) => {
      const r = el.getBoundingClientRect();
      ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1);
      ray.setFromCamera(ndc, camera);
      return ray.intersectObjects(meshes(), false)[0] as THREE.Intersection<THREE.Mesh> | undefined;
    };

    type Last = { part: StatuePart; u: number; v: number; point: THREE.Vector3; island: number } | null;
    let pid: number | null = null;
    let mode: 'paint' | 'rotate' | null = null;
    let last: Last = null;
    let lastPx = [0, 0];
    let before: BrushState = brushRef.current;
    // "out of paint" is only spoken after 20 s of painting that produced no colour (the highlighted wells say it first)
    let emptyMs = 0;
    let emptyTick = 0;

    const sample = (cx: number, cy: number) => {
      const hit = pick(cx, cy);
      if (!hit || !hit.uv) {
        last = null; // off the statue: lift the brush
        return;
      }
      let brush = brushRef.current;
      if (isEmpty(brush)) {
        const now = performance.now();
        emptyMs += Math.min(now - (emptyTick || now), 250);
        emptyTick = now;
        if (emptyMs >= 20000) {
          emptyMs = 0;
          onEmpty();
        }
        last = null;
        return;
      }
      emptyMs = 0;
      emptyTick = 0;
      const part = hit.object.userData.part as StatuePart;
      const radiusPx = Math.min(70, Math.max(2.5, brush.radius * texelsPerWorld(hit)));
      const color = brushColor(brush);
      const op = opacity(brush);
      const alpha = 1 - (1 - op) ** (1 / 4);
      let u = hit.uv.x;
      const v = hit.uv.y;
      const island = part.islands ? islandAt(part.islands, u, v) : 0;
      if (last && last.part === part && last.island === island) {
        const dWorld = last.point.distanceTo(hit.point);
        const spend = consume(brush, dWorld);
        brush = spend.brush;
        let du = u - last.u;
        const turnU = part.turnPx / TEX;
        if (part.wrapU && Math.abs(du) > turnU / 2) u -= Math.sign(du) * turnU; // crossed the seam: keep the line continuous
        du = u - last.u;
        const connected = Math.abs(du) < 0.12 && Math.abs(v - last.v) < 0.12;
        const f = dWorld > 0 ? spend.painted / dWorld : 1;
        if (connected && f > 0) painter.line(part, last.u, last.v, last.u + du * f, last.v + (v - last.v) * f, radiusPx, color, alpha, brush.kind, island);
        else if (!connected && f > 0) painter.dab(part, hit.uv.x, v, radiusPx, color, alpha, brush.kind, island);
        u = hit.uv.x; // remember the true position (not the unwrapped one)
      } else {
        brush = consume(brush, brush.radius * 0.5).brush; // a tap costs a little pigment
        painter.dab(part, u, v, radiusPx, color, alpha, brush.kind, island);
      }
      last = { part, u, v, point: hit.point.clone(), island };
      brushRef.current = brush;
    };

    const down = (e: PointerEvent) => {
      if (pid !== null || e.button > 0) return;
      pid = e.pointerId;
      lastPx = [e.clientX, e.clientY];
      const hit = pick(e.clientX, e.clientY);
      mode = hit && !viewOnly ? 'paint' : 'rotate';
      try { el.setPointerCapture(e.pointerId); } catch { /* best effort */ }
      if (mode === 'paint') {
        before = brushRef.current;
        last = null;
        painter.beginStroke();
        sample(e.clientX, e.clientY);
        onBrush(brushRef.current);
        invalidate();
      }
    };
    const move = (e: PointerEvent) => {
      if (e.pointerId !== pid) return;
      if (mode === 'rotate') {
        if (group.current) group.current.rotation.y += (e.clientX - lastPx[0]) * 0.012;
        lastPx = [e.clientX, e.clientY];
        invalidate();
        return;
      }
      if (mode !== 'paint') return;
      const dx = e.clientX - lastPx[0];
      const dy = e.clientY - lastPx[1];
      const n = Math.max(1, Math.ceil(Math.hypot(dx, dy) / STEP_PX));
      for (let i = 1; i <= n; i++) sample(lastPx[0] + (dx * i) / n, lastPx[1] + (dy * i) / n);
      lastPx = [e.clientX, e.clientY];
      onBrush(brushRef.current);
      invalidate();
    };
    const up = (e: PointerEvent) => {
      if (e.pointerId !== pid) return;
      pid = null;
      try { el.releasePointerCapture(e.pointerId); } catch { /* already released */ }
      if (mode === 'paint') onStroke(painter.endStroke(), before, brushRef.current);
      mode = null;
      last = null;
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);

    handle.current = {
      rotateBy: (deg) => {
        if (group.current) group.current.rotation.y += (deg * Math.PI) / 180;
        invalidate();
      },
      capture: (size = 320, type = 'image/jpeg') => {
        try {
          // frame the WHOLE statue for the picture (the live camera may be zoomed or crowded by the page), then put it back
          const keep = { p: camera.position.clone(), q: camera.quaternion.clone() };
          camera.position.set(0, 2.0, 7.3);
          camera.lookAt(0, 1.7, 0);
          camera.updateMatrixWorld();
          gl.render(scene, camera);
          camera.position.copy(keep.p);
          camera.quaternion.copy(keep.q);
          const src = gl.domElement;
          const out = document.createElement('canvas');
          out.width = out.height = size;
          const g = out.getContext('2d')!;
          if (type !== 'image/png') { g.fillStyle = '#fff4f8'; g.fillRect(0, 0, size, size); }
          const s = Math.min(size / src.width, size / src.height);
          g.drawImage(src, (size - src.width * s) / 2, (size - src.height * s) / 2, src.width * s, src.height * s);
          gl.render(scene, camera);
          return out.toDataURL(type, 0.9);
        } catch {
          return null;
        }
      },
    };
    if (import.meta.env.DEV) {
      // Development only: browser tests need screen positions of statue parts and the live brush.
      (window as unknown as Record<string, unknown>).__statue = {
        brush: () => brushRef.current,
        painter,
        project: (partId: string, local: [number, number, number] = [0, 0, 0]) => {
          const m = meshes().find((x) => (x.userData.part as StatuePart).id === partId);
          if (!m) return null;
          m.geometry.computeBoundingBox();
          const c = m.geometry.boundingBox!.getCenter(new THREE.Vector3()).add(new THREE.Vector3(...local));
          m.localToWorld(c);
          c.project(camera);
          const r = el.getBoundingClientRect();
          return { x: r.left + ((c.x + 1) / 2) * r.width, y: r.top + ((1 - c.y) / 2) * r.height };
        },
        rect: (partId: string) => { const q = parts.find((x) => x.id === partId); return q ? { ...q.rect, turnPx: q.turnPx, pad: q.pad } : null; },
        yaw: (rad: number) => { if (group.current) group.current.rotation.y = rad; invalidate(); },
      };
    }
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      handle.current = null;
    };
  }, [gl, camera, scene, invalidate, painter, brushRef, onBrush, onStroke, onEmpty, handle, parts]);

  return (
    <>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.005, 0]}>
        <planeGeometry args={[3.2, 3.2]} />
        <meshBasicMaterial map={shadow} transparent depthWrite={false} />
      </mesh>
      <group ref={group}>
        {parts.map((p) => (
          <mesh key={p.id} geometry={p.geometry} material={material} userData={{ part: p }} />
        ))}
      </group>
    </>
  );
}

/** The statue on a plain stage. Painting draws into `painter`'s texture; dragging off the statue turns it. */
export default function StatueCanvas(props: RigProps) {
  return (
    <Canvas
      flat
      dpr={[1, 1.5]}
      frameloop="demand"
      resize={{ offsetSize: true }} /* the studio is CSS-scaled: measure layout size, not the scaled rect */
      camera={{ position: [0, 2.2, 8.6], fov: 32, near: 0.5, far: 60 }}
      gl={{ antialias: true, preserveDrawingBuffer: false }}
      style={{ touchAction: 'none', width: '100%', height: '100%', cursor: 'crosshair' }}
      aria-label={`Tượng ${props.def.name} để tô màu`}
      onCreated={({ camera }) => camera.lookAt(0, 1.5, 0)}
    >
      <hemisphereLight args={['#fffdf8', '#f0d3b4', 1.3]} />
      <ambientLight intensity={0.8} />
      <directionalLight position={[3, 6, 7]} intensity={1.05} />
      <directionalLight position={[-5, 3, 4]} intensity={0.55} />
      <directionalLight position={[-5, 2, -3]} intensity={0.4} />
      <Rig {...props} />
    </Canvas>
  );
}

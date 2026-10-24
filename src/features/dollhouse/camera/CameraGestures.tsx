import { useEffect } from 'react';
import { useThree } from '@react-three/fiber';
import { useDollhouseStore } from '../stores/dollhouseStore';

/**
 * Pinch (touch) and wheel (desktop) zoom on the canvas element. Camera rotation is by explicit 90° buttons, never by
 * a drag, so a one-finger drag is always free for moving furniture (no gesture conflict). Pinch is ignored while an
 * item is being dragged.
 */
export function CameraGestures() {
  const el = useThree((s) => s.gl.domElement);
  useEffect(() => {
    const pointers = new Map<number, { x: number; y: number }>();
    let lastDist = 0;
    const zoomBy = (f: number) => useDollhouseStore.getState().zoomBy(f);
    const dist = () => {
      const [a, b] = [...pointers.values()];
      return Math.hypot(a.x - b.x, a.y - b.y);
    };
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomBy(Math.exp(-e.deltaY * 0.0015));
    };
    const onDown = (e: PointerEvent) => {
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2) lastDist = dist();
    };
    const onMove = (e: PointerEvent) => {
      if (!pointers.has(e.pointerId)) return;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pointers.size === 2 && !useDollhouseStore.getState().drag) {
        const d = dist();
        if (lastDist > 0) zoomBy(d / lastDist);
        lastDist = d;
      }
    };
    const onUp = (e: PointerEvent) => {
      pointers.delete(e.pointerId);
      lastDist = 0;
    };
    el.addEventListener('wheel', onWheel, { passive: false });
    el.addEventListener('pointerdown', onDown);
    el.addEventListener('pointermove', onMove);
    el.addEventListener('pointerup', onUp);
    el.addEventListener('pointercancel', onUp);
    return () => {
      el.removeEventListener('wheel', onWheel);
      el.removeEventListener('pointerdown', onDown);
      el.removeEventListener('pointermove', onMove);
      el.removeEventListener('pointerup', onUp);
      el.removeEventListener('pointercancel', onUp);
    };
  }, [el]);
  return null;
}

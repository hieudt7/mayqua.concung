import { useEffect, useState } from 'react';

const INTERACTIVE = 'button, a, input, select, textarea, [role="radio"], [role="button"]';

/**
 * The tool the child holds (a pencil, the rubber) drawn at the pointer, tip on the pointer, wherever it goes on the
 * page – except over a button, where the ordinary arrow comes back so buttons stay obviously pressable. A mouse or pen
 * is followed while hovering; a finger only while it touches. The native cursor is hidden while the picture is shown.
 */
export function HeldTool({ src, tip, scale = 1.25, hidden }: { src: string; tip: { x: number; y: number; size: number }; scale?: number; /** e.g. while a dialog is open */ hidden?: boolean }) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const [overButton, setOverButton] = useState(false);

  useEffect(() => {
    let touching = false;
    const move = (e: PointerEvent) => {
      if (e.pointerType === 'touch' && !touching) return;
      setPos({ x: e.clientX, y: e.clientY });
      setOverButton(!!(e.target as Element | null)?.closest?.(INTERACTIVE));
    };
    const down = (e: PointerEvent) => {
      if (e.pointerType === 'touch') touching = true;
      move(e);
    };
    const up = (e: PointerEvent) => {
      if (e.pointerType !== 'touch') return;
      touching = false;
      setPos(null);
    };
    const leave = (e: MouseEvent) => {
      if (!e.relatedTarget) setPos(null); // the pointer left the window
    };
    window.addEventListener('pointermove', move);
    window.addEventListener('pointerdown', down);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', up);
    document.addEventListener('mouseout', leave);
    return () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerdown', down);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', up);
      document.removeEventListener('mouseout', leave);
    };
  }, []);

  const show = !!pos && !overButton && !hidden;
  useEffect(() => {
    document.documentElement.style.cursor = show ? 'none' : '';
    return () => {
      document.documentElement.style.cursor = '';
    };
  }, [show]);

  if (!show) return null;
  const size = tip.size * scale;
  return <img alt="" aria-hidden draggable={false} src={src} style={{ position: 'fixed', left: pos.x - tip.x * scale, top: pos.y - tip.y * scale, width: size, height: size, pointerEvents: 'none', zIndex: 60 }} />;
}

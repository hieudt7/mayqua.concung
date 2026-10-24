import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';

/**
 * Fills the space its parent gives it and scales its content to fit without scrolling: down always, up only to `maxScale` (default 1).
 * `reserve` is extra bottom space to keep clear (e.g. a feedback sheet); changing it re-fits with a smooth transition.
 * Scaling uses transforms, so the content keeps its logical size and pointer coordinates stay correct.
 */
export function FitBox({ children, reserve = 0, minScale = 0.5, maxScale = 1, intrinsic = false }: { children: ReactNode; reserve?: number; minScale?: number; maxScale?: number; intrinsic?: boolean }) {
  const outer = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState({ scale: 1, y: 0 });
  const [outerW, setOuterW] = useState(0);

  useLayoutEffect(() => {
    const o = outer.current!;
    const i = inner.current!;
    const measure = () => {
      const availH = Math.max(1, o.clientHeight - reserve);
      const availW = o.clientWidth;
      const naturalH = i.offsetHeight; // offset sizes ignore transforms
      // `intrinsic`: the content is sized by its own content (max-content) so it can be scaled UP to fill the room.
      const naturalW = intrinsic ? i.offsetWidth : i.scrollWidth;
      setOuterW(o.clientWidth);
      if (!naturalH) return;
      const scale = Math.max(minScale, Math.min(maxScale, availH / naturalH, availW / Math.max(naturalW, 1)));
      const y = Math.max(0, (availH - naturalH * scale) / 2); // centre vertically when there is spare room
      setFit((f) => (Math.abs(f.scale - scale) < 0.004 && Math.abs(f.y - y) < 1 ? f : { scale, y }));
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(o);
    ro.observe(i);
    return () => ro.disconnect();
  }, [reserve, minScale, maxScale, intrinsic]);

  return (
    <div ref={outer} style={{ flex: '1 1 0', minHeight: 0, width: '100%', position: 'relative' }}>
      <div
        ref={inner}
        style={
          intrinsic
            ? { position: 'absolute', top: 0, left: '50%', width: 'max-content', maxWidth: outerW ? outerW / minScale : undefined, display: 'grid', justifyItems: 'center', transformOrigin: 'top center', transform: `translate(-50%, ${fit.y}px) scale(${fit.scale})`, transition: 'transform 0.3s cubic-bezier(.2,.9,.3,1)' }
            : { position: 'absolute', top: 0, left: 0, right: 0, display: 'grid', justifyItems: 'center', transformOrigin: 'top center', transform: `translateY(${fit.y}px) scale(${fit.scale})`, transition: 'transform 0.3s cubic-bezier(.2,.9,.3,1)' }
        }
      >
        {children}
      </div>
    </div>
  );
}

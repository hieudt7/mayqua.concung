/**
 * Stops the browser zooming the page. The viewport tag's user-scalable=no is ignored by iOS Safari (and not honoured by
 * every browser on desktop), so a child's two-finger touch, double tap or a trackpad pinch would still zoom the whole app.
 * In-app gestures (e.g. the dollhouse camera) use pointer events, which these listeners do not touch.
 */
export function blockZoom(target: Document = document): () => void {
  const stop = (e: Event) => e.preventDefault();
  let lastTouchEnd = 0;
  const touchmove = (e: TouchEvent) => {
    if (e.touches.length > 1) e.preventDefault(); // two-finger pinch
  };
  const touchend = (e: TouchEvent) => {
    const now = Date.now();
    if (now - lastTouchEnd < 350) e.preventDefault(); // double tap
    lastTouchEnd = now;
  };
  const wheel = (e: WheelEvent) => {
    if (e.ctrlKey) e.preventDefault(); // trackpad pinch / ctrl + scroll
  };
  const key = (e: KeyboardEvent) => {
    if ((e.ctrlKey || e.metaKey) && ['+', '=', '-', '_', '0'].includes(e.key)) e.preventDefault();
  };
  const opts = { passive: false } as const;
  const on: [string, EventListener][] = [
    ['gesturestart', stop], ['gesturechange', stop], ['gestureend', stop], // Safari's pinch events
    ['touchmove', touchmove as EventListener], ['touchend', touchend as EventListener],
    ['wheel', wheel as EventListener], ['keydown', key as EventListener],
  ];
  for (const [type, fn] of on) target.addEventListener(type, fn, opts);
  return () => {
    for (const [type, fn] of on) target.removeEventListener(type, fn);
  };
}

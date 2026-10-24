import type { CSSProperties } from 'react';

const P: Record<string, string> = {
  back: 'M19 12H5M12 19l-7-7 7-7',
  undo: 'M9 14L4 9l5-5M4 9h9a6 6 0 010 12h-3',
  redo: 'M15 14l5-5-5-5M20 9h-9a6 6 0 000 12h3',
  camera: 'M4 8h3l2-3h6l2 3h3v11H4zM12 17a3.5 3.5 0 100-7 3.5 3.5 0 000 7z',
  gear: 'M12 15a3 3 0 100-6 3 3 0 000 6zM12 3v3M12 18v3M3 12h3M18 12h3M5.6 5.6l2.1 2.1M16.3 16.3l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1',
  plus: 'M12 5v14M5 12h14',
  minus: 'M5 12h14',
  rotate: 'M21 12a9 9 0 11-3-6.7M21 4v5h-5',
  trash: 'M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13M10 11v6M14 11v6',
  copy: 'M9 9h11v11H9zM5 15V6a2 2 0 012-2h9',
  palette: 'M12 3a9 9 0 100 18c1.5 0 2-1 1.5-2s0-2 1.5-2h2a3 3 0 003-3A9 9 0 0012 3zM7.5 11h.01M10 7.5h.01M14 7.5h.01M17 11h.01',
  heart: 'M12 20s-7-4.5-7-10a4 4 0 017-2.5A4 4 0 0119 10c0 5.5-7 10-7 10z',
  brush: 'M19 3l2 2-9 9-3-3zM8.5 12.5C6 13 6 16 4 18c3 1 6 0 6.5-2.5',
  armchair: 'M5 11V8a3 3 0 013-3h8a3 3 0 013 3v3M3 12a2 2 0 014 0v3h10v-3a2 2 0 014 0v6H3zM6 18v2M18 18v2',
  plant: 'M12 21v-8M12 13c0-4-3-6-6-6 0 4 2 6 6 6zM12 15c0-3 2-5 6-5 0 3-2 5-6 5zM8 21h8',
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  lock: 'M7 11V8a5 5 0 0110 0v3M6 11h12v10H6z',
  check: 'M5 12l5 5 9-10',
  close: 'M6 6l12 12M18 6L6 18',
  home: 'M4 11l8-7 8 7v9H4z',
  layers: 'M12 3l9 5-9 5-9-5zM3 13l9 5 9-5',
};

/** Rounded line icons (24×24 grid) in the mock's soft style; `currentColor` so buttons set the tint. */
export function Icon({ name, size = 28, fill = false, style }: { name: keyof typeof P | string; size?: number; fill?: boolean; style?: CSSProperties }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden style={style}>
      <path d={P[name] ?? ''} />
    </svg>
  );
}

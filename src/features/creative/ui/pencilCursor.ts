import { shade } from './PencilBox';

const INK = '#2a2230';
const SIZE = 48;
/** Where the lead's tip is in the 48×48 image: the pointer's hot spot. */
const TIP: [number, number] = [4, 44];

/** The selected pencil as a picture, lying at 45° with its tip at bottom left. */
export function pencilSvg(color: string): string {
  const light = shade(color, 0.25);
  const dark = shade(color, -0.25);
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">` +
    `<g transform="translate(${TIP[0]} ${TIP[1]}) rotate(-45)" stroke="${INK}" stroke-width="1.3" stroke-linejoin="round">` +
    `<path d="M0 0L9 -3.4V3.4Z" fill="${color}"/>` +
    `<path d="M9 -3.4L22 -6V0H9Z" fill="#f8dfb8"/><path d="M9 3.4L22 6V0H9Z" fill="#d9b383"/>` +
    `<rect x="22" y="-6" width="30" height="12" rx="1.6" fill="${color}"/>` +
    `<path d="M22 -6H52V-2H22Z" fill="${light}" stroke="none"/><path d="M22 2H52V6H22Z" fill="${dark}" stroke="none"/>` +
    `<rect x="22" y="-6" width="30" height="12" rx="1.6" fill="none"/>` +
    `</g></svg>`
  );
}

export const pencilDataUri = (color: string) => `data:image/svg+xml,${encodeURIComponent(pencilSvg(color))}`;

/** Where the tip is in the picture (px of the 48×48 image) and the picture's size: put the tip at the pointer. */
export const PENCIL_TIP = { x: TIP[0], y: TIP[1], size: SIZE };

/** The rubber as a picture, lying at 45° with its low corner as the hot spot. */
export function eraserSvg(): string {
  return (
    `<svg xmlns="http://www.w3.org/2000/svg" width="${SIZE}" height="${SIZE}" viewBox="0 0 ${SIZE} ${SIZE}">` +
    `<g transform="translate(6 40) rotate(-45)" stroke="${INK}" stroke-width="1.4" stroke-linejoin="round">` +
    `<rect x="0" y="-9" width="38" height="18" rx="4" fill="#ff9fc0"/>` +
    `<rect x="0" y="-9" width="14" height="18" rx="4" fill="#9ad0ff"/>` +
    `<path d="M3 -5H11" stroke="#fff" stroke-width="1.6" stroke-linecap="round" fill="none"/>` +
    `</g></svg>`
  );
}

export const eraserDataUri = () => `data:image/svg+xml,${encodeURIComponent(eraserSvg())}`;
/** The rubber's working corner. */
export const ERASER_TIP = { x: 8, y: 40, size: SIZE };

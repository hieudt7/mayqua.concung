import { assetManifest, mascotFrames, type MascotId, type SpriteState } from '@/shared/lib/assets';

const images = new Map<string, Promise<HTMLImageElement>>();

/** Loads and fully decodes a frame once; later calls reuse the same promise. */
export function loadFrame(url: string): Promise<HTMLImageElement> {
  let p = images.get(url);
  if (!p) {
    p = new Promise<HTMLImageElement>((resolve, reject) => {
      const img = new Image();
      img.decoding = 'async';
      img.src = url;
      img.decode().then(() => resolve(img), () => {
        images.delete(url);
        reject(new Error(`Cannot load ${url}`));
      });
    });
    images.set(url, p);
  }
  return p;
}

export const loadSprite = (mascot: MascotId, state: SpriteState) => Promise.all(mascotFrames(mascot, state).map(loadFrame));

/** Warm every pose of a mascot so switching poses never shows a blank or half-decoded frame. Idle first. */
export function preloadMascot(mascot: MascotId): Promise<unknown> {
  const states = Object.keys((assetManifest.mascots as Record<string, Record<string, string[]>>)[mascot]) as SpriteState[];
  const ordered = ['idle', ...states.filter((s) => s !== 'idle')] as SpriteState[];
  return ordered.reduce<Promise<unknown>>((chain, s) => chain.then(() => loadSprite(mascot, s)), Promise.resolve());
}

/** Position in a looping sequence at time `t` (seconds): frame index and blend factor towards the next frame. */
export function framePosition(t: number, fps: number, count: number): { index: number; blend: number } {
  const pos = (((t * fps) % count) + count) % count;
  const index = Math.floor(pos);
  return { index, blend: pos - index };
}

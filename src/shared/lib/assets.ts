import manifest from '@/data/asset-manifest.json';

export type MascotId = 'bunny' | 'cat' | 'shiba' | 'squishy';
// shiba is hidden for now (not offered anywhere); its id, name, voice and frames stay so a profile that already has it keeps working
export const MASCOT_IDS: readonly MascotId[] = ['bunny', 'cat', 'squishy'];
export const MASCOT_NAMES: Record<MascotId, string> = { bunny: 'Bạn Thỏ', cat: 'Bạn Mèo', shiba: 'Bạn Shiba', squishy: 'Bạn Bánh Bao' };
export type SpriteState = 'idle' | 'happy' | 'celebrate' | 'thinking' | 'pointing' | 'counting' | 'sad' | 'jump';

type Manifest = typeof manifest;
export const assetManifest: Manifest = manifest;

export const objectIds = Object.keys(manifest.objects);
export const hasObject = (id: string) => id in manifest.objects;
export const objectSrc = (id: string): string => {
  const o = (manifest.objects as Record<string, { src: string }>)[id];
  if (!o) throw new Error(`Unknown object asset: ${id}`);
  return o.src;
};
export const numberSrc = (n: number, variant: 'colored' | 'outline' = 'colored'): string => {
  const e = (manifest.numbers as Record<string, { colored: string; outline: string }>)[String(n)];
  if (!e) throw new Error(`No number asset for ${n}`);
  return e[variant];
};
export const hasNumber = (n: number) => String(n) in manifest.numbers;
export const uiSrc = (key: string): string => {
  const s = (manifest.ui as Record<string, string>)[key];
  if (!s) throw new Error(`Unknown UI asset: ${key}`);
  return s;
};

/** Frames for a mascot sprite state; falls back (sad→thinking etc.) when the kit lacks the state. */
export function mascotFrames(mascot: MascotId, state: SpriteState): string[] {
  const set = (manifest.mascots as Record<string, Record<string, string[]>>)[mascot];
  const fallback: Partial<Record<SpriteState, SpriteState>> = { sad: 'thinking', jump: 'celebrate', counting: 'pointing' };
  return set[state] ?? set[fallback[state] ?? 'idle'] ?? set.idle;
}

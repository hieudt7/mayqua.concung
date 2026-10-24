import type { StatuePart } from './atlas';
import { loadOwnUvStatue } from './glbStatue';

export type { StatuePart } from './atlas';

export interface StatueDef {
  id: string;
  name: string;
  emoji: string;
  tint: string;
  /** Loads the statue with its `PaintUV` and island map. */
  build: () => Promise<StatuePart[]>;
}

/**
 * The statues of the game: the scanned models of docs/Tô Tượng/new_3D, decimated for the web
 * (scripts/statue-models/prep.mjs) and stored in public/assets/statues/new/.
 */
export const STATUES: StatueDef[] = [
  { id: 'dragon', name: 'Rồng con', emoji: '🐲', tint: 'var(--mint)', build: () => loadOwnUvStatue('/assets/statues/new/dragon.glb') },
  { id: 'bunny', name: 'Thỏ con', emoji: '🐰', tint: 'var(--pink)', build: () => loadOwnUvStatue('/assets/statues/new/bunny.glb') },
  { id: 'cat', name: 'Mèo con', emoji: '🐱', tint: 'var(--sun)', build: () => loadOwnUvStatue('/assets/statues/new/cat.glb') },
  { id: 'plush-cat', name: 'Mèo bông', emoji: '🐱', tint: 'var(--sky)', build: () => loadOwnUvStatue('/assets/statues/new/plush-cat.glb') },
  { id: 'pink-plush-cat', name: 'Mèo bông hồng', emoji: '🐱', tint: 'var(--pink)', build: () => loadOwnUvStatue('/assets/statues/new/pink-plush-cat.glb') },
  { id: 'flower-cat', name: 'Mèo hoa', emoji: '🐱', tint: 'var(--lilac)', build: () => loadOwnUvStatue('/assets/statues/new/flower-cat.glb') },
  { id: 'hello-kitty', name: 'Mèo Kitty', emoji: '🐱', tint: 'var(--sun)', build: () => loadOwnUvStatue('/assets/statues/new/hello-kitty.glb') },
  { id: 'white-dog', name: 'Cún trắng', emoji: '🐶', tint: 'var(--sky)', build: () => loadOwnUvStatue('/assets/statues/new/white-dog.glb') },
  { id: 'purple-panda', name: 'Gấu trúc tím', emoji: '🐼', tint: 'var(--lilac)', build: () => loadOwnUvStatue('/assets/statues/new/purple-panda.glb') },
  { id: 'dinosaur', name: 'Khủng long bông', emoji: '🦖', tint: 'var(--mint)', build: () => loadOwnUvStatue('/assets/statues/new/dinosaur.glb') },
  { id: 'unicorn', name: 'Kỳ lân', emoji: '🦄', tint: 'var(--pink)', build: () => loadOwnUvStatue('/assets/statues/new/unicorn.glb') },
  { id: 'frozen-doll', name: 'Búp bê băng giá', emoji: '👸', tint: 'var(--sky)', build: () => loadOwnUvStatue('/assets/statues/new/frozen-doll.glb') },
  { id: 'princess-doll', name: 'Công chúa', emoji: '👸', tint: 'var(--lilac)', build: () => loadOwnUvStatue('/assets/statues/new/princess-doll.glb') },
  { id: 'hooded-hero', name: 'Bé trùm mũ', emoji: '🧒', tint: 'var(--mint)', build: () => loadOwnUvStatue('/assets/statues/new/hooded-hero.glb') },
  { id: 'spiderman', name: 'Người nhện', emoji: '🕷️', tint: 'var(--sun)', build: () => loadOwnUvStatue('/assets/statues/new/spiderman.glb') },
];

export const statueById = (id: string) => STATUES.find((s) => s.id === id);

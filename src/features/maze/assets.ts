import letterMeta from './letterMeta.json';

const BASE = '/assets/maze';
export const bg = (name: 'garden' | 'garden-path' | 'home') => `${BASE}/bg/${name}.webp`;
export const sprite = (name: string) => `${BASE}/sprites/${name}.webp`;
export const mapImg = (n: number) => `${BASE}/maps/map-${n}.webp`;
export const mapThumb = (n: number) => `${BASE}/maps/thumb-${n}.webp`;

/** The art's file key of a letter (Ă Â Đ Ê have no ASCII name). */
const KEYS: Record<string, string> = { Ă: 'AW', Â: 'AA', Đ: 'DD', Ê: 'EE' };
export const letterKey = (letter: string) => KEYS[letter] ?? letter;
export type LetterState = 'idle' | 'walk';
/** One horizontal strip of 8 frames per letter and state (made by scripts/maze/slice.py). */
export const letterStrip = (letter: string, state: LetterState) => `${BASE}/letters/${state}/${letterKey(letter)}.webp`;
export const letterRatio = (letter: string, state: LetterState) => {
  const m = (letterMeta as Record<string, Record<LetterState, { w: number; h: number }>>)[letterKey(letter)][state];
  return m.w / m.h;
};
/** Every strip is cut from sheets of the same scale, so a letter's frame is this much taller than an average one. */
export const letterHeightFactor = (letter: string, state: LetterState) => {
  const meta = letterMeta as Record<string, Record<LetterState, { w: number; h: number }>>;
  return meta[letterKey(letter)][state].h / meta[letterKey(letter)].idle.h;
};

/** Houses A–D come with their letter painted on; any other letter is written on a plaque over the roof. */
export const hasPaintedLetter = (letter: string) => letter.length === 1 && 'ABCD'.includes(letter);
export const HOUSE_VARIANTS = ['a', 'b', 'c', 'd'] as const;
export const houseVariant = (letter: string) => (hasPaintedLetter(letter) ? HOUSE_VARIANTS.indexOf(letter.toLowerCase() as never) : [...letter].reduce((n, c) => n + c.charCodeAt(0), 0) % 4);
/** The house picture for a letter: A–D have a house with the letter painted on; any other letter gets a house of a colour with a plaque on it. */
export const houseSprite = (letter: string) => `house-${hasPaintedLetter(letter) ? letter.toLowerCase() : HOUSE_VARIANTS[houseVariant(letter)]}`;
export const HOUSE_COLORS = ['#e0457b', '#f19a1a', '#1f6fe0', '#33a02c'];
/** Where the plaque of the painted houses is (fractions of the house picture), measured on the art. */
export const PLAQUE = { x: 0.455, y: 0.4, size: 0.3 };
/** The colours of the four answer tiles. */
export const TILE_COLORS = [
  { bg: '#ffd0e4', border: '#f06aa6', ink: '#e0457b' },
  { bg: '#ffe9a0', border: '#f4b21a', ink: '#e8890c' },
  { bg: '#c7e6ff', border: '#4aa3ee', ink: '#1f6fe0' },
  { bg: '#c9f2c0', border: '#55b848', ink: '#33a02c' },
];

import { VI_LETTERS } from '@/features/learning/content/viLetters';

/**
 * The letter maze: a picture of a garden with paths and a few houses. A letter appears (the child first picks it out of
 * four), then the child drags it along the paths to the house with its own letter. The paths and houses are in the
 * pictures (see walk.ts); this file holds the levels, the letters and the steps of a level, all pure and testable.
 */
export interface LevelDef {
  n: number;
  /** Which of the 5 pictures (walk.ts getMap). */
  map: number;
  /** How many houses the picture has. */
  houses: number;
  /** The letters this level helps home. */
  pool: string[];
}
/** `map` is the picture shown as the world's cover. */
export interface World { id: number; name: string; map: number; levels: number[] }

/** The letters the art has (the Vietnamese alphabet up to N, accents included). */
export const ALPHABET = ['A', 'Ă', 'Â', 'B', 'C', 'D', 'Đ', 'E', 'Ê', 'G', 'H', 'I', 'K', 'L', 'M', 'N'];
export const LEVELS: LevelDef[] = [
  // world 1, the garden: ten pictures, three houses at first, then four
  { n: 1, map: 1, houses: 3, pool: ['A', 'B', 'C', 'D'] },
  { n: 2, map: 2, houses: 3, pool: ['Ă', 'Â', 'E', 'Ê'] },
  { n: 3, map: 3, houses: 3, pool: ['G', 'H', 'I', 'K'] },
  { n: 4, map: 4, houses: 3, pool: ['L', 'M', 'N', 'A'] },
  { n: 5, map: 5, houses: 3, pool: ['B', 'C', 'D', 'Đ'] },
  { n: 6, map: 6, houses: 4, pool: ['A', 'Ă', 'Â', 'B', 'C'] },
  { n: 7, map: 7, houses: 4, pool: ['D', 'Đ', 'E', 'Ê', 'G'] },
  { n: 8, map: 8, houses: 4, pool: ['H', 'I', 'K', 'L', 'M'] },
  { n: 9, map: 9, houses: 4, pool: ['N', 'A', 'B', 'C', 'D'] },
  { n: 10, map: 10, houses: 4, pool: ['Ă', 'Â', 'Đ', 'Ê', 'K', 'M'] },
  // world 2, the town square: ten pictures, four houses each (the shop, the school, the pink house, the blue house)
  { n: 11, map: 11, houses: 4, pool: ['A', 'B', 'C', 'D', 'E'] },
  { n: 12, map: 12, houses: 4, pool: ['Ă', 'Â', 'Ê', 'G', 'H'] },
  { n: 13, map: 13, houses: 4, pool: ['I', 'K', 'L', 'M', 'N'] },
  { n: 14, map: 14, houses: 4, pool: ['A', 'Ă', 'Â', 'B', 'C'] },
  { n: 15, map: 15, houses: 4, pool: ['D', 'Đ', 'E', 'Ê', 'G'] },
  { n: 16, map: 16, houses: 4, pool: ['H', 'I', 'K', 'L', 'M'] },
  { n: 17, map: 17, houses: 4, pool: ['N', 'A', 'Ă', 'Â', 'B', 'C'] },
  { n: 18, map: 18, houses: 4, pool: ['D', 'Đ', 'E', 'Ê', 'G', 'H'] },
  { n: 19, map: 19, houses: 4, pool: ['I', 'K', 'L', 'M', 'N', 'A'] },
  { n: 20, map: 20, houses: 4, pool: ['Ă', 'Â', 'Đ', 'Ê', 'K', 'M'] },
  // world 3, the forest of tree houses: ten pictures, three houses each
  { n: 21, map: 21, houses: 3, pool: ['A', 'B', 'C', 'D'] },
  { n: 22, map: 22, houses: 3, pool: ['Ă', 'Â', 'E', 'Ê'] },
  { n: 23, map: 23, houses: 3, pool: ['G', 'H', 'I', 'K'] },
  { n: 24, map: 24, houses: 3, pool: ['L', 'M', 'N', 'A'] },
  { n: 25, map: 25, houses: 3, pool: ['B', 'C', 'D', 'Đ'] },
  { n: 26, map: 26, houses: 3, pool: ['E', 'Ê', 'G', 'H', 'I'] },
  { n: 27, map: 27, houses: 3, pool: ['K', 'L', 'M', 'N', 'A'] },
  { n: 28, map: 28, houses: 3, pool: ['Ă', 'Â', 'B', 'C', 'D'] },
  { n: 29, map: 29, houses: 3, pool: ['Đ', 'E', 'Ê', 'G', 'H'] },
  { n: 30, map: 30, houses: 3, pool: ['I', 'K', 'L', 'M', 'N', 'Ă'] },
  // world 4, the ocean: ten pictures, four shell houses each
  { n: 31, map: 31, houses: 4, pool: ['A', 'B', 'C', 'D'] },
  { n: 32, map: 32, houses: 4, pool: ['Ă', 'Â', 'E', 'Ê', 'G'] },
  { n: 33, map: 33, houses: 4, pool: ['H', 'I', 'K', 'L', 'M'] },
  { n: 34, map: 34, houses: 4, pool: ['N', 'A', 'Ă', 'Â', 'B'] },
  { n: 35, map: 35, houses: 4, pool: ['C', 'D', 'Đ', 'E', 'Ê'] },
  { n: 36, map: 36, houses: 4, pool: ['G', 'H', 'I', 'K', 'L', 'M'] },
  { n: 37, map: 37, houses: 4, pool: ['N', 'A', 'B', 'C', 'D', 'Đ'] },
  { n: 38, map: 38, houses: 4, pool: ['Ă', 'Â', 'E', 'Ê', 'G', 'H'] },
  { n: 39, map: 39, houses: 4, pool: ['I', 'K', 'L', 'M', 'N', 'A'] },
  { n: 40, map: 40, houses: 4, pool: ['Ă', 'Â', 'Đ', 'Ê', 'K', 'M', 'N'] },
  // world 5, the rainbow kingdom: ten pictures, four pink houses each (three in the last)
  { n: 41, map: 41, houses: 4, pool: ['A', 'B', 'C', 'D'] },
  { n: 42, map: 42, houses: 4, pool: ['Ă', 'Â', 'E', 'Ê', 'G'] },
  { n: 43, map: 43, houses: 4, pool: ['H', 'I', 'K', 'L', 'M'] },
  { n: 44, map: 44, houses: 4, pool: ['N', 'A', 'Ă', 'Â', 'B'] },
  { n: 45, map: 45, houses: 4, pool: ['C', 'D', 'Đ', 'E', 'Ê'] },
  { n: 46, map: 46, houses: 4, pool: ['G', 'H', 'I', 'K', 'L', 'M'] },
  { n: 47, map: 47, houses: 4, pool: ['N', 'A', 'B', 'C', 'D', 'Đ'] },
  { n: 48, map: 48, houses: 4, pool: ['Ă', 'Â', 'E', 'Ê', 'G', 'H'] },
  { n: 49, map: 49, houses: 4, pool: ['I', 'K', 'L', 'M', 'N', 'A'] },
  { n: 50, map: 50, houses: 3, pool: ['Ă', 'Â', 'Đ', 'Ê', 'K', 'M', 'N'] },
];
export const WORLDS: World[] = [
  { id: 1, name: 'Khu vườn chữ cái', map: 1, levels: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] },
  { id: 2, name: 'Quảng trường vui vẻ', map: 11, levels: [11, 12, 13, 14, 15, 16, 17, 18, 19, 20] },
  { id: 3, name: 'Rừng nhà trên cây', map: 21, levels: [21, 22, 23, 24, 25, 26, 27, 28, 29, 30] },
  { id: 4, name: 'Đại dương kỳ diệu', map: 31, levels: [31, 32, 33, 34, 35, 36, 37, 38, 39, 40] },
  { id: 5, name: 'Vương quốc cầu vồng', map: 41, levels: [41, 42, 43, 44, 45, 46, 47, 48, 49, 50] },
];
export const ROUNDS_PER_LEVEL = 3;
export const levelDef = (n: number) => LEVELS.find((l) => l.n === n)!;

function shuffled<T>(list: T[], rng: () => number): T[] {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** The letters this level helps home: three different ones. */
export const lettersFor = (level: LevelDef, rng: () => number = Math.random) => shuffled(level.pool, rng).slice(0, ROUNDS_PER_LEVEL);
/** Four letters to pick from, the right one among them. */
export function optionsFor(level: LevelDef, letter: string, rng: () => number = Math.random): string[] {
  const near = shuffled(level.pool.filter((l) => l !== letter), rng);
  const others = shuffled(ALPHABET.filter((l) => l !== letter && !level.pool.includes(l)), rng);
  return shuffled([letter, ...[...near, ...others].slice(0, 3)], rng);
}
/** The letters on the houses, one for each house of the picture: the right one and others from the level. */
export function houseLetters(level: LevelDef, letter: string, rng: () => number = Math.random): string[] {
  const near = shuffled(level.pool.filter((l) => l !== letter), rng);
  const others = shuffled(ALPHABET.filter((l) => l !== letter && !level.pool.includes(l)), rng);
  return shuffled([letter, ...[...near, ...others].slice(0, level.houses - 1)], rng);
}
/** How a letter's name is read aloud to a child. */
export const letterSpoken = (upper: string) => VI_LETTERS.find((l) => l.upper === upper)?.spoken ?? upper.toLowerCase();

// ---- one level, step by step ----

export type Phase = 'pick' | 'right' | 'maze' | 'wrongHouse' | 'home' | 'done';
export interface LevelState {
  letters: string[];
  round: number;
  phase: Phase;
  mistakes: number;
  /** The letter picked wrongly, or the letter of the house walked into wrongly. */
  mistaken: string | null;
  /** The letters already picked wrongly for the current letter: they cannot be picked again. */
  missed: string[];
}
export type LevelAction = { type: 'pick'; letter: string } | { type: 'continue' } | { type: 'again' } | { type: 'arrive'; houseLetter: string } | { type: 'next' };

export const startLevel = (letters: string[]): LevelState => ({ letters, round: 0, phase: 'pick', mistakes: 0, mistaken: null, missed: [] });
export const currentLetter = (s: LevelState) => s.letters[s.round];

export function levelReducer(s: LevelState, a: LevelAction): LevelState {
  switch (a.type) {
    case 'pick':
      if (s.phase !== 'pick' || s.missed.includes(a.letter)) return s;
      // a wrong pick only says so and stays on the same question: a young child cannot be asked to press "try again"
      return a.letter === currentLetter(s) ? { ...s, phase: 'right', mistaken: null } : { ...s, mistaken: a.letter, missed: [...s.missed, a.letter], mistakes: s.mistakes + 1 };
    case 'continue': return s.phase === 'right' ? { ...s, phase: 'maze' } : s;
    // after a wrong house the letter goes back to the start
    case 'again': return s.phase === 'wrongHouse' ? { ...s, phase: 'maze', mistaken: null } : s;
    case 'arrive':
      if (s.phase !== 'maze') return s;
      return a.houseLetter === currentLetter(s) ? { ...s, phase: 'home' } : { ...s, phase: 'wrongHouse', mistaken: a.houseLetter, mistakes: s.mistakes + 1 };
    case 'next':
      if (s.phase !== 'home') return s;
      return s.round + 1 < s.letters.length ? { ...s, round: s.round + 1, phase: 'pick', mistaken: null, missed: [] } : { ...s, phase: 'done' };
  }
}

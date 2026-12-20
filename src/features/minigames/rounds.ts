import { INITIAL_WORDS, initialLetter, soundsAlike, spellWordsFor, wordLetters, wordsFor, type PicWord, type Region } from './content/words';

export type Rand = () => number;

export function mulberry32(seed: number): Rand {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
export const shuffle = <T>(xs: T[], rand: Rand): T[] => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const pick = <T>(xs: T[], rand: Rand): T => xs[Math.floor(rand() * xs.length)];
const int = (lo: number, hi: number, rand: Rand) => lo + Math.floor(rand() * (hi - lo + 1));

/** Numeric answer choices: the answer plus near misses, all distinct and within [min, max]. */
export function numOptions(correct: number, min: number, max: number, count: number, rand: Rand): number[] {
  const set = new Set<number>([correct]);
  for (const d of shuffle([-3, -2, -1, 1, 2, 3], rand)) {
    const v = correct + d;
    if (set.size < count && v >= min && v <= max) set.add(v);
  }
  for (let v = min; set.size < count && v <= max; v++) set.add(v);
  return shuffle([...set], rand);
}

/** The kit only draws A–Z, so picture→letter games use words whose first letter is one of those (no Đ/Ê/Ô/Ă/Â/Ơ/Ư). */
const kitInitial = (w: PicWord) => /^[A-Z]$/.test(initialLetter(w.word));
/** The picture words as this region names them, and the ones among them the kit can show a letter for. */
export const initialWords = (region: Region = 'north'): PicWord[] => wordsFor(INITIAL_WORDS, region);
export const kitInitialWords = (region: Region = 'north'): PicWord[] => initialWords(region).filter(kitInitial);

// ───────── Match Letters ─────────
export interface MatchLettersRound {
  pairs: { letter: string; word: string; objectId: string }[];
  /** Pictures in display order (shuffled independently of the letters). */
  pictures: { letter: string; word: string; objectId: string }[];
}
export function makeMatchLetters(rand: Rand, size = 6, region: Region = 'north'): MatchLettersRound {
  const byLetter = new Map<string, PicWord[]>();
  for (const w of kitInitialWords(region)) {
    const l = initialLetter(w.word);
    byLetter.set(l, [...(byLetter.get(l) ?? []), w]);
  }
  const letters: string[] = [];
  for (const l of shuffle([...byLetter.keys()], rand)) {
    if (letters.length < size && !letters.some((x) => soundsAlike(x, l))) letters.push(l);
  }
  const pairs = letters.sort((a, b) => a.localeCompare(b, 'vi')).map((letter) => ({ letter, ...pick(byLetter.get(letter)!, rand) }));
  return { pairs, pictures: shuffle(pairs, rand) };
}

// ───────── Find the Letter ─────────
export interface FindLetterRound {
  letter: string;
  tiles: { objectId: string; word: string; correct: boolean }[];
  targets: number;
}
/** The design asks for "the picture whose name begins with the letter": exactly one target among 15 pictures. */
export function makeFindLetter(rand: Rand, total = 15, maxTargets = 1, region: Region = 'north'): FindLetterRound {
  const words = initialWords(region);
  const letters = [...new Set(kitInitialWords(region).map((w) => initialLetter(w.word)))];
  const letter = pick(letters, rand);
  const right = words.filter((w) => initialLetter(w.word) === letter);
  const targets = Math.min(right.length, int(1, maxTargets, rand));
  const chosen = shuffle(right, rand).slice(0, targets);
  const wrong = shuffle(words.filter((w) => !soundsAlike(initialLetter(w.word), letter)), rand).slice(0, total - targets);
  const tiles = shuffle([...chosen.map((w) => ({ ...w, correct: true })), ...wrong.map((w) => ({ ...w, correct: false }))], rand);
  return { letter, tiles, targets };
}

// ───────── Build the Word / Missing Letter ─────────
export interface SpellRound {
  word: string;
  objectId: string;
  letters: string[];
}
export function makeBuildWord(rand: Rand, avoid?: string, region: Region = 'north'): SpellRound {
  const w = pick(spellWordsFor(region).filter((x) => x.word !== avoid && wordLetters(x.word).every((l) => /^[A-Z]$/.test(l))), rand);
  return { word: w.word, objectId: w.objectId, letters: wordLetters(w.word) };
}
export interface MissingRound extends SpellRound {
  missingIndex: number;
}
export function makeMissingLetter(rand: Rand, avoid?: string, region: Region = 'north'): MissingRound {
  const r = makeBuildWord(rand, avoid, region);
  return { ...r, missingIndex: Math.floor(rand() * r.letters.length) };
}

// ───────── Count Objects ─────────
export const COUNT_OBJECTS = ['banana', 'cherry', 'strawberry', 'pear', 'peach', 'plum', 'duck', 'pig', 'rabbit', 'sheep', 'cookie', 'cupcake', 'candy', 'lollipop', 'drum', 'doll', 'block', 'puzzle-piece'];
export interface CountRound {
  objectId: string;
  count: number;
  options: number[];
}
export function makeCount(rand: Rand): CountRound {
  const count = int(1, 10, rand);
  return { objectId: pick(COUNT_OBJECTS, rand), count, options: numOptions(count, 1, 12, 4, rand) };
}

// ───────── Compare Numbers ─────────
export type CompareSign = '<' | '=' | '>';
export interface CompareRound {
  a: number;
  b: number;
  answer: CompareSign;
}
export const compareSign = (a: number, b: number): CompareSign => (a < b ? '<' : a > b ? '>' : '=');
export function makeCompare(rand: Rand): CompareRound {
  const a = int(0, 20, rand);
  const b = rand() < 0.2 ? a : int(0, 20, rand);
  return { a, b, answer: compareSign(a, b) };
}

// ───────── Addition / Subtraction (two different pictures, like the kit) ─────────
export const ARITH_OBJECTS = ['strawberry', 'cake-slice', 'waffle', 'duck', 'snail', 'cherry', 'cookie', 'cupcake', 'pear', 'peach', 'candy', 'lollipop', 'sheep', 'pig', 'bird'];
export interface ArithRound {
  op: '+' | '-';
  a: number;
  b: number;
  objA: string;
  objB: string;
  answer: number;
  options: number[];
}
export function makeAdd(rand: Rand): ArithRound {
  const a = int(1, 9, rand);
  const b = int(1, 10 - a, rand);
  const [objA, objB] = shuffle(ARITH_OBJECTS, rand);
  return { op: '+', a, b, objA, objB, answer: a + b, options: numOptions(a + b, 1, 12, 3, rand) };
}
export function makeSub(rand: Rand): ArithRound {
  const a = int(2, 10, rand);
  const b = int(1, a - 1, rand);
  const [objA, objB] = shuffle(ARITH_OBJECTS, rand);
  return { op: '-', a, b, objA, objB, answer: a - b, options: numOptions(a - b, 0, 10, 3, rand) };
}

// ───────── Memory Cards ─────────
export const MEMORY_OBJECTS = ['banana', 'cherry', 'strawberry', 'pear', 'peach', 'plum', 'pineapple', 'duck', 'pig', 'rabbit', 'sheep', 'bird', 'cookie', 'cupcake', 'candy', 'lollipop', 'drum', 'doll', 'block', 'puzzle-piece', 'turtle', 'cow', 'monkey', 'fox'];
export interface MemoryRound {
  cards: { id: string; objectId: string }[];
  pairs: number;
}
export function makeMemory(rand: Rand, pairs = 6): MemoryRound {
  const objs = shuffle(MEMORY_OBJECTS, rand).slice(0, pairs);
  const cards = shuffle(objs.flatMap((o) => [{ id: `${o}-a`, objectId: o }, { id: `${o}-b`, objectId: o }]), rand);
  return { cards, pairs };
}

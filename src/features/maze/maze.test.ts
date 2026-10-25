import { describe, expect, it } from 'vitest';
import { ALPHABET, LEVELS, ROUNDS_PER_LEVEL, WORLDS, currentLetter, houseLetters, letterSpoken, lettersFor, levelReducer, optionsFor, startLevel, type LevelAction } from './maze';
import { getMap, MAP_COUNT } from './walk';
import { houseSprite, letterKey, letterStrip, hasPaintedLetter } from './assets';
import { levelUnlocked, worldUnlocked } from './progress';

describe('levels and letters', () => {
  it('has a level for every picture, each with enough letters for the houses of its picture', () => {
    expect(LEVELS).toHaveLength(MAP_COUNT);
    for (const l of LEVELS) {
      expect(l.pool.length).toBeGreaterThanOrEqual(l.houses);
      expect(l.pool.every((x) => ALPHABET.includes(x))).toBe(true);
      expect(l.houses).toBe(getMap(l.map).houses.length);
    }
  });
  it('puts every level in a world, once: ten each in the garden, the town square, the forest and the ocean, and the rainbow kingdom', () => {
    expect(WORLDS.flatMap((w) => w.levels)).toEqual(LEVELS.map((l) => l.n));
    expect(WORLDS.map((w) => w.levels.length)).toEqual([10, 10, 10, 10, 10]);
    expect(LEVELS.slice(10, 20).every((l) => l.houses === 4)).toBe(true);
    expect(LEVELS.slice(20, 30).every((l) => l.houses === 3)).toBe(true);
    expect(LEVELS.slice(30, 40).every((l) => l.houses === 4)).toBe(true);
    expect(LEVELS.slice(40, 49).every((l) => l.houses === 4)).toBe(true);
    expect(LEVELS[49].houses).toBe(3);
    expect(LEVELS.slice(0, 5).every((l) => l.houses === 3)).toBe(true);
    expect(LEVELS.slice(5, 10).every((l) => l.houses === 4)).toBe(true);
  });
  it('has an art file for every letter, in both poses', () => {
    expect(ALPHABET).toHaveLength(16);
    expect(new Set(ALPHABET.map(letterKey)).size).toBe(16);
    expect(letterKey('Ă')).toBe('AW');
    expect(letterStrip('Đ', 'walk')).toBe('/assets/maze/letters/walk/DD.webp');
  });
  it('picks three different letters, four options with the right one, and houses (one per house) that include it', () => {
    for (const l of LEVELS) {
      const letters = lettersFor(l);
      expect(new Set(letters).size).toBe(ROUNDS_PER_LEVEL);
      const options = optionsFor(l, letters[0]);
      expect(options).toHaveLength(4);
      expect(new Set(options).size).toBe(4);
      expect(options).toContain(letters[0]);
      const houses = houseLetters(l, letters[0]);
      expect(houses).toHaveLength(l.houses);
      expect(houses).toContain(letters[0]);
      expect(new Set(houses).size).toBe(l.houses);
    }
  });
  it('reads letter names the Vietnamese way, accents included', () => {
    expect(letterSpoken('B')).toBe('bê');
    expect(letterSpoken('C')).toBe('xê');
    expect(letterSpoken('Ă')).toBe('á');
  });
  it('opens a level when the one before is done, and a world with its first level', () => {
    expect(levelUnlocked(undefined, 1)).toBe(true);
    expect(levelUnlocked([], 2)).toBe(false);
    expect(levelUnlocked([1], 2)).toBe(true);
    expect(worldUnlocked([1, 2], 1)).toBe(true);
    expect(worldUnlocked([1, 2, 3, 4, 5, 6, 7, 8, 9], 2)).toBe(false);
    expect(worldUnlocked([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 2)).toBe(true);
    expect(worldUnlocked([1, 2, 3, 4, 5, 6, 7, 8, 9, 10], 3)).toBe(false);
    const upTo = (n: number) => [...Array(n).keys()].map((i) => i + 1);
    expect(worldUnlocked(upTo(20), 3)).toBe(true);
    expect(worldUnlocked(upTo(29), 4)).toBe(false);
    expect(worldUnlocked(upTo(30), 4)).toBe(true);
    expect(worldUnlocked(upTo(39), 5)).toBe(false);
    expect(worldUnlocked(upTo(40), 5)).toBe(true);
    expect(worldUnlocked(upTo(50), 5)).toBe(true);
  });
});

describe('the house a letter goes home to', () => {
  it('shows the house with the same letter painted on for A–D, never another letter', () => {
    expect(['A', 'B', 'C', 'D'].map(houseSprite)).toEqual(['house-a', 'house-b', 'house-c', 'house-d']);
  });
  it('gives every other letter one of the four houses, with its own plaque on it', () => {
    for (const l of ALPHABET.filter((x) => !hasPaintedLetter(x))) {
      expect(['house-a', 'house-b', 'house-c', 'house-d']).toContain(houseSprite(l));
      expect(hasPaintedLetter(l)).toBe(false);
    }
  });
});

describe('levelReducer', () => {
  const run = (s: ReturnType<typeof startLevel>, ...a: LevelAction[]) => a.reduce(levelReducer, s);
  const s0 = startLevel(['B', 'A', 'C']);
  it('goes pick → right → maze → home for a correct round, then on to the next letter', () => {
    const s = run(s0, { type: 'pick', letter: 'B' }, { type: 'continue' }, { type: 'arrive', houseLetter: 'B' });
    expect(s.phase).toBe('home');
    expect(run(s, { type: 'next' })).toMatchObject({ phase: 'pick', round: 1 });
    expect(currentLetter(run(s, { type: 'next' }))).toBe('A');
  });
  it('stays on the same question after a wrong pick, and a wrong letter cannot be picked twice', () => {
    const s = run(s0, { type: 'pick', letter: 'C' });
    expect(s).toMatchObject({ phase: 'pick', mistaken: 'C', mistakes: 1, missed: ['C'] });
    expect(run(s, { type: 'pick', letter: 'C' })).toBe(s);
    expect(run(s, { type: 'pick', letter: 'A' })).toMatchObject({ phase: 'pick', missed: ['C', 'A'], mistakes: 2 });
    expect(run(s, { type: 'pick', letter: 'B' }).phase).toBe('right');
  });
  it('forgets the wrong letters for the next letter', () => {
    const s = run(s0, { type: 'pick', letter: 'C' }, { type: 'pick', letter: 'B' }, { type: 'continue' }, { type: 'arrive', houseLetter: 'B' }, { type: 'next' });
    expect(s).toMatchObject({ phase: 'pick', round: 1, missed: [], mistaken: null, mistakes: 1 });
  });
  it('sends the letter back to the start after the wrong house', () => {
    const s = run(s0, { type: 'pick', letter: 'B' }, { type: 'continue' }, { type: 'arrive', houseLetter: 'C' });
    expect(s).toMatchObject({ phase: 'wrongHouse', mistaken: 'C', mistakes: 1 });
    expect(run(s, { type: 'again' }).phase).toBe('maze');
  });
  it('finishes after the third letter is home', () => {
    let s = s0;
    for (const letter of ['B', 'A', 'C']) s = run(s, { type: 'pick', letter }, { type: 'continue' }, { type: 'arrive', houseLetter: letter }, { type: 'next' });
    expect(s.phase).toBe('done');
    expect(s.mistakes).toBe(0);
  });
  it('ignores actions that do not fit the phase', () => {
    expect(run(s0, { type: 'continue' }, { type: 'arrive', houseLetter: 'B' }, { type: 'next' })).toBe(s0);
  });
});

import { ARITH_OBJECTS, COUNT_OBJECTS, MEMORY_OBJECTS, compareSign, makeAdd, makeBuildWord, makeCompare, makeCount, makeFindLetter, makeMatchLetters, makeMemory, makeMissingLetter, initialWords, makeSub, mulberry32, numOptions } from './rounds';
import { initialLetter, soundsAlike, spellWordsFor, wordLetters } from './content/words';
import { hasObject } from '@/shared/lib/assets';

const seeds = Array.from({ length: 300 }, (_, i) => i + 1);
const REGIONS = ['north', 'south'] as const;

describe('numOptions', () => {
  it('always includes the answer, is distinct and bounded', () => {
    for (const s of seeds) {
      const r = mulberry32(s);
      const correct = Math.floor(r() * 10) + 1;
      const o = numOptions(correct, 1, 12, 4, r);
      expect(o).toContain(correct);
      expect(new Set(o).size).toBe(o.length);
      expect(o).toHaveLength(4);
      for (const v of o) { expect(v).toBeGreaterThanOrEqual(1); expect(v).toBeLessThanOrEqual(12); }
    }
  });
});

describe('Match Letters', () => {
  it.each(REGIONS)('has 6 distinct, non-sound-alike letters (A–Z only) whose pictures really start with them (%s)', (region) => {
    for (const s of seeds) {
      const { pairs, pictures } = makeMatchLetters(mulberry32(s), 6, region);
      expect(pairs).toHaveLength(6);
      expect(new Set(pairs.map((p) => p.letter)).size).toBe(6);
      for (const p of pairs) expect(p.letter).toMatch(/^[A-Z]$/);
      for (const a of pairs) for (const b of pairs) if (a !== b) expect(soundsAlike(a.letter, b.letter), `${a.letter}/${b.letter}`).toBe(false);
      for (const p of pairs) expect(initialLetter(p.word)).toBe(p.letter);
      expect(pictures.map((p) => p.letter).sort()).toEqual(pairs.map((p) => p.letter).sort());
    }
  });
});

describe('Find the Letter', () => {
  it('uses the regional name: H finds heo in the south, L finds lợn in the north (as the right answer)', () => {
    const named = (region: 'north' | 'south', letter: string) => {
      for (const s of seeds) {
        const r = makeFindLetter(mulberry32(s), 15, 1, region);
        const pig = r.tiles.find((t) => t.objectId === 'pig');
        if (pig?.correct && r.letter === letter) return pig;
      }
    };
    expect(named('south', 'H')).toMatchObject({ word: 'heo', correct: true });
    expect(named('north', 'L')).toMatchObject({ word: 'lợn', correct: true });
    expect(named('north', 'H')).toBeUndefined();
    expect(named('south', 'L')).toBeUndefined();
  });
  it.each(REGIONS)('marks exactly the pictures starting with the letter, and never mixes in sound-alikes (%s)', (region) => {
    for (const s of seeds) {
      const r = makeFindLetter(mulberry32(s), 15, 1, region);
      expect(r.tiles).toHaveLength(15);
      expect(new Set(r.tiles.map((t) => t.objectId)).size).toBe(15);
      expect(r.letter).toMatch(/^[A-Z]$/);
      expect(r.tiles.filter((t) => t.correct)).toHaveLength(r.targets);
      expect(r.targets).toBe(1);
      for (const t of r.tiles) {
        expect(initialLetter(t.word) === r.letter, `${t.word} vs ${r.letter}`).toBe(t.correct);
        if (!t.correct) expect(soundsAlike(initialLetter(t.word), r.letter)).toBe(false);
      }
    }
  });
});

describe('Build the Word / Missing Letter', () => {
  it('spell real picture words letter by letter', () => {
    for (const s of seeds) {
      const b = makeBuildWord(mulberry32(s));
      expect(b.letters).toEqual(wordLetters(b.word));
      for (const l of b.letters) expect(l).toMatch(/^[A-Z]$/);
      expect(spellWordsFor('north').some((w) => w.word === b.word && w.objectId === b.objectId)).toBe(true);
      const m = makeMissingLetter(mulberry32(s));
      expect(m.missingIndex).toBeGreaterThanOrEqual(0);
      expect(m.missingIndex).toBeLessThan(m.letters.length);
    }
  });
  it('asks for words that start with a digraph (ch, kh…), spelt letter by letter', () => {
    const words = new Set<string>();
    for (const s of seeds) {
      const b = makeBuildWord(mulberry32(s));
      if (/^(ch|kh|th|nh|tr)/.test(b.word)) { words.add(b.word); expect(b.letters.slice(0, 2)).toEqual([...b.word.slice(0, 2).toUpperCase()]); }
    }
    expect([...words].some((w) => w.startsWith('kh'))).toBe(true);
    expect([...words].some((w) => w.startsWith('ch'))).toBe(true);
  });
  it('spells heo only in the south', () => {
    const seen = (region: 'north' | 'south') => seeds.some((s) => makeBuildWord(mulberry32(s), undefined, region).word === 'heo');
    expect(seen('south')).toBe(true);
    expect(seen('north')).toBe(false);
  });
  it('can avoid repeating the previous word', () => {
    for (const s of seeds) expect(makeBuildWord(mulberry32(s), 'xe').word).not.toBe('xe');
  });
});

describe('Count / Compare / Add / Subtract', () => {
  it('count rounds are consistent', () => {
    for (const s of seeds) {
      const r = makeCount(mulberry32(s));
      expect(r.options).toContain(r.count);
      expect(COUNT_OBJECTS).toContain(r.objectId);
      expect(hasObject(r.objectId)).toBe(true);
    }
  });
  it('compare answer matches the numbers, and equal cases occur', () => {
    let equals = 0;
    for (const s of seeds) {
      const r = makeCompare(mulberry32(s));
      expect(r.answer).toBe(r.a < r.b ? '<' : r.a > r.b ? '>' : '=');
      expect(compareSign(r.a, r.b)).toBe(r.answer);
      if (r.answer === '=') equals++;
    }
    expect(equals).toBeGreaterThan(20);
  });
  it('addition: sum ≤ 10, two different pictures, answer among options', () => {
    for (const s of seeds) {
      const r = makeAdd(mulberry32(s));
      expect(r.a + r.b).toBeLessThanOrEqual(10);
      expect(r.a).toBeGreaterThanOrEqual(1);
      expect(r.b).toBeGreaterThanOrEqual(1);
      expect(r.answer).toBe(r.a + r.b);
      expect(r.options).toContain(r.answer);
      expect(r.objA).not.toBe(r.objB);
      expect(hasObject(r.objA) && hasObject(r.objB)).toBe(true);
    }
  });
  it('subtraction: a ≤ 10, 0 < b < a, answer among options', () => {
    for (const s of seeds) {
      const r = makeSub(mulberry32(s));
      expect(r.a).toBeLessThanOrEqual(10);
      expect(r.b).toBeGreaterThan(0);
      expect(r.b).toBeLessThan(r.a);
      expect(r.answer).toBe(r.a - r.b);
      expect(r.options).toContain(r.answer);
    }
  });
  it('all arithmetic and memory pictures exist in the kit', () => {
    for (const id of [...ARITH_OBJECTS, ...MEMORY_OBJECTS, ...COUNT_OBJECTS]) expect(hasObject(id), id).toBe(true);
    for (const w of initialWords()) expect(hasObject(w.objectId)).toBe(true);
  });
});

describe('Memory Cards', () => {
  it('has exactly two of each picture and unique card ids', () => {
    for (const s of seeds) {
      const r = makeMemory(mulberry32(s));
      expect(r.cards).toHaveLength(12);
      expect(new Set(r.cards.map((c) => c.id)).size).toBe(12);
      const counts = new Map<string, number>();
      for (const c of r.cards) counts.set(c.objectId, (counts.get(c.objectId) ?? 0) + 1);
      expect([...counts.values()].every((n) => n === 2)).toBe(true);
      expect(counts.size).toBe(r.pairs);
    }
  });
});

import { spokenLetter, LETTERS_AZ } from './kit/parts';
describe('spokenLetter', () => {
  it('has a reading for every key on the A–Z keyboard', () => {
    for (const l of LETTERS_AZ) expect(spokenLetter(l).length, l).toBeGreaterThan(0);
    expect(spokenLetter('W')).toBe('vê kép');
    expect(spokenLetter('B')).toBe('bê');
  });
});

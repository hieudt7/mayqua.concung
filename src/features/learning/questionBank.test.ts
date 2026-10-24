import { allQuestions, mathQuestions, vietnameseQuestions } from './questionBank';
import { ALL_SKILLS, MATH_SKILLS, VI_SKILLS, type Question } from './types';
import { VI_LETTERS } from './content/viLetters';
import { hasNumber, hasObject } from '@/shared/lib/assets';
import { assetExists } from './assetRefs';

const byType = <T extends Question['type']>(q: Question, t: T) => q.type === t;

describe('question bank — shape and distribution', () => {
  it('has exactly 100 math and 100 Vietnamese questions with unique ids', () => {
    expect(mathQuestions).toHaveLength(100);
    expect(vietnameseQuestions).toHaveLength(100);
    expect(new Set(allQuestions.map((q) => q.id)).size).toBe(200);
  });

  it('matches the planned skill distribution', () => {
    for (const s of [...MATH_SKILLS, ...VI_SKILLS]) {
      expect(allQuestions.filter((q) => q.skillId === s.id), s.id).toHaveLength(s.count);
    }
    expect(ALL_SKILLS.reduce((n, s) => n + s.count, 0)).toBe(200);
    expect(mathQuestions.every((q) => q.subject === 'math')).toBe(true);
    expect(vietnameseQuestions.every((q) => q.subject === 'vietnamese')).toBe(true);
  });

  it('has prompt, voice prompt, hints, explanation and a positive reward on every question', () => {
    for (const q of allQuestions) {
      expect(q.prompt.trim(), q.id).not.toBe('');
      expect(q.voicePrompt.trim(), q.id).not.toBe('');
      expect(q.hints.length, q.id).toBeGreaterThanOrEqual(1);
      expect(q.explanation.trim(), q.id).not.toBe('');
      expect(q.rewardCoins, q.id).toBeGreaterThan(0);
      expect([1, 2, 3]).toContain(q.difficulty);
    }
  });

  it('uses only NFC-normalised Vietnamese text', () => {
    for (const q of allQuestions) {
      const s = JSON.stringify(q);
      expect(s.normalize('NFC') === s, q.id).toBe(true);
    }
  });

  it('references only assets that exist', () => {
    for (const q of allQuestions) for (const a of q.assetIds) expect(assetExists(a), `${q.id} → ${a}`).toBe(true);
  });
});

describe('question bank — answers are independently correct', () => {
  it('COUNT_OBJECTS', () => {
    for (const q of allQuestions) {
      if (!byType(q, 'COUNT_OBJECTS') || q.type !== 'COUNT_OBJECTS') continue;
      expect(q.answer, q.id).toBe(q.payload.count);
      expect(q.payload.options).toContain(q.answer);
      expect(new Set(q.payload.options).size).toBe(q.payload.options.length);
      expect(q.payload.count).toBeGreaterThanOrEqual(1);
      expect(q.payload.count).toBeLessThanOrEqual(10);
      expect(hasObject(q.payload.objectId)).toBe(true);
    }
  });

  it('SELECT_ANSWER: answer is exactly one option, ids unique', () => {
    for (const q of allQuestions) {
      if (q.type !== 'SELECT_ANSWER') continue;
      const ids = q.payload.options.map((o) => o.id);
      expect(new Set(ids).size, q.id).toBe(ids.length);
      expect(ids.filter((i) => i === q.answer), q.id).toHaveLength(1);
    }
  });

  it('SELECT_ANSWER (number listening): spoken number matches the answer', () => {
    for (const q of mathQuestions) {
      if (q.type !== 'SELECT_ANSWER') continue;
      const opt = q.payload.options.find((o) => o.id === q.answer)!;
      expect(opt.item.kind).toBe('number');
      expect(hasNumber((opt.item as { value: number }).value)).toBe(true);
    }
  });

  it('MATCH_PAIRS: identity mapping, quantities equal numbers, no duplicates', () => {
    for (const q of allQuestions) {
      if (q.type !== 'MATCH_PAIRS') continue;
      expect(Object.keys(q.answer).length, q.id).toBe(q.payload.pairs.length);
      expect(new Set(q.payload.pairs.map((p) => p.id)).size).toBe(q.payload.pairs.length);
      for (const p of q.payload.pairs) {
        expect(q.answer[p.id], q.id).toBe(p.id);
        if (q.subject === 'math') {
          expect(p.left.kind).toBe('number');
          expect(p.right.kind).toBe('group');
          expect((p.left as { value: number }).value).toBe((p.right as { count: number }).count);
        } else {
          const up = (p.left as { value: string }).value;
          const lo = (p.right as { value: string }).value;
          expect(up.toLowerCase(), q.id).toBe(lo);
        }
      }
    }
  });

  it('COMPARE_GROUPS', () => {
    for (const q of allQuestions) {
      if (q.type !== 'COMPARE_GROUPS') continue;
      const { left, right, ask } = q.payload;
      expect(left).not.toBe(right);
      const expected = ask === 'more' ? (left > right ? 'left' : 'right') : left < right ? 'left' : 'right';
      expect(q.answer, q.id).toBe(expected);
    }
  });

  it('SEQUENCE (fill and order)', () => {
    for (const q of allQuestions) {
      if (q.type !== 'SEQUENCE') continue;
      const p = q.payload;
      if (p.mode === 'fill') {
        const gaps = p.series.filter((x) => x === null);
        expect(gaps, q.id).toHaveLength(1);
        const i = p.series.indexOf(null);
        const known = p.series.findIndex((x) => x !== null);
        const step = (p.series[known] as number) - known;
        expect(q.answer, q.id).toBe(step + i);
        expect(p.options).toContain(q.answer);
        expect(new Set(p.options).size).toBe(p.options.length);
      } else {
        const sorted = [...p.numbers].sort((a, b) => (p.direction === 'asc' ? a - b : b - a));
        expect(q.answer, q.id).toEqual(sorted);
        expect(new Set(p.numbers).size).toBe(p.numbers.length);
      }
    }
  });

  it('VISUAL_ARITHMETIC', () => {
    for (const q of allQuestions) {
      if (q.type !== 'VISUAL_ARITHMETIC') continue;
      const { op, a, b, options } = q.payload;
      const expected = op === '+' ? a + b : a - b;
      expect(q.answer, q.id).toBe(expected);
      expect(expected).toBeGreaterThanOrEqual(0);
      if (op === '+') expect(expected).toBeLessThanOrEqual(10);
      else expect(a).toBeLessThanOrEqual(10);
      expect(options).toContain(expected);
      expect(new Set(options).size).toBe(options.length);
    }
  });

  it('FIND_DIFFERENT', () => {
    for (const q of allQuestions) {
      if (q.type !== 'FIND_DIFFERENT') continue;
      expect(q.payload.base).not.toBe(q.payload.odd);
      expect(q.answer, q.id).toBe(q.payload.oddIndex);
      expect(q.payload.oddIndex).toBeGreaterThanOrEqual(0);
      expect(q.payload.oddIndex).toBeLessThan(q.payload.tiles);
    }
  });

  it('TRACE_LETTER', () => {
    for (const q of allQuestions) {
      if (q.type !== 'TRACE_LETTER') continue;
      expect(VI_LETTERS.some((l) => l.upper === q.payload.letter)).toBe(true);
      expect(q.answer.minCoverage).toBeGreaterThan(0.3);
      expect(q.answer.minCoverage).toBeLessThanOrEqual(0.9);
    }
  });

  it('BUILD_SYLLABLE: onset + rhyme spells the target and options contain both parts', () => {
    for (const q of allQuestions) {
      if (q.type !== 'BUILD_SYLLABLE') continue;
      expect((q.answer.onset + q.answer.rhyme).normalize('NFC'), q.id).toBe(q.payload.target);
      expect(q.payload.onsets).toContain(q.answer.onset);
      expect(q.payload.rhymes).toContain(q.answer.rhyme);
    }
  });

  it('MISSING_LETTER: answer is the letter at missingIndex', () => {
    for (const q of allQuestions) {
      if (q.type !== 'MISSING_LETTER') continue;
      expect([...q.payload.word][q.payload.missingIndex], q.id).toBe(q.answer);
      expect(q.payload.options).toContain(q.answer);
      expect(new Set(q.payload.options).size).toBe(q.payload.options.length);
    }
  });
});

describe('Vietnamese alphabet coverage', () => {
  it('has the 29 letters', () => {
    expect(VI_LETTERS.map((l) => l.upper).join('')).toBe('AĂÂBCDĐEÊGHIKLMNOÔƠPQRSTUƯVXY');
    expect(VI_LETTERS).toHaveLength(29);
  });

  it('practises every one of the 29 letters in recognise/listen questions', () => {
    const practised = new Set<string>();
    for (const q of vietnameseQuestions) {
      if (q.skillId !== 'vi.recognize' && q.skillId !== 'vi.listen') continue;
      if (q.type === 'SELECT_ANSWER') practised.add(String(q.answer).replace('L:', ''));
    }
    for (const l of VI_LETTERS) expect(practised.has(l.upper), l.upper).toBe(true);
  });

  it('covers all 29 letters in case-matching too', () => {
    const seen = new Set<string>();
    for (const q of vietnameseQuestions) if (q.type === 'MATCH_PAIRS') q.payload.pairs.forEach((p) => seen.add((p.left as { value: string }).value));
    expect(seen.size).toBe(29);
  });
});

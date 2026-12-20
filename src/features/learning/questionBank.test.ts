import { allQuestions, extraMathQuestions, extraVietnameseQuestions, mathQuestions, vietnameseQuestions } from './questionBank';
import { questionsForRegion } from './content/regional';
import { equationHolds } from './engine/equation';
import { objectName } from './content/objectNames';
import { ALL_SKILLS, MATH_SKILLS, VI_SKILLS, type Question } from './types';
import { VI_LETTERS } from './content/viLetters';
import { hasNumber, hasObject } from '@/shared/lib/assets';
import { assetExists } from './assetRefs';

const byType = <T extends Question['type']>(q: Question, t: T) => q.type === t;

describe('question bank — shape and distribution', () => {
  it('has the first 100 math and 100 Vietnamese questions, the extra 5–6 year old ones, and unique ids', () => {
    expect(mathQuestions).toHaveLength(100);
    expect(vietnameseQuestions).toHaveLength(100);
    expect(extraMathQuestions).toHaveLength(130);
    expect(extraVietnameseQuestions).toHaveLength(30);
    expect(new Set(allQuestions.map((q) => q.id)).size).toBe(360);
  });

  it('matches the planned skill distribution', () => {
    for (const s of [...MATH_SKILLS, ...VI_SKILLS]) {
      expect(allQuestions.filter((q) => q.skillId === s.id), s.id).toHaveLength(s.count);
    }
    expect(ALL_SKILLS.reduce((n, s) => n + s.count, 0)).toBe(360);
    expect([...mathQuestions, ...extraMathQuestions].every((q) => q.subject === 'math')).toBe(true);
    expect([...vietnameseQuestions, ...extraVietnameseQuestions].every((q) => q.subject === 'vietnamese')).toBe(true);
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

describe('extra questions for 5–6 year olds', () => {
  const equations = allQuestions.filter((q) => q.type === 'EQUATION');
  const evalTokens = (tokens: (number | string)[], x: number): boolean => {
    const at = tokens.indexOf('=');
    const side = (ts: (number | string)[]) => {
      let total = 0;
      let sign = 1;
      ts.forEach((t, i) => {
        if (i % 2 === 1) sign = t === '-' ? -1 : 1;
        else total += sign * (t === 'x' ? x : (t as number));
      });
      return total;
    };
    return side(tokens.slice(0, at)) === side(tokens.slice(at + 1));
  };

  it('EQUATION: written in numerals only, with exactly one x, and the stored answer makes it true', () => {
    expect(equations.length).toBe(100);
    for (const q of equations) {
      if (q.type !== 'EQUATION') continue;
      const { tokens, options } = q.payload;
      expect(tokens.filter((t) => t === 'x'), q.id).toHaveLength(1);
      expect(q.assetIds, q.id).toEqual([]);
      expect(evalTokens(tokens, q.answer), q.id).toBe(true);
      // the answer is the only option that works
      expect(options.filter((o) => evalTokens(tokens, o)), q.id).toEqual([q.answer]);
      expect(options).toContain(q.answer);
      expect(new Set(options).size).toBe(options.length);
      for (const t of tokens) if (typeof t === 'number') { expect(t).toBeGreaterThanOrEqual(0); expect(t).toBeLessThanOrEqual(19); }
      for (const o of options) { expect(o).toBeGreaterThanOrEqual(0); expect(o).toBeLessThanOrEqual(19); }
    }
  });

  it('EQUATION: numbers up to 19, the unknown sits in different places, and 3-number sums are there', () => {
    const two = equations.filter((q) => q.skillId === 'math.equation');
    const three = equations.filter((q) => q.skillId === 'math.equation3');
    expect(two).toHaveLength(60);
    expect(three).toHaveLength(40);
    const spots = new Set(two.map((q) => (q.type === 'EQUATION' ? q.payload.tokens.indexOf('x') : -1)));
    expect(spots.size).toBeGreaterThanOrEqual(3); // x first, in the middle, and as the result
    expect(three.every((q) => q.type === 'EQUATION' && q.payload.tokens.filter((t) => typeof t === 'number' || t === 'x').length === 4)).toBe(true);
    const biggest = Math.max(...equations.flatMap((q) => (q.type === 'EQUATION' ? q.payload.tokens.filter((t): t is number => typeof t === 'number') : [])));
    expect(biggest).toBeGreaterThanOrEqual(15);
    expect(new Set(equations.map((q) => q.prompt)).size).toBe(equations.length);
  });

  it('EQUATION_FILL: two boxes x and y, a list of numbers, and some pair from the list makes the sum true', () => {
    const fills = allQuestions.filter((q) => q.type === 'EQUATION_FILL');
    expect(fills).toHaveLength(30);
    for (const q of fills) {
      if (q.type !== 'EQUATION_FILL') continue;
      const { tokens, options } = q.payload;
      expect(tokens.filter((t) => t === 'x'), q.id).toHaveLength(1);
      expect(tokens.filter((t) => t === 'y'), q.id).toHaveLength(1);
      expect(options).toContain(q.answer.x);
      expect(options).toContain(q.answer.y);
      expect(new Set(options).size).toBe(options.length);
      expect(equationHolds(tokens, q.answer), q.id).toBe(true);
      expect(q.assetIds).toEqual([]);
      for (const t of tokens) if (typeof t === 'number') expect(t).toBeLessThanOrEqual(19);
    }
  });

  it('all extra questions are for the 5–6 band (difficulty 3), with the symbols read aloud', () => {
    for (const q of [...extraMathQuestions, ...extraVietnameseQuestions]) expect(q.difficulty, q.id).toBe(3);
    for (const q of equations) expect(q.voicePrompt).toMatch(/ích xì/);
  });

  it('digraph questions: the answer is a real digraph the word starts with, ch and tr never side by side', () => {
    const picture = extraVietnameseQuestions.filter((q) => q.skillId === 'vi.digraph' && q.type === 'SELECT_ANSWER' && q.payload.stimulus);
    expect(picture.length).toBeGreaterThanOrEqual(10);
    for (const q of extraVietnameseQuestions) {
      if (q.skillId !== 'vi.digraph' || q.type !== 'SELECT_ANSWER') continue;
      const shown = q.payload.options.map((o) => (o.item as { value: string }).value);
      expect(shown.includes('ch') && shown.includes('tr'), q.id).toBe(false);
      expect(new Set(shown).size).toBe(shown.length);
      expect(shown.every((d) => d.length === 2)).toBe(true);
    }
    for (const q of picture) {
      if (q.type !== 'SELECT_ANSWER') continue;
      const digraph = String(q.answer).replace('D:', '');
      const word = /Đây là (\S+)\./.exec(q.voicePrompt)![1];
      expect(word.normalize('NFD').toLowerCase().startsWith(digraph), q.id).toBe(true);
    }
    const covered = new Set(extraVietnameseQuestions.filter((q) => q.skillId === 'vi.digraph').map((q) => String(q.answer)));
    for (const d of ['ch', 'kh', 'th', 'nh', 'tr', 'ng']) expect(covered.has(`D:${d}`), d).toBe(true);
  });

  it('digraph words to build start with their digraph', () => {
    const build = extraVietnameseQuestions.filter((q) => q.skillId === 'vi.digraph.build');
    expect(build.length).toBeGreaterThanOrEqual(9);
    expect(build.some((q) => q.type === 'BUILD_SYLLABLE' && ['ch', 'kh', 'th', 'nh', 'tr'].includes(q.answer.onset))).toBe(true);
  });
});

describe('regional names (north lợn / south heo)', () => {
  const syllables = (region: 'north' | 'south') => questionsForRegion(allQuestions, region).filter((q) => q.type === 'BUILD_SYLLABLE' && q.payload.objectId === 'pig');

  it('the pig is spelt lợn in the north and heo in the south, never both', () => {
    const north = syllables('north');
    const south = syllables('south');
    expect(north).toHaveLength(1);
    expect(south).toHaveLength(1);
    expect(north[0].type === 'BUILD_SYLLABLE' && north[0].payload.target).toBe('lợn');
    expect(south[0].type === 'BUILD_SYLLABLE' && south[0].payload.target).toBe('heo');
    expect(north[0].voicePrompt).toContain('con lợn');
    expect(south[0].voicePrompt).toContain('con heo');
  });

  it('names in the text follow the region, and the answers are untouched', () => {
    const north = questionsForRegion(allQuestions, 'north');
    const south = questionsForRegion(allQuestions, 'south');
    const text = (qs: typeof north) => qs.map((q) => `${q.prompt} ${q.voicePrompt} ${q.hints.join(' ')} ${q.explanation}`).join('\n');
    expect(text(north)).toContain('con lợn');
    expect(text(north)).not.toContain('con heo');
    expect(text(south)).toContain('con heo');
    expect(text(south)).not.toContain('con lợn');
    expect(text(north)).toContain('quả chuối');
    expect(text(south)).not.toContain('quả chuối');
    expect(text(south)).toContain('trái chuối');
    for (const q of south) expect(allQuestions.find((x) => x.id === q.id)!.answer).toEqual(q.answer);
  });

  it('keeps every other question for both regions', () => {
    const untagged = allQuestions.filter((q) => !q.region).length;
    expect(questionsForRegion(allQuestions, 'north')).toHaveLength(untagged + 1);
    expect(questionsForRegion(allQuestions, 'south')).toHaveLength(untagged + 1);
  });

  it('has a south and a north name for the objects that differ', () => {
    expect(objectName('pig', 'north')).toBe('con lợn');
    expect(objectName('pig', 'south')).toBe('con heo');
    expect(objectName('apple', 'north')).toBe('quả táo');
    expect(objectName('apple', 'south')).toBe('trái táo');
    expect(objectName('cat', 'south')).toBe('con mèo');
  });
});

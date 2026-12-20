import { describe, expect, it } from 'vitest';
import { AGE_BANDS, RACE_LENGTH, STARS, fitsRace, pickRaceQuestions, raceReducer, startRace, type AgeId, type RaceAction } from './race';

const run = (s: ReturnType<typeof startRace>, ...actions: RaceAction[]) => actions.reduce(raceReducer, s);
const questions = pickRaceQuestions('5-6', () => 0.3);

describe('pickRaceQuestions', () => {
  it.each(AGE_BANDS.map((a) => a.id))('picks %s: 15 different questions that fit a race, math and letters taking turns', (age: AgeId) => {
    const qs = pickRaceQuestions(age);
    expect(qs).toHaveLength(RACE_LENGTH);
    expect(new Set(qs.map((q) => q.id)).size).toBe(RACE_LENGTH);
    expect(qs.every((q) => fitsRace(q, age))).toBe(true);
    expect(qs.map((q) => q.subject)).toEqual(qs.map((_, i) => (i % 2 === 0 ? 'math' : 'vietnamese')));
  });
  it('keeps the youngest band to the easiest questions, and leaves out tracing, matching and syllables', () => {
    const qs = pickRaceQuestions('3-4');
    expect(qs.every((q) => q.difficulty === 1)).toBe(true);
    for (const age of ['3-4', '4-5', '5-6'] as AgeId[]) {
      expect(pickRaceQuestions(age).some((q) => ['TRACE_LETTER', 'MATCH_PAIRS', 'BUILD_SYLLABLE'].includes(q.type))).toBe(false);
    }
  });
  it('gives 5–6 year olds numerals only (no counting, no pictured sums), the new x sums and letter pairs, and never the easiest questions', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 20; i++) for (const q of pickRaceQuestions('5-6')) { seen.add(q.type); expect(q.difficulty).toBeGreaterThanOrEqual(2); expect(['COUNT_OBJECTS', 'VISUAL_ARITHMETIC']).not.toContain(q.type); }
    expect(seen.has('EQUATION')).toBe(true);
    expect(seen.has('EQUATION_FILL')).toBe(true);
    // most of the maths questions are the new sums (an average over many races, as each race is random)
    const races = Array.from({ length: 50 }, () => pickRaceQuestions('5-6').filter((q) => q.subject === 'math'));
    const share = races.flat().filter((q) => q.type === 'EQUATION' || q.type === 'EQUATION_FILL').length / races.flat().length;
    expect(share).toBeGreaterThan(0.6);
  });
  it('keeps the new x sums out of the younger bands', () => {
    for (const age of ['3-4', '4-5'] as AgeId[]) for (let i = 0; i < 20; i++) expect(pickRaceQuestions(age).some((q) => q.type === 'EQUATION')).toBe(false);
  });
  it('follows the region: lợn or heo in the questions, and never the other', () => {
    const text = (region: 'north' | 'south') => Array.from({ length: 60 }, () => pickRaceQuestions('4-5', Math.random, undefined, 15, region)).flat().map((q) => q.voicePrompt + q.explanation).join(' ');
    expect(text('north')).not.toContain('con heo');
    expect(text('south')).not.toContain('con lợn');
  });
  it('tops up from the other subject when one runs short', () => {
    const onlyMath = pickRaceQuestions('5-6', Math.random, pickRaceQuestions('5-6', Math.random, undefined, 15).filter((q) => q.subject === 'math'), 5);
    expect(onlyMath).toHaveLength(5);
  });
  it('is different from race to race', () => {
    expect(pickRaceQuestions('4-5').map((q) => q.id)).not.toEqual(pickRaceQuestions('4-5').map((q) => q.id));
  });
});

describe('raceReducer', () => {
  it('runs, asks, jumps on a right answer and runs to the next obstacle', () => {
    const s = run(startRace(questions), { type: 'start' }, { type: 'arrive' }, { type: 'answer', correct: true }, { type: 'landed' });
    expect(s).toMatchObject({ phase: 'run', index: 1, mistakes: 0, firstTry: 1 });
  });
  it('trips on a wrong answer, then asks the same question again at once', () => {
    const tripped = run(startRace(questions), { type: 'start' }, { type: 'arrive' }, { type: 'answer', correct: false });
    expect(tripped.phase).toBe('trip');
    expect(raceReducer(tripped, { type: 'tripped' })).toMatchObject({ phase: 'ask', index: 0, mistakes: 1, missed: true });
  });
  it('does not count a question as first-try after a stumble', () => {
    const s = run(startRace(questions), { type: 'start' }, { type: 'arrive' }, { type: 'answer', correct: false }, { type: 'tripped' }, { type: 'answer', correct: true }, { type: 'landed' });
    expect(s).toMatchObject({ phase: 'run', index: 1, mistakes: 1, firstTry: 0, missed: false });
  });
  it('ignores actions that do not fit the phase', () => {
    const s = startRace(questions);
    expect(run(s, { type: 'arrive' }, { type: 'answer', correct: true }, { type: 'landed' })).toBe(s);
  });
  it('reaches the finish line after the last question', () => {
    let s = run(startRace(questions), { type: 'start' });
    for (let i = 0; i < RACE_LENGTH; i++) s = run(s, { type: 'arrive' }, { type: 'answer', correct: true }, { type: 'landed' });
    expect(s.phase).toBe('goal');
    expect(run(s, { type: 'goal' })).toMatchObject({ phase: 'done', firstTry: RACE_LENGTH, mistakes: 0 });
  });
});

it('always gives three stars', () => {
  expect(STARS).toBe(3);
});

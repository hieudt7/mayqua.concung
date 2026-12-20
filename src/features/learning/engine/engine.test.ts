import { allQuestions, mathQuestions } from '../questionBank';
import { validateAnswer } from './AnswerValidator';
import { computeQuestionReward, computeSessionBonus, DAILY_CAP, REPEAT_COOLDOWN_MS } from './rewardRules';
import { planSession } from './sessionPlanner';
import { completedAll, currentQuestion, MAX_ATTEMPTS, next, retry, startSession, submit } from './SessionController';
import { applyOutcome, emptyLearning } from './progress';
import type { Response } from './AnswerValidator';
import type { Question } from '../types';

/** Builds the response that a perfect child would give, from the stored answer. */
const correctResponse = (q: Question): Response => ({ type: q.type, value: q.type === 'TRACE_LETTER' ? { coverage: 0.9 } : (q.answer as never) }) as Response;
const wrongResponse = (q: Question): Response => {
  switch (q.type) {
    case 'COUNT_OBJECTS': case 'VISUAL_ARITHMETIC': case 'EQUATION': return { type: q.type, value: (q.answer as number) + 1 };
    case 'SELECT_ANSWER': return { type: q.type, value: 'nope' };
    case 'MATCH_PAIRS': return { type: q.type, value: { x: 'y' } };
    case 'COMPARE_GROUPS': return { type: q.type, value: q.answer === 'left' ? 'right' : 'left' };
    case 'SEQUENCE': return { type: q.type, value: Array.isArray(q.answer) ? [...q.answer].reverse() : (q.answer as number) + 100 };
    case 'FIND_DIFFERENT': return { type: q.type, value: (q.answer as number) + 1 };
    case 'TRACE_LETTER': return { type: q.type, value: { coverage: 0.1 } };
    case 'BUILD_SYLLABLE': return { type: q.type, value: { onset: 'zz', rhyme: 'zz' } };
    case 'MISSING_LETTER': return { type: q.type, value: '?' };
    case 'EQUATION_FILL': return { type: q.type, value: { x: 1000, y: 0 } };
  }
};

describe('AnswerValidator', () => {
  it('accepts the stored answer and rejects a wrong one for every question in the bank', () => {
    for (const q of allQuestions) {
      expect(validateAnswer(q, correctResponse(q)), `${q.id} correct`).toBe(true);
      expect(validateAnswer(q, wrongResponse(q)), `${q.id} wrong`).toBe(false);
    }
  });
  it('rejects a response of the wrong game type', () => {
    expect(validateAnswer(mathQuestions[0], { type: 'SELECT_ANSWER', value: 'x' })).toBe(false);
  });
});

describe('rewardRules', () => {
  const now = new Date('2026-10-21T10:00:00Z');
  it('pays completion + first-try bonus the first time', () => {
    expect(computeQuestionReward({ baseCoins: 5, firstTry: true, now, dailyEarned: 0 })).toMatchObject({ coins: 7, reason: 'full' });
    expect(computeQuestionReward({ baseCoins: 5, firstTry: false, now, dailyEarned: 0 })).toMatchObject({ coins: 5 });
  });
  it('pays nothing on repeats inside 24h and half after', () => {
    const recent = new Date(now.getTime() - 1000).toISOString();
    expect(computeQuestionReward({ baseCoins: 5, firstTry: true, lastRewardedAt: recent, now, dailyEarned: 0 }).coins).toBe(0);
    const old = new Date(now.getTime() - REPEAT_COOLDOWN_MS - 1).toISOString();
    expect(computeQuestionReward({ baseCoins: 5, firstTry: true, lastRewardedAt: old, now, dailyEarned: 0 })).toMatchObject({ coins: 2, reason: 'repeat-reduced' });
  });
  it('enforces the daily cap and never goes negative', () => {
    expect(computeQuestionReward({ baseCoins: 5, firstTry: true, now, dailyEarned: DAILY_CAP - 3 })).toMatchObject({ coins: 3, reason: 'daily-cap' });
    expect(computeQuestionReward({ baseCoins: 5, firstTry: true, now, dailyEarned: DAILY_CAP }).coins).toBe(0);
  });
  it('limits session bonuses', () => {
    expect(computeSessionBonus({ completedAll: true, sessionBonusesToday: 0, dailyEarned: 0 })).toBe(5);
    expect(computeSessionBonus({ completedAll: true, sessionBonusesToday: 3, dailyEarned: 0 })).toBe(0);
    expect(computeSessionBonus({ completedAll: false, sessionBonusesToday: 0, dailyEarned: 0 })).toBe(0);
    expect(computeSessionBonus({ completedAll: true, sessionBonusesToday: 0, dailyEarned: 98 })).toBe(2);
  });
});

describe('SessionController', () => {
  const qs = mathQuestions.slice(0, 2);
  it('first-try correct → right → next → done', () => {
    let s = startSession('s1', qs);
    s = submit(s, correctResponse(qs[0]));
    expect(s.phase).toBe('right');
    expect(s.results[0].outcome).toBe('first-try');
    s = next(s);
    expect(currentQuestion(s)?.id).toBe(qs[1].id);
    s = next(submit(s, correctResponse(qs[1])));
    expect(s.phase).toBe('done');
    expect(completedAll(s)).toBe(true);
  });
  it('wrong answers give a hint and allow retry; correct after help is with-help', () => {
    let s = startSession('s1', qs);
    s = submit(s, wrongResponse(qs[0]));
    expect(s.phase).toBe('wrong');
    expect(s.hintLevel).toBe(1);
    s = retry(s);
    expect(s.phase).toBe('answering');
    s = submit(s, correctResponse(qs[0]));
    expect(s.results[0]).toMatchObject({ outcome: 'with-help', attempts: 2 });
  });
  it(`reveals the explanation after ${MAX_ATTEMPTS} wrong attempts`, () => {
    let s = startSession('s1', qs);
    for (let i = 0; i < MAX_ATTEMPTS; i++) s = retry(submit(s, wrongResponse(qs[0])));
    expect(s.phase).toBe('revealed');
    expect(s.results[0].outcome).toBe('skipped');
  });
  it('ignores submissions when not answering', () => {
    let s = startSession('s1', qs);
    s = submit(s, correctResponse(qs[0]));
    expect(submit(s, correctResponse(qs[0]))).toBe(s);
  });
});

describe('planSession', () => {
  const rand = () => 0.5;
  it('returns 5 distinct questions of the requested subject', () => {
    const plan = planSession({ questions: allQuestions, subject: 'math', learning: emptyLearning('d'), rand });
    expect(plan).toHaveLength(5);
    expect(new Set(plan.map((q) => q.id)).size).toBe(5);
    expect(plan.every((q) => q.subject === 'math')).toBe(true);
  });
  it('can be narrowed to one skill', () => {
    const plan = planSession({ questions: allQuestions, subject: 'vietnamese', skillId: 'vi.trace', learning: emptyLearning('d'), rand });
    expect(plan).toHaveLength(5);
    expect(plan.every((q) => q.skillId === 'vi.trace')).toBe(true);
  });
  it('reviews missed questions and still returns 5 when the skill has only 5 questions', () => {
    let l = emptyLearning('d');
    const order = mathQuestions.filter((q) => q.skillId === 'math.order');
    l = applyOutcome(l, { skillId: 'math.order', questionId: order[0].id, outcome: 'skipped', at: '2026-10-20T00:00:00Z', rewarded: false });
    const plan = planSession({ questions: allQuestions, subject: 'math', skillId: 'math.order', learning: l, rand });
    expect(plan).toHaveLength(5);
    expect(plan.map((q) => q.id)).toContain(order[0].id);
  });
  it('prefers weak skills for practice', () => {
    let l = emptyLearning('d');
    l = applyOutcome(l, { skillId: 'math.count', questionId: 'x', outcome: 'first-try', at: 'a', rewarded: true });
    const plan = planSession({ questions: allQuestions, subject: 'math', learning: l, rand });
    expect(plan.filter((q) => q.skillId === 'math.count').length).toBeLessThan(5);
  });
});

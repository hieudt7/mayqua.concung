import { useEconomyStore } from '@/features/economy/economyStore';
import { useLearningStore } from './learningStore';
import { recordMiniGameRound, recordQuestionResult, recordSessionComplete } from './learningService';
import { mathQuestions } from '../questionBank';
import { DAILY_CAP } from '../engine/rewardRules';

const child = 'child-a';
const now = new Date('2026-10-21T09:00:00');
const q = mathQuestions[0];
const res = (outcome: 'first-try' | 'with-help' | 'skipped', id = q.id) => ({ questionId: id, skillId: q.skillId, attempts: 1, outcome });
const balance = () => useEconomyStore.getState().balances[child] ?? 0;

beforeEach(() => {
  useEconomyStore.setState({ balances: {}, ledger: [], inventory: {} });
  useLearningStore.setState({ byChild: {} });
});

describe('learningService (server-rule contract, local implementation)', () => {
  it('pays completion + first-try bonus from the question bank, not from the caller', () => {
    const r = recordQuestionResult({ childId: child, sessionId: 's1', result: res('first-try'), now });
    expect(r.coins).toBe(q.rewardCoins + 2);
    expect(balance()).toBe(q.rewardCoins + 2);
  });
  it('pays less when the child needed help and nothing when the answer was revealed', () => {
    expect(recordQuestionResult({ childId: child, sessionId: 's1', result: res('with-help', mathQuestions[1].id), now }).coins).toBe(mathQuestions[1].rewardCoins);
    expect(recordQuestionResult({ childId: child, sessionId: 's1', result: res('skipped', mathQuestions[2].id), now }).coins).toBe(0);
  });
  it('is idempotent: replaying the same (session, question) does not pay twice', () => {
    recordQuestionResult({ childId: child, sessionId: 's1', result: res('first-try'), now });
    const again = recordQuestionResult({ childId: child, sessionId: 's1', result: res('first-try'), now });
    expect(again).toMatchObject({ coins: 0, duplicate: true });
    expect(balance()).toBe(q.rewardCoins + 2);
  });
  it('blocks farming the same question in a new session within 24h', () => {
    recordQuestionResult({ childId: child, sessionId: 's1', result: res('first-try'), now });
    const before = balance();
    const farm = recordQuestionResult({ childId: child, sessionId: 's2', result: res('first-try'), now: new Date(now.getTime() + 3600_000) });
    expect(farm.coins).toBe(0);
    expect(balance()).toBe(before);
  });
  it('never charges for wrong answers: a skipped question leaves the balance untouched', () => {
    recordQuestionResult({ childId: child, sessionId: 's1', result: res('first-try'), now });
    const before = balance();
    recordQuestionResult({ childId: child, sessionId: 's1', result: res('skipped', mathQuestions[5].id), now });
    expect(balance()).toBe(before);
  });
  it('stops paying at the daily cap', () => {
    let total = 0;
    for (let i = 0; i < mathQuestions.length; i++) {
      total += recordQuestionResult({ childId: child, sessionId: `s${i}`, result: res('first-try', mathQuestions[i].id), now }).coins;
    }
    expect(total).toBe(DAILY_CAP);
    expect(balance()).toBe(DAILY_CAP);
  });
  it('resets the daily cap the next day', () => {
    for (let i = 0; i < 20; i++) recordQuestionResult({ childId: child, sessionId: `s${i}`, result: res('first-try', mathQuestions[i].id), now });
    const next = new Date('2026-10-22T09:00:00');
    const r = recordQuestionResult({ childId: child, sessionId: 'x', result: res('first-try', mathQuestions[50].id), now: next });
    expect(r.coins).toBeGreaterThan(0);
  });
  it('updates skill mastery and question stats', () => {
    recordQuestionResult({ childId: child, sessionId: 's1', result: res('first-try'), now });
    const p = useLearningStore.getState().byChild[child];
    expect(p.skills[q.skillId]).toMatchObject({ attempts: 1, firstTryCorrect: 1, mastery: 1 });
    expect(p.questions[q.id].seen).toBe(1);
  });
  it('ignores unknown question ids', () => {
    expect(recordQuestionResult({ childId: child, sessionId: 's1', result: res('first-try', 'nope'), now })).toMatchObject({ coins: 0, reason: 'unknown-question' });
  });
  it('pays the session bonus once, only when all questions were completed, max 3 a day', () => {
    expect(recordSessionComplete({ childId: child, sessionId: 'a', completedAll: false, now }).coins).toBe(0);
    const paid = [1, 2, 3, 4].map((i) => recordSessionComplete({ childId: child, sessionId: `ses${i}`, completedAll: true, now }).coins);
    expect(paid).toEqual([5, 5, 5, 0]);
    expect(recordSessionComplete({ childId: child, sessionId: 'ses1', completedAll: true, now })).toMatchObject({ coins: 0, duplicate: true });
  });

  it('mini games: 3 coins flawless, 2 with mistakes, idempotent per round', () => {
    expect(recordMiniGameRound({ childId: child, gameId: 'memory', roundId: 'r1', mistakes: 0, now }).coins).toBe(3);
    expect(recordMiniGameRound({ childId: child, gameId: 'memory', roundId: 'r2', mistakes: 4, now }).coins).toBe(2);
    expect(recordMiniGameRound({ childId: child, gameId: 'memory', roundId: 'r1', mistakes: 0, now })).toMatchObject({ coins: 0, duplicate: true });
    expect(balance()).toBe(5);
  });
  it('mini games stop paying at their own daily cap, and the cap resets the next day', () => {
    let total = 0;
    for (let i = 0; i < 30; i++) total += recordMiniGameRound({ childId: child, gameId: 'count', roundId: `r${i}`, mistakes: 0, now }).coins;
    expect(total).toBe(20);
    expect(recordMiniGameRound({ childId: child, gameId: 'count', roundId: 'late', mistakes: 0, now })).toMatchObject({ coins: 0, reason: 'mini-cap' });
    expect(recordMiniGameRound({ childId: child, gameId: 'count', roundId: 'tomorrow', mistakes: 0, now: new Date('2026-10-22T09:00:00') }).coins).toBe(3);
  });
  it('mini-game coins count toward the shared daily cap', () => {
    for (let i = 0; i < 14; i++) recordQuestionResult({ childId: child, sessionId: `s${i}`, result: res('first-try', mathQuestions[i].id), now }); // 98 coins
    const r = recordMiniGameRound({ childId: child, gameId: 'count', roundId: 'x', mistakes: 0, now });
    expect(r.coins).toBe(2);
    expect(balance()).toBe(100);
  });
});

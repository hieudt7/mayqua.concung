import { questionById } from '../questionBank';
import { applyOutcome } from '../engine/progress';
import { computeMiniReward, computeQuestionReward, computeSessionBonus } from '../engine/rewardRules';
import type { QuestionResult } from '../engine/SessionController';
import { getLearning, useLearningStore } from './learningStore';
import { useEconomyStore } from '@/features/economy/economyStore';

export interface RewardSummary {
  coins: number;
  duplicate: boolean;
  reason: string;
}

/**
 * Local implementation of the "learning-submit" contract. The caller passes only the question id and outcome —
 * never an amount. Swap this module for an Edge Function client without touching the UI.
 * Idempotent per (child, session, question): replays do not pay twice.
 */
export function recordQuestionResult(input: { childId: string; sessionId: string; result: QuestionResult; now?: Date }): RewardSummary {
  const { childId, sessionId, result } = input;
  const now = input.now ?? new Date();
  const q = questionById(result.questionId);
  if (!q) return { coins: 0, duplicate: false, reason: 'unknown-question' };

  const idemKey = `learn:${childId}:${sessionId}:${q.id}`;
  const economy = useEconomyStore.getState();
  if (economy.ledger.some((t) => t.idempotencyKey === idemKey)) return { coins: 0, duplicate: true, reason: 'duplicate' };

  const learning = getLearning(childId, now);
  const earnedOutcome = result.outcome !== 'skipped';
  const reward = earnedOutcome
    ? computeQuestionReward({ baseCoins: q.rewardCoins, firstTry: result.outcome === 'first-try', lastRewardedAt: learning.questions[q.id]?.rewardedAt, now, dailyEarned: learning.daily.earned })
    : { coins: 0, reason: 'skipped' as const };

  let paid = 0;
  if (reward.coins > 0) {
    const r = economy.earn({ childId, amount: reward.coins, reason: 'learning_reward', refId: q.id, idempotencyKey: idemKey });
    paid = r.ok && !('duplicate' in r && r.duplicate) ? reward.coins : 0;
  }
  const next = applyOutcome(learning, { skillId: q.skillId, questionId: q.id, outcome: result.outcome, at: now.toISOString(), rewarded: paid > 0 });
  useLearningStore.getState().set(childId, { ...next, daily: { ...next.daily, earned: next.daily.earned + paid } });
  return { coins: paid, duplicate: false, reason: reward.reason };
}

/**
 * Mini-game round finished. Idempotent per round id, small fixed amounts, separate daily cap — the caller sends only
 * the game id, round id and mistake count, never an amount.
 */
export function recordMiniGameRound(input: { childId: string; gameId: string; roundId: string; mistakes: number; now?: Date }): RewardSummary {
  const { childId, gameId, roundId } = input;
  const now = input.now ?? new Date();
  const idemKey = `mini:${childId}:${gameId}:${roundId}`;
  const economy = useEconomyStore.getState();
  if (economy.ledger.some((t) => t.idempotencyKey === idemKey)) return { coins: 0, duplicate: true, reason: 'duplicate' };
  const learning = getLearning(childId, now);
  const coins = computeMiniReward({ mistakes: Math.max(0, Math.floor(input.mistakes)), miniEarned: learning.daily.miniEarned ?? 0, dailyEarned: learning.daily.earned });
  if (coins > 0) economy.earn({ childId, amount: coins, reason: 'learning_reward', refId: `mini:${gameId}`, idempotencyKey: idemKey });
  useLearningStore.getState().set(childId, { ...learning, daily: { ...learning.daily, earned: learning.daily.earned + coins, miniEarned: (learning.daily.miniEarned ?? 0) + coins } });
  return { coins, duplicate: false, reason: coins > 0 ? (input.mistakes === 0 ? 'mini-flawless' : 'mini') : 'mini-cap' };
}

export function recordSessionComplete(input: { childId: string; sessionId: string; completedAll: boolean; now?: Date }): RewardSummary {
  const { childId, sessionId } = input;
  const now = input.now ?? new Date();
  const idemKey = `session:${childId}:${sessionId}`;
  const economy = useEconomyStore.getState();
  if (economy.ledger.some((t) => t.idempotencyKey === idemKey)) return { coins: 0, duplicate: true, reason: 'duplicate' };
  const learning = getLearning(childId, now);
  const bonus = computeSessionBonus({ completedAll: input.completedAll, sessionBonusesToday: learning.daily.sessionBonuses, dailyEarned: learning.daily.earned });
  if (bonus > 0) economy.earn({ childId, amount: bonus, reason: 'learning_reward', refId: `session:${sessionId}`, idempotencyKey: idemKey });
  useLearningStore.getState().set(childId, {
    ...learning,
    completedSessions: learning.completedSessions + (input.completedAll ? 1 : 0),
    daily: { ...learning.daily, earned: learning.daily.earned + bonus, sessionBonuses: learning.daily.sessionBonuses + (bonus > 0 ? 1 : 0) },
  });
  return { coins: bonus, duplicate: false, reason: bonus > 0 ? 'session-bonus' : 'none' };
}

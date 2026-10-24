// Pure reward rules, shared by the local learning service and (later) the `learning-submit` Edge Function.
// Clients never send coin amounts: the amount is derived from the question bank and these rules.
export const FIRST_TRY_BONUS = 2;
export const SESSION_BONUS = 5;
export const SESSION_LENGTH = 5;
export const DAILY_CAP = 100;
export const MAX_SESSION_BONUSES_PER_DAY = 3;
// Mini games: small, capped rewards (the shared DAILY_CAP still applies on top).
export const MINI_REWARD_FLAWLESS = 3;
export const MINI_REWARD = 2;
export const MINI_DAILY_CAP = 20;

/** Coins for one finished mini-game round: more for a round without mistakes, nothing past the daily mini cap. */
export function computeMiniReward(input: { mistakes: number; miniEarned: number; dailyEarned: number }): number {
  const base = input.mistakes === 0 ? MINI_REWARD_FLAWLESS : MINI_REWARD;
  return Math.max(0, Math.min(base, MINI_DAILY_CAP - input.miniEarned, DAILY_CAP - input.dailyEarned));
}

export const REPEAT_COOLDOWN_MS = 24 * 60 * 60 * 1000;

export type RewardReason = 'full' | 'repeat-reduced' | 'repeat-cooldown' | 'daily-cap';
export interface QuestionReward {
  coins: number;
  completion: number;
  firstTryBonus: number;
  reason: RewardReason;
}

export function computeQuestionReward(input: { baseCoins: number; firstTry: boolean; lastRewardedAt?: string; now: Date; dailyEarned: number }): QuestionReward {
  const { baseCoins, firstTry, lastRewardedAt, now, dailyEarned } = input;
  let completion = baseCoins;
  let firstTryBonus = firstTry ? FIRST_TRY_BONUS : 0;
  let reason: RewardReason = 'full';
  if (lastRewardedAt) {
    const age = now.getTime() - new Date(lastRewardedAt).getTime();
    if (age < REPEAT_COOLDOWN_MS) {
      return { coins: 0, completion: 0, firstTryBonus: 0, reason: 'repeat-cooldown' };
    }
    completion = Math.floor(baseCoins / 2);
    firstTryBonus = 0;
    reason = 'repeat-reduced';
  }
  const remaining = Math.max(0, DAILY_CAP - dailyEarned);
  const raw = completion + firstTryBonus;
  if (remaining < raw) {
    const coins = remaining;
    return { coins, completion: Math.min(completion, coins), firstTryBonus: Math.max(0, coins - completion), reason: 'daily-cap' };
  }
  return { coins: raw, completion, firstTryBonus, reason };
}

export function computeSessionBonus(input: { completedAll: boolean; sessionBonusesToday: number; dailyEarned: number }): number {
  if (!input.completedAll || input.sessionBonusesToday >= MAX_SESSION_BONUSES_PER_DAY) return 0;
  return Math.min(SESSION_BONUS, Math.max(0, DAILY_CAP - input.dailyEarned));
}

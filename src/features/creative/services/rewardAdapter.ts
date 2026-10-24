import { useEconomyStore } from '@/features/economy/economyStore';

/** Coins for finishing a creation for the first time. Replays and re-saves pay nothing (idempotent key per child + picture). */
export const CREATIVE_REWARD = 2;

export function claimCreativeReward(childId: string, key: string): number {
  const idem = `creative:${childId}:${key}`;
  const economy = useEconomyStore.getState();
  if (economy.ledger.some((t) => t.idempotencyKey === idem)) return 0;
  const r = economy.earn({ childId, amount: CREATIVE_REWARD, reason: 'learning_reward', refId: `creative:${key}`, idempotencyKey: idem });
  return r.ok && !('duplicate' in r && r.duplicate) ? CREATIVE_REWARD : 0;
}

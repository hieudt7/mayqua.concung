import { findItem } from '@/features/shop/catalog';

export type TxReason = 'learning_reward' | 'purchase';
export interface WalletTx {
  id: string;
  childId: string;
  /** Positive = earn, negative = spend. */
  amount: number;
  reason: TxReason;
  refId: string;
  idempotencyKey: string;
  at: string;
}

export interface EconomyData {
  balances: Record<string, number>;
  ledger: WalletTx[];
  /** Ownership by child: catalog item ids (furniture + mascots). */
  inventory: Record<string, string[]>;
}

export const emptyEconomy = (): EconomyData => ({ balances: {}, ledger: [], inventory: {} });

export type EconomyResult<T = object> = ({ ok: true; data: EconomyData; duplicate?: boolean } & T) | { ok: false; error: 'unknown_item' | 'already_owned' | 'insufficient_funds' | 'invalid_amount' };

const txId = (key: string) => `tx:${key}`;

/** Idempotent: replaying the same key is a no-op that reports duplicate. */
export function earn(data: EconomyData, input: { childId: string; amount: number; reason: TxReason; refId: string; idempotencyKey: string; at?: string }): EconomyResult {
  if (!Number.isInteger(input.amount) || input.amount <= 0) return { ok: false, error: 'invalid_amount' };
  if (data.ledger.some((t) => t.idempotencyKey === input.idempotencyKey)) return { ok: true, data, duplicate: true };
  const tx: WalletTx = { id: txId(input.idempotencyKey), childId: input.childId, amount: input.amount, reason: input.reason, refId: input.refId, idempotencyKey: input.idempotencyKey, at: input.at ?? new Date().toISOString() };
  return { ok: true, data: { ...data, balances: { ...data.balances, [input.childId]: (data.balances[input.childId] ?? 0) + input.amount }, ledger: [...data.ledger, tx] } };
}

/**
 * Atomic purchase (pure): checks item, ownership and balance, then debits, grants and logs together or not at all.
 * Furniture is owned once and can then be placed multiple times (MVP rule).
 */
export function purchase(data: EconomyData, input: { childId: string; itemId: string; idempotencyKey: string; at?: string }): EconomyResult {
  const item = findItem(input.itemId);
  if (!item) return { ok: false, error: 'unknown_item' };
  if (data.ledger.some((t) => t.idempotencyKey === input.idempotencyKey)) return { ok: true, data, duplicate: true };
  const owned = data.inventory[input.childId] ?? [];
  if (owned.includes(item.id)) return { ok: false, error: 'already_owned' };
  const balance = data.balances[input.childId] ?? 0;
  if (balance < item.price) return { ok: false, error: 'insufficient_funds' };
  const tx: WalletTx = { id: txId(input.idempotencyKey), childId: input.childId, amount: -item.price, reason: 'purchase', refId: item.id, idempotencyKey: input.idempotencyKey, at: input.at ?? new Date().toISOString() };
  return {
    ok: true,
    data: {
      balances: { ...data.balances, [input.childId]: balance - item.price },
      ledger: item.price > 0 ? [...data.ledger, tx] : [...data.ledger, { ...tx, amount: 0 }],
      inventory: { ...data.inventory, [input.childId]: [...owned, item.id] },
    },
  };
}

/** Free starter items every child owns from the start. */
export const STARTER_ITEMS = ['bed', 'desk', 'chair', 'rug-flower', 'plant', 'teddy'];
export function ensureStarter(data: EconomyData, childId: string, extra: string[] = []): EconomyData {
  const owned = data.inventory[childId] ?? [];
  const next = [...new Set([...owned, ...STARTER_ITEMS, ...extra])];
  if (next.length === owned.length) return data;
  return { ...data, inventory: { ...data.inventory, [childId]: next } };
}

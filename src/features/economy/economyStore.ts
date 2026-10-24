import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { earn, emptyEconomy, ensureStarter, purchase, type EconomyData, type EconomyResult, type TxReason } from './ledger';

interface EconomyState extends EconomyData {
  /** Store is the only writer of balances; UI never edits them directly. */
  earn: (input: { childId: string; amount: number; reason: TxReason; refId: string; idempotencyKey: string }) => EconomyResult;
  buy: (input: { childId: string; itemId: string; idempotencyKey: string }) => EconomyResult;
  initChild: (childId: string, ownedMascots: string[]) => void;
}

const snapshot = (s: EconomyState): EconomyData => ({ balances: s.balances, ledger: s.ledger, inventory: s.inventory });

export const useEconomyStore = create<EconomyState>()(
  persist(
    (set, get) => ({
      ...emptyEconomy(),
      earn: (input) => {
        const r = earn(snapshot(get()), input);
        if (r.ok && !r.duplicate) set(r.data);
        return r;
      },
      buy: (input) => {
        const r = purchase(snapshot(get()), input);
        if (r.ok && !r.duplicate) set(r.data);
        return r;
      },
      initChild: (childId, ownedMascots) => set((s) => ensureStarter(snapshot(s), childId, ownedMascots)),
    }),
    { name: 'kd.economy.v1', version: 1 },
  ),
);

export const useBalance = (childId: string | null) => useEconomyStore((s) => (childId ? (s.balances[childId] ?? 0) : 0));

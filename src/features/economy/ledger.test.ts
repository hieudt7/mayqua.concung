import { earn, emptyEconomy, ensureStarter, purchase, STARTER_ITEMS, type EconomyData } from './ledger';

const withCoins = (n: number): EconomyData => {
  const r = earn(emptyEconomy(), { childId: 'c', amount: n, reason: 'learning_reward', refId: 'q', idempotencyKey: 'seed' });
  if (!r.ok) throw new Error('seed failed');
  return r.data;
};

describe('earn', () => {
  it('credits and records a ledger row', () => {
    const r = earn(emptyEconomy(), { childId: 'c', amount: 7, reason: 'learning_reward', refId: 'q1', idempotencyKey: 'k1' });
    expect(r.ok && r.data.balances.c).toBe(7);
    expect(r.ok && r.data.ledger).toHaveLength(1);
  });
  it('is idempotent on the key', () => {
    const a = earn(emptyEconomy(), { childId: 'c', amount: 5, reason: 'learning_reward', refId: 'q1', idempotencyKey: 'k1' });
    if (!a.ok) throw new Error();
    const b = earn(a.data, { childId: 'c', amount: 5, reason: 'learning_reward', refId: 'q1', idempotencyKey: 'k1' });
    expect(b.ok && b.duplicate).toBe(true);
    expect(b.ok && b.data.balances.c).toBe(5);
  });
  it('rejects zero, negative and fractional amounts', () => {
    for (const amount of [0, -3, 1.5, NaN]) expect(earn(emptyEconomy(), { childId: 'c', amount, reason: 'learning_reward', refId: 'q', idempotencyKey: `k${amount}` })).toEqual({ ok: false, error: 'invalid_amount' });
  });
  it('keeps wallets separate per child', () => {
    const a = earn(emptyEconomy(), { childId: 'a', amount: 5, reason: 'learning_reward', refId: 'q', idempotencyKey: 'ka' });
    if (!a.ok) throw new Error();
    expect(a.data.balances.b).toBeUndefined();
  });
});

describe('purchase', () => {
  it('debits, grants ownership and logs atomically', () => {
    const r = purchase(withCoins(20), { childId: 'c', itemId: 'wardrobe', idempotencyKey: 'p1' });
    expect(r.ok).toBe(true);
    if (!r.ok) return;
    expect(r.data.balances.c).toBe(5); // wardrobe costs 15
    expect(r.data.inventory.c).toContain('wardrobe');
    expect(r.data.ledger.at(-1)).toMatchObject({ amount: -15, reason: 'purchase', refId: 'wardrobe' });
  });
  it('refuses when funds are short, changing nothing', () => {
    const data = withCoins(5);
    expect(purchase(data, { childId: 'c', itemId: 'wardrobe', idempotencyKey: 'p1' })).toEqual({ ok: false, error: 'insufficient_funds' });
  });
  it('spends exactly the whole balance when it equals the price', () => {
    const r = purchase(withCoins(15), { childId: 'c', itemId: 'wardrobe', idempotencyKey: 'p1' });
    expect(r.ok && r.data.balances.c).toBe(0);
  });
  it('refuses a second purchase of the same item and unknown items', () => {
    const first = purchase(withCoins(100), { childId: 'c', itemId: 'lamp', idempotencyKey: 'p1' });
    if (!first.ok) throw new Error();
    expect(purchase(first.data, { childId: 'c', itemId: 'lamp', idempotencyKey: 'p2' })).toEqual({ ok: false, error: 'already_owned' });
    expect(purchase(first.data, { childId: 'c', itemId: 'nope', idempotencyKey: 'p3' })).toEqual({ ok: false, error: 'unknown_item' });
  });
  it('a replayed idempotency key never double-charges', () => {
    const first = purchase(withCoins(100), { childId: 'c', itemId: 'wardrobe', idempotencyKey: 'p1' });
    if (!first.ok) throw new Error();
    const replay = purchase(first.data, { childId: 'c', itemId: 'wardrobe', idempotencyKey: 'p1' });
    expect(replay.ok && replay.duplicate).toBe(true);
    expect(replay.ok && replay.data.balances.c).toBe(85);
  });
  it('mascots are bought once and stay owned', () => {
    const r = purchase(withCoins(60), { childId: 'c', itemId: 'cat', idempotencyKey: 'p1' });
    expect(r.ok && r.data.inventory.c).toContain('cat');
    expect(r.ok && r.data.balances.c).toBe(10);
  });
  it('one child buying does not give another child the item', () => {
    const r = purchase(withCoins(60), { childId: 'c', itemId: 'cat', idempotencyKey: 'p1' });
    expect(r.ok && r.data.inventory.other).toBeUndefined();
  });
});

describe('ensureStarter', () => {
  it('grants the free starter set (+ chosen mascot) once', () => {
    const a = ensureStarter(emptyEconomy(), 'c', ['bunny']);
    expect(a.inventory.c).toEqual(expect.arrayContaining([...STARTER_ITEMS, 'bunny']));
    expect(ensureStarter(a, 'c', ['bunny'])).toBe(a);
  });
});

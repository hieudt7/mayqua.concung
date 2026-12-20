import { describe, expect, it } from 'vitest';
import { GAME_COACH, QUESTION_HOW, encouragement } from './coach';
import { MINI_GAMES } from '../minigames/registry';

describe('coach', () => {
  it('has how-to and tips for every mini game', () => {
    for (const g of MINI_GAMES) {
      expect(GAME_COACH[g.id]?.how.length).toBeGreaterThan(10);
      expect(GAME_COACH[g.id].tips.length).toBeGreaterThan(0);
    }
  });
  it('has a how-to for every question type', () => {
    expect(Object.keys(QUESTION_HOW)).toHaveLength(12);
  });
  it('fills in the name', () => {
    expect(encouragement('Mai', () => 0)).toContain('Mai');
  });
});

describe('cheers', () => {
  it('has at least 20 distinct phrases of each kind', async () => {
    const c = await import('./cheers');
    for (const list of [c.KHICH_LE, c.DONG_VIEN, c.CHUC_MUNG, c.AN_UI, c.TREU_BE]) {
      expect(list.length).toBeGreaterThanOrEqual(20);
      expect(new Set(list).size).toBe(list.length);
    }
  });
});

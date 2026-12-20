import { existsSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { GAMES } from './GamesHub';

describe('GAMES', () => {
  it('gives every card a picture that ships with the app', () => {
    for (const g of GAMES) {
      expect(g.img, g.id).toBe(`/assets/games/${g.id}.webp`);
      expect(existsSync(`public${g.img}`), `${g.id}: public${g.img}`).toBe(true);
    }
  });

  it('has unique ids and routes', () => {
    expect(new Set(GAMES.map((g) => g.id)).size).toBe(GAMES.length);
    expect(new Set(GAMES.map((g) => g.route)).size).toBe(GAMES.length);
  });
});

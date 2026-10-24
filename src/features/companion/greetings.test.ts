import { describe, expect, it } from 'vitest';
import { ALL_GREETINGS, BY_DAYPART, BY_SKY, GENERIC, daypartOf, greetingFor, pickGreeting, skyOf } from './greetings';

describe('greetings', () => {
  it('has 74 distinct greetings (52 without weather), each addressing the child', () => {
    expect(ALL_GREETINGS).toHaveLength(74);
    expect(new Set(ALL_GREETINGS).size).toBe(74);
    expect(ALL_GREETINGS.length - Object.values(BY_SKY).flat().length).toBe(52);
    for (const g of ALL_GREETINGS) expect(g).toContain('{name}');
  });
  it('maps hours to dayparts', () => {
    expect([5, 10, 11, 13, 14, 17, 18, 20, 21, 23, 0, 4].map(daypartOf)).toEqual(['morning', 'morning', 'noon', 'noon', 'afternoon', 'afternoon', 'evening', 'evening', 'night', 'night', 'night', 'night']);
  });
  it('maps weather codes to a sky', () => {
    expect(skyOf(0, 28)).toBe('sunny');
    expect(skyOf(3, 28)).toBe('cloudy');
    expect(skyOf(61, 28)).toBe('rain');
    expect(skyOf(95, 26)).toBe('storm');
    expect(skyOf(0, 12)).toBe('cold');
    expect(skyOf(0, 36)).toBe('hot');
  });
  const at = (h: number, d = 3) => new Date(2026, 9, 21 + (d - 3), h, 0); // 21 Oct 2026 is a Wednesday
  it('follows the time of day when there is no weather', () => {
    const g = greetingFor({ now: at(8), name: 'Mai', pick: () => 0 });
    expect(g).toBe(BY_DAYPART.morning[0].replace('{name}', 'Mai'));
    const gen = pickGreeting({ now: at(8), pick: (n) => n - 1 });
    expect(GENERIC).toContain(gen); // the pool also holds the generic "I missed you" lines
  });
  it('uses a weather line when the sky is known (and the roll says so)', () => {
    const g = greetingFor({ now: at(15), sky: 'rain', name: 'Mai', pick: () => 0 });
    expect(BY_SKY.rain.map((x) => x.replace('{name}', 'Mai'))).toContain(g);
  });
  it('never talks about sunshine in the evening or at night', () => {
    for (const h of [19, 22, 2]) {
      const g = greetingFor({ now: at(h), sky: 'sunny', name: 'Mai', pick: () => 0 });
      expect(BY_SKY.sunny.map((x) => x.replace('{name}', 'Mai'))).not.toContain(g);
    }
  });
  it('fills in the name', () => {
    expect(greetingFor({ now: at(9), name: 'Bin' })).toContain('Bin');
  });
  it('does not repeat a recent greeting for many sessions', () => {
    const recent: string[] = [];
    for (let i = 0; i < 20; i++) {
      const g = pickGreeting({ now: at(9), recent });
      expect(recent).not.toContain(g);
      recent.push(g);
      if (recent.length > 20) recent.shift();
    }
    expect(new Set(recent).size).toBe(20);
  });
});

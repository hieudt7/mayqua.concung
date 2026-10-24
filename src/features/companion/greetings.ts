/**
 * Expressive greetings for the home screen, chosen by time of day, weekend and (optionally) weather.
 * Read aloud, so: short, no emoji, "mình" (mascot) / "bé" (child). {name} = the child's name.
 * Needs native-speaker review before release.
 */
export type Daypart = 'morning' | 'noon' | 'afternoon' | 'evening' | 'night';
export type Sky = 'sunny' | 'cloudy' | 'rain' | 'storm' | 'cold' | 'hot';

import speech from './speech.json';

const data = speech.greetings;

/** The lines live in greetings.json (edit them there); this file only decides which one to say. */
export const BY_DAYPART = data.daypart as Record<Daypart, string[]>;
export const BY_SKY = data.sky as Record<Sky, string[]>;
/** Weekend only. */
export const WEEKEND = data.weekend as string[];
/** Any time of day: "I missed you" and "let's play" greetings, the warm ones a child hears most often. */
export const GENERIC = data.generic as string[];

export const ALL_GREETINGS = [...Object.values(BY_DAYPART).flat(), ...Object.values(BY_SKY).flat(), ...WEEKEND, ...GENERIC];

export const daypartOf = (hour: number): Daypart => (hour >= 5 && hour < 11 ? 'morning' : hour >= 11 && hour < 14 ? 'noon' : hour >= 14 && hour < 18 ? 'afternoon' : hour >= 18 && hour < 21 ? 'evening' : 'night');

/** Open-Meteo weather code (WMO) + temperature → sky. */
export function skyOf(code: number, tempC: number): Sky {
  if (code >= 95) return 'storm';
  if ((code >= 51 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  if (tempC <= 16) return 'cold';
  if (tempC >= 34) return 'hot';
  if (code <= 1) return 'sunny';
  return 'cloudy';
}

/**
 * Picks a greeting template. Without weather the pool is this daypart's lines + the generic "I missed you" lines (+ the
 * weekend ones on Saturday/Sunday): 31–37 to choose from. With weather, 40 % of the time a weather line (never "nắng" in
 * the evening or at night). Anything in `recent` is skipped, so the same line does not come back for a good while.
 */
export function pickGreeting(opts: { now: Date; sky?: Sky | null; recent?: readonly string[]; pick?: (n: number) => number }): string {
  const pick = opts.pick ?? ((n: number) => Math.floor(Math.random() * n));
  const part = daypartOf(opts.now.getHours());
  const weekend = [0, 6].includes(opts.now.getDay());
  const sunnyAtNight = opts.sky === 'sunny' && (part === 'night' || part === 'evening');
  let pool = [...BY_DAYPART[part], ...GENERIC, ...(weekend && part !== 'night' ? WEEKEND : [])];
  if (opts.sky && !sunnyAtNight && pick(100) < 40) pool = BY_SKY[opts.sky];
  const fresh = pool.filter((l) => !opts.recent?.includes(l));
  const from = fresh.length ? fresh : pool;
  return from[pick(from.length)];
}

export const greetingFor = (opts: Parameters<typeof pickGreeting>[0] & { name: string }): string => pickGreeting(opts).replaceAll('{name}', opts.name);

import { describe, expect, it } from 'vitest';
import { LEVELS, TIERS, getLevelMap, levelsOfTier, ratingOf } from './maps';
import { EASY_TUNE, HARD_TUNE, MEDIUM_TUNE, TIER_TUNES, mascotMazeAudio, tuneOfTier } from './audio';
import { levelUnlocked } from './progress';
import { houseAt, moveOnPath, reachable, routeBetween, walkable } from '@/features/maze/walk';
import { loopSteps } from '@/shared/audio/ChiptunePlayer';

describe('the mascot maze levels', () => {
  it('has 21 levels: one easy, ten medium, ten hard', () => {
    expect(LEVELS).toHaveLength(21);
    expect(TIERS.map((t) => levelsOfTier(t.id).length)).toEqual([1, 10, 10]);
  });
  it.each(LEVELS.map((l) => l.n))('level %i: the door can be reached from the start, and the stars lie on the path', (n) => {
    const { map, door, stars } = getLevelMap(n);
    expect(walkable(map, { x: map.start.x * map.w, y: map.start.y * map.h })).toBe(true);
    const seen = reachable(map, map.start);
    const cell = (p: { x: number; y: number }) => Math.floor(p.y * map.h) * map.w + Math.floor(p.x * map.w);
    expect(seen.has(cell(door))).toBe(true);
    expect(stars.length).toBeGreaterThan(0);
    for (const s of stars) expect(seen.has(cell(s))).toBe(true);
    const route = routeBetween(map, map.start, door);
    expect(route && route.length).toBeGreaterThan(50);
    expect(houseAt(map, door)).toBe(0);
    expect(houseAt(map, map.start)).toBe(-1);
  });
  it.each(LEVELS.map((l) => l.n))('level %i: lets the mascot walk the whole way home along the path, and only along it', (n) => {
    const { map, door } = getLevelMap(n);
    let p = map.start;
    // a finger that follows the way home, as a child's would
    for (const target of routeBetween(map, map.start, door)!) {
      for (let i = 0; i < 6 && houseAt(map, p) < 0; i++) p = moveOnPath(map, p, target);
    }
    expect(houseAt(map, p)).toBe(0);
    // a finger on the other side of the island does not carry the mascot there
    expect(moveOnPath(map, map.start, { x: 0.5, y: 0.9 })).toEqual(map.start);
  });
  it('rates by the bonus stars found', () => {
    expect(ratingOf(3, 3)).toBe(3);
    expect(ratingOf(2, 3)).toBe(2);
    expect(ratingOf(0, 3)).toBe(1);
    expect(ratingOf(0, 0)).toBe(3);
  });
  it('opens a level when the one before is finished', () => {
    expect(levelUnlocked(undefined, 1)).toBe(true);
    expect(levelUnlocked(undefined, 2)).toBe(false);
    expect(levelUnlocked({ 1: 2 }, 2)).toBe(true);
  });
});

describe('the mascot maze music', () => {
  it('has a different tune for each difficulty, 8 bars of 8 notes', () => {
    expect([1, 2, 3].map(tuneOfTier)).toEqual([EASY_TUNE, MEDIUM_TUNE, HARD_TUNE]);
    expect(new Set(Object.values(TIER_TUNES).map((t) => t.bpm)).size).toBe(3);
    for (const t of Object.values(TIER_TUNES)) {
      expect(t.melody).toHaveLength(8);
      expect(t.melody.every((bar) => bar.length === 8)).toBe(true);
      expect(t.bass).toHaveLength(8);
      expect(loopSteps(t)).toBe(64);
      expect(t.melody.flat().every((n) => n === 0 || (n >= 60 && n <= 96))).toBe(true);
    }
  });
  it('plays its sounds without throwing where Web Audio is missing', () => {
    expect(() => { for (const s of ['squish', 'star', 'bump', 'door'] as const) mascotMazeAudio.sfx(s, 3); }).not.toThrow();
  });
});

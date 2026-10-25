import { describe, expect, it } from 'vitest';
import { FOREST_TUNE, GARDEN_TUNE, KINGDOM_TUNE, OCEAN_TUNE, SQUARE_TUNE, WORLD_TUNES, mazeAudio, tuneOfWorld } from './audio';
import { loopSteps } from '@/shared/audio/ChiptunePlayer';
import { WORLDS } from './maze';

describe('the maze music', () => {
  it('has a tune for every world, and they are all different', () => {
    expect(WORLDS.map((w) => tuneOfWorld(w.id))).toEqual([GARDEN_TUNE, SQUARE_TUNE, FOREST_TUNE, OCEAN_TUNE, KINGDOM_TUNE]);
    expect(Object.keys(WORLD_TUNES)).toHaveLength(WORLDS.length);
    const tunes = Object.values(WORLD_TUNES);
    expect(new Set(tunes.map((t) => JSON.stringify(t.melody))).size).toBe(tunes.length);
    expect(new Set(tunes.map((t) => t.bpm)).size).toBe(tunes.length);
    expect(tuneOfWorld(99)).toBe(GARDEN_TUNE); // an unknown world plays the garden's
  });
  it.each(Object.entries(WORLD_TUNES))('world %s: 8 bars of 8 notes, a bass root for each bar, notes in a singable range', (_id, t) => {
    expect(t.melody).toHaveLength(8);
    expect(t.melody.every((bar) => bar.length === 8)).toBe(true);
    expect(t.bass).toHaveLength(t.melody.length);
    expect(loopSteps(t)).toBe(64);
    expect(t.melody.flat().every((n) => n === 0 || (n >= 60 && n <= 96))).toBe(true);
    expect(t.bass.every((n) => n >= 36 && n <= 60)).toBe(true);
    expect(t.melody.flat().filter(Boolean).length).toBeGreaterThan(20); // a tune, not silence
    expect(t.bpm).toBeGreaterThanOrEqual(60);
    expect(t.bpm).toBeLessThanOrEqual(130);
  });
  it('can switch tune without throwing where Web Audio is missing', () => {
    expect(() => { mazeAudio.setTune(OCEAN_TUNE); mazeAudio.startMusic(); mazeAudio.setTune(KINGDOM_TUNE); mazeAudio.stopMusic(); mazeAudio.setTune(GARDEN_TUNE); }).not.toThrow();
    expect(mazeAudio.playing).toBe(false);
  });
});

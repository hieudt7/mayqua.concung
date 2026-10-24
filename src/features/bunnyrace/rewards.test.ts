import { beforeEach, describe, expect, it } from 'vitest';
import { ACCESSORIES, accessoryById, pickReward, useRaceRewards } from './rewards';
import { BASS_ROOTS, LOOP_STEPS, MELODY, raceAudio } from './audio';

describe('pickReward', () => {
  it('gives something the child does not have, and nothing once the collection is complete', () => {
    const owned = ACCESSORIES.slice(1).map((a) => a.id);
    expect(pickReward(owned)?.id).toBe(ACCESSORIES[0].id);
    expect(pickReward(ACCESSORIES.map((a) => a.id))).toBeNull();
  });
  it('can give any of the missing ones', () => {
    expect(pickReward([], () => 0)?.id).toBe(ACCESSORIES[0].id);
    expect(pickReward([], () => 0.999)?.id).toBe(ACCESSORIES[ACCESSORIES.length - 1].id);
  });
  it('has unique accessories', () => {
    expect(new Set(ACCESSORIES.map((a) => a.id)).size).toBe(ACCESSORIES.length);
    expect(new Set(ACCESSORIES.map((a) => a.sprite)).size).toBe(ACCESSORIES.length);
  });
});

describe('reward store', () => {
  beforeEach(() => useRaceRewards.setState({ owned: {}, worn: {}, musicOn: true }));
  it('keeps each child’s own collection, without duplicates', () => {
    const { add } = useRaceRewards.getState();
    add('a', 'crown');
    add('a', 'crown');
    add('b', 'medal');
    expect(useRaceRewards.getState().owned).toEqual({ a: ['crown'], b: ['medal'] });
  });
  it('wears one head item and one shirt at a time, only what the child owns, and not the prizes', () => {
    const s = () => useRaceRewards.getState();
    ['cap-blue', 'bow-pink', 'shirt-pink', 'medal'].forEach((id) => s().add('a', id));
    s().toggleWear('a', 'crown'); // not owned
    s().toggleWear('a', 'cap-blue');
    s().toggleWear('a', 'bow-pink'); // replaces the cap
    s().toggleWear('a', 'shirt-pink');
    s().toggleWear('a', 'medal'); // a prize is only collected
    expect(s().worn.a).toEqual({ head: 'bow-pink', shirt: 'shirt-pink' });
    s().toggleWear('a', 'bow-pink');
    expect(s().worn.a).toEqual({ shirt: 'shirt-pink' });
  });
  it('finds an accessory by id', () => {
    expect(accessoryById('crown')?.label).toBe('Vương miện');
  });
});

describe('race audio', () => {
  it('has a tune with eight bars of eight notes and a bass root for each bar', () => {
    expect(MELODY.every((bar) => bar.length === 8)).toBe(true);
    expect(BASS_ROOTS).toHaveLength(MELODY.length);
    expect(LOOP_STEPS).toBe(64);
    expect(MELODY.flat().every((n) => n === 0 || (n >= 60 && n <= 96))).toBe(true);
  });
  it('does nothing, and does not throw, where Web Audio is missing', () => {
    expect(() => { raceAudio.unlock(); raceAudio.startMusic(); raceAudio.sfx('jump'); raceAudio.stopMusic(); }).not.toThrow();
    expect(raceAudio.playing).toBe(false);
  });
});

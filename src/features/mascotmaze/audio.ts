import { ChiptunePlayer, type Tune } from '@/shared/audio/ChiptunePlayer';

/** One tune for each difficulty (8 bars of 8 eighth notes; 0 is a rest): a light skip, a happy march, a bright chase. */
export const EASY_TUNE: Tune = {
  bpm: 100,
  lead: 'triangle',
  drums: false,
  melody: [
    [79, 0, 84, 83, 84, 0, 79, 0],
    [81, 0, 84, 81, 79, 0, 76, 0],
    [77, 0, 81, 79, 77, 0, 72, 0],
    [74, 76, 77, 79, 83, 0, 79, 0],
    [79, 0, 84, 83, 84, 0, 88, 0],
    [86, 0, 84, 81, 84, 0, 81, 0],
    [79, 81, 83, 84, 83, 81, 79, 0],
    [77, 0, 79, 0, 72, 0, 0, 0],
  ],
  bass: [48, 45, 41, 43, 48, 45, 43, 48],
};

export const MEDIUM_TUNE: Tune = {
  bpm: 112,
  lead: 'triangle',
  drums: true,
  melody: [
    [84, 0, 81, 84, 88, 84, 81, 0],
    [83, 0, 79, 83, 86, 83, 79, 0],
    [81, 0, 77, 81, 84, 81, 77, 0],
    [79, 77, 76, 79, 83, 0, 74, 0],
    [84, 88, 91, 88, 84, 81, 84, 0],
    [83, 86, 91, 86, 83, 79, 83, 0],
    [81, 84, 88, 84, 81, 77, 81, 0],
    [79, 83, 86, 83, 84, 0, 72, 0],
  ],
  bass: [48, 43, 45, 41, 48, 43, 45, 43],
};

export const HARD_TUNE: Tune = {
  bpm: 124,
  lead: 'square',
  drums: true,
  melody: [
    [88, 0, 84, 88, 91, 88, 84, 0],
    [86, 0, 83, 86, 90, 86, 83, 0],
    [84, 0, 81, 84, 88, 84, 81, 0],
    [83, 86, 90, 86, 83, 79, 83, 0],
    [91, 88, 84, 88, 91, 0, 96, 0],
    [90, 86, 83, 86, 90, 0, 95, 0],
    [88, 84, 81, 84, 88, 91, 88, 0],
    [86, 90, 93, 90, 91, 0, 84, 0],
  ],
  bass: [48, 47, 45, 43, 48, 47, 45, 43],
};

export const TIER_TUNES: Record<number, Tune> = { 1: EASY_TUNE, 2: MEDIUM_TUNE, 3: HARD_TUNE };
export const tuneOfTier = (tier: number) => TIER_TUNES[tier] ?? EASY_TUNE;
export const mascotMazeAudio = new ChiptunePlayer(EASY_TUNE);

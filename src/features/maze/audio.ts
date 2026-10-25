import { ChiptunePlayer, type Tune } from '@/shared/audio/ChiptunePlayer';

/**
 * One tune for each world of the maze, all made with the shared chiptune player (8 bars of 8 eighth notes; 0 is a rest):
 * the garden is gentle, the town square a little march, the forest dreamy and a bit mysterious, the ocean flowing arpeggios,
 * the rainbow kingdom a bright fanfare.
 */
export const GARDEN_TUNE: Tune = {
  bpm: 96,
  lead: 'triangle',
  drums: false,
  melody: [
    [76, 0, 79, 0, 84, 0, 79, 0],
    [74, 0, 79, 0, 83, 0, 79, 0],
    [72, 0, 76, 0, 81, 0, 76, 0],
    [72, 0, 77, 0, 81, 79, 77, 0],
    [79, 0, 84, 0, 88, 0, 84, 0],
    [78, 0, 83, 0, 86, 0, 83, 0],
    [76, 0, 81, 0, 84, 0, 81, 0],
    [77, 76, 74, 0, 72, 0, 0, 0],
  ],
  bass: [48, 43, 45, 41, 48, 43, 45, 41],
};

export const SQUARE_TUNE: Tune = {
  bpm: 112,
  lead: 'triangle',
  drums: true,
  melody: [
    [81, 0, 77, 81, 84, 81, 77, 0],
    [79, 0, 76, 79, 84, 79, 76, 0],
    [83, 0, 79, 83, 86, 83, 79, 0],
    [84, 0, 79, 76, 79, 0, 72, 0],
    [81, 84, 88, 84, 81, 77, 81, 0],
    [86, 0, 81, 77, 81, 0, 74, 0],
    [83, 86, 88, 86, 83, 79, 83, 0],
    [84, 0, 79, 0, 72, 0, 0, 0],
  ],
  bass: [53, 48, 55, 48, 53, 50, 55, 48],
};

export const FOREST_TUNE: Tune = {
  bpm: 84,
  lead: 'sine',
  drums: false,
  melody: [
    [76, 0, 72, 0, 69, 0, 72, 0],
    [76, 0, 79, 0, 76, 0, 72, 0],
    [77, 0, 72, 0, 69, 0, 72, 0],
    [74, 0, 79, 0, 83, 0, 79, 0],
    [81, 0, 76, 0, 72, 0, 76, 0],
    [74, 0, 77, 0, 81, 0, 77, 0],
    [76, 0, 80, 0, 83, 0, 80, 0],
    [81, 0, 0, 0, 69, 0, 0, 0],
  ],
  bass: [45, 45, 41, 43, 45, 50, 40, 45],
};

export const OCEAN_TUNE: Tune = {
  bpm: 72,
  lead: 'sine',
  drums: false,
  melody: [
    [79, 83, 86, 91, 86, 83, 79, 83],
    [76, 79, 83, 88, 83, 79, 76, 79],
    [72, 76, 79, 84, 79, 76, 72, 76],
    [74, 78, 81, 86, 81, 78, 74, 78],
    [79, 83, 86, 91, 86, 83, 79, 83],
    [76, 79, 83, 88, 83, 79, 76, 79],
    [72, 76, 79, 84, 88, 84, 79, 76],
    [74, 78, 81, 86, 83, 79, 0, 0],
  ],
  bass: [43, 40, 48, 50, 43, 40, 48, 50],
};

export const KINGDOM_TUNE: Tune = {
  bpm: 120,
  lead: 'triangle',
  drums: true,
  melody: [
    [86, 0, 90, 0, 93, 0, 90, 86],
    [85, 0, 88, 0, 93, 0, 88, 85],
    [83, 0, 86, 0, 90, 0, 86, 83],
    [79, 0, 83, 0, 86, 0, 83, 79],
    [86, 90, 93, 90, 86, 90, 93, 0],
    [85, 88, 93, 88, 85, 88, 93, 0],
    [86, 83, 79, 83, 86, 83, 79, 0],
    [86, 0, 81, 0, 78, 0, 74, 0],
  ],
  bass: [50, 45, 47, 43, 50, 45, 43, 50],
};

/** The tune of a world (by its id in maze.ts); the title and the world list play the garden's. */
export const WORLD_TUNES: Record<number, Tune> = { 1: GARDEN_TUNE, 2: SQUARE_TUNE, 3: FOREST_TUNE, 4: OCEAN_TUNE, 5: KINGDOM_TUNE };
export const tuneOfWorld = (id: number) => WORLD_TUNES[id] ?? GARDEN_TUNE;
export const mazeAudio = new ChiptunePlayer(GARDEN_TUNE);

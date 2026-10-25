import { ChiptunePlayer, loopSteps, type Tune } from '@/shared/audio/ChiptunePlayer';

/**
 * The race music: a bouncy 8-bar loop in C major (C – Am – F – G, twice) with a square-wave tune, a triangle bass, a
 * soft kick and hi-hat. The player itself is shared with the other games.
 */
export const BPM = 132;
/** MIDI notes, 8 eighth notes per bar; 0 is a rest. */
export const MELODY: number[][] = [
  [76, 76, 79, 76, 72, 76, 79, 0],
  [81, 81, 79, 76, 72, 76, 81, 0],
  [77, 77, 81, 77, 72, 77, 81, 0],
  [74, 79, 71, 74, 79, 74, 71, 0],
  [76, 79, 84, 79, 76, 79, 72, 0],
  [81, 79, 76, 79, 81, 84, 81, 0],
  [77, 81, 84, 81, 77, 72, 77, 0],
  [79, 79, 83, 79, 74, 71, 74, 79],
];
export const BASS_ROOTS = [48, 45, 41, 43, 48, 45, 41, 43];
const RACE_TUNE: Tune = { bpm: BPM, melody: MELODY, bass: BASS_ROOTS };
export const LOOP_STEPS = loopSteps(RACE_TUNE);
export type { Sfx } from '@/shared/audio/ChiptunePlayer';
export const raceAudio = new ChiptunePlayer(RACE_TUNE);

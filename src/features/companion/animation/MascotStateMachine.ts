import type { MascotId, SpriteState } from '@/shared/lib/assets';

export type MascotActivity = 'IDLE' | 'LISTENING' | 'THINKING' | 'TALKING' | 'CELEBRATING';
export type MascotEmotion = 'NEUTRAL' | 'HAPPY' | 'CURIOUS' | 'ENCOURAGING' | 'SURPRISED' | 'CALM';
export type MascotEvent =
  | 'GAME_ENTER'
  | 'QUESTION_START'
  | 'ANSWER_CORRECT'
  | 'ANSWER_WRONG'
  | 'ITEM_PURCHASED'
  | 'FURNITURE_PLACED'
  | 'LEARNING_SESSION_DONE'
  | 'LISTEN_START'
  | 'LISTEN_STOP'
  | 'SPEECH_END';

export interface MascotState {
  activity: MascotActivity;
  emotion: MascotEmotion;
}

export const initialMascotState: MascotState = { activity: 'IDLE', emotion: 'NEUTRAL' };

/** Pure transition table. Anything unknown leaves the state unchanged. */
export function mascotReducer(state: MascotState, event: MascotEvent): MascotState {
  switch (event) {
    case 'GAME_ENTER':
      return { activity: 'TALKING', emotion: 'HAPPY' };
    case 'QUESTION_START':
      return { activity: 'TALKING', emotion: 'CURIOUS' };
    case 'ANSWER_CORRECT':
      return { activity: 'CELEBRATING', emotion: 'HAPPY' };
    case 'ANSWER_WRONG':
      return { activity: 'TALKING', emotion: 'ENCOURAGING' };
    case 'ITEM_PURCHASED':
    case 'FURNITURE_PLACED':
      return { activity: 'TALKING', emotion: 'SURPRISED' };
    case 'LEARNING_SESSION_DONE':
      return { activity: 'CELEBRATING', emotion: 'HAPPY' };
    case 'LISTEN_START':
      return { activity: 'LISTENING', emotion: 'CURIOUS' };
    case 'LISTEN_STOP':
      return { activity: 'THINKING', emotion: 'CALM' };
    case 'SPEECH_END':
      return state.activity === 'TALKING' || state.activity === 'THINKING' ? { activity: 'IDLE', emotion: 'NEUTRAL' } : state;
    default:
      return state;
  }
}

/** Which kit sprite to show. Kit has no dedicated "listening" or "sad" pose for every mascot, so poses are reused. */
export function spriteFor(state: MascotState, mascot: MascotId): SpriteState {
  switch (state.activity) {
    case 'CELEBRATING':
      return 'celebrate';
    case 'THINKING':
      return 'thinking';
    case 'LISTENING':
      return 'idle';
    case 'TALKING':
      switch (state.emotion) {
        case 'HAPPY':
          return 'happy';
        case 'CURIOUS':
          return 'pointing';
        case 'ENCOURAGING':
          return 'thinking';
        case 'SURPRISED':
          return mascot === 'bunny' ? 'happy' : 'jump'; // the bunny kit has no jump pose
        default:
          return 'idle';
      }
    default:
      return 'idle';
  }
}

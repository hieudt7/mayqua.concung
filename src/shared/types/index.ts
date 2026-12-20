import type { MascotId } from '@/shared/lib/assets';

/** Which Vietnamese the picture names follow: lợn / quả / ô (north) or heo / trái / dù (south). */
export type Region = 'north' | 'south';

export interface ChildProfile {
  id: string;
  displayName: string;
  /** Optional spelling hint for TTS only (e.g. "Bin" → "Bin"); not a trained model. */
  pronunciationHint?: string;
  activeMascot: MascotId;
  ownedMascots: MascotId[];
  createdAt: string;
}

export interface ParentSettings {
  soundOn: boolean;
  /** Off by default. Turned on only by an explicit parent action. */
  micEnabled: boolean;
  /** Free-form AI chat is deferred; the flag is stored for the future adapter. */
  aiEnabled: boolean;
  /** On unless switched off (undefined counts as on). Lets the home greeting mention the weather (asks the browser for a coarse location, asks a weather service). */
  weatherOn?: boolean;
  /** Local TTS preset voice per mascot (names from tools/tts). Undefined → built-in default. */
  voices?: Partial<Record<MascotId, string>>;
  /** Local TTS preset voice for reading stories and đồng dao aloud. Undefined → built-in default narrator. */
  narratorVoice?: string;
  /** Regional names for pictures (undefined → north). */
  region?: Region;
}

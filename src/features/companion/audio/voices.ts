import { useProfileStore } from '@/features/onboarding/profileStore';

/**
 * The voices the app offers, chosen by listening to the local TTS server (tools/tts, VieNeu v3 Turbo).
 * Region and gender follow the choice made by the product owner; note the server's own voice file labels "Trúc Ly" as
 * northern while the owner placed it in the south after listening.
 */
export type Region = 'Bắc' | 'Trung' | 'Nam';
export type Gender = 'Nữ' | 'Nam';
export interface VoiceOption {
  name: string;
  region: Region;
  gender: Gender;
}

export const REGIONS: Region[] = ['Bắc', 'Trung', 'Nam'];

/** For the companion (the mascot's own voice when it talks to the child). */
export const COMPANION_VOICES: VoiceOption[] = [
  { name: 'Đoan Trang', region: 'Bắc', gender: 'Nữ' },
  { name: 'Thiện Minh', region: 'Bắc', gender: 'Nam' },
  { name: 'Ngọc Trân', region: 'Trung', gender: 'Nữ' },
  { name: 'Quang Sơn', region: 'Trung', gender: 'Nam' },
  { name: 'Trúc Ly', region: 'Nam', gender: 'Nữ' },
  { name: 'Adam', region: 'Nam', gender: 'Nam' },
];

/** For reading stories and đồng dao aloud. */
export const NARRATOR_VOICES: VoiceOption[] = [
  { name: 'Mỹ Duyên', region: 'Nam', gender: 'Nữ' },
  { name: 'Đức Trí', region: 'Nam', gender: 'Nam' },
  { name: 'Ngọc Linh', region: 'Bắc', gender: 'Nữ' },
  { name: 'Thiền Tâm Đức', region: 'Bắc', gender: 'Nam' },
  { name: 'Ngọc Trân', region: 'Trung', gender: 'Nữ' },
  { name: 'Quang Sơn', region: 'Trung', gender: 'Nam' },
];

export const DEFAULT_NARRATOR = 'Mỹ Duyên';

/** Voice for stories and đồng dao: the parent's choice, else the default narrator. */
export const narratorVoice = () => useProfileStore.getState().settings.narratorVoice ?? DEFAULT_NARRATOR;

/** Groups by region (Bắc, Trung, Nam), women before men inside each group; keeps only voices the server really has (when known). */
export function groupVoices(options: VoiceOption[], available?: string[] | null): { region: Region; voices: VoiceOption[] }[] {
  const have = (o: VoiceOption) => !available || available.includes(o.name);
  return REGIONS.map((region) => ({
    region,
    voices: options.filter((o) => o.region === region && have(o)).sort((a, b) => (a.gender === b.gender ? 0 : a.gender === 'Nữ' ? -1 : 1)),
  })).filter((g) => g.voices.length > 0);
}

import speech from './speech.json';

/**
 * Scripted replies for the home-screen chat. No LLM: the child's words are matched against keyword groups
 * (accents stripped) and the mascot answers with a line from speech.json. Nothing the child says is stored.
 */
type Intent = keyof typeof speech.chat;

const LINES = speech.chat as unknown as Record<Intent, string[]>;

/** Order matters: the first group with a matching word wins ("buồn ngủ" must reach sleepy before sad). */
const RULES: [Intent, string[]][] = [
  ['bye', ['tam biet', 'bye', 'bai bai', 'di ngu day']],
  ['thanks', ['cam on', 'thank']],
  ['sleepy', ['buon ngu', 'di ngu', 'ngu', 'met']],
  ['sad', ['buon', 'khoc', 'chan', 'so']],
  ['hungry', ['doi', 'an com', 'an']],
  ['love', ['yeu', 'thuong']],
  ['howAreYou', ['khoe khong', 'khoe chua', 'the nao']],
  ['fine', ['khoe', 'vui']],
  ['name', ['ten gi', 'ten la gi', 'ban ten']],
  ['sing', ['hat', 'bai hat']],
  ['joke', ['ke chuyen', 'chuyen cuoi', 'do vui', 'cau do']],
  ['color', ['to mau']],
  ['exercise', ['bai tap']],
  ['learn', ['hoc']],
  ['games', ['tro choi', 'choi']],
  ['greet', ['xin chao', 'chao', 'hello', 'hi', 'alo', 'oi']],
];

/** Lower-case, no accents, single spaces, padded so that keywords match whole words only. */
export const normalize = (s: string) =>
  ` ${s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/đ/g, 'd').replace(/[^a-z0-9]+/g, ' ').trim()} `;

export function intentFor(transcript: string): Intent {
  const text = normalize(transcript);
  for (const [intent, words] of RULES) if (words.some((w) => text.includes(` ${w} `))) return intent;
  return 'fallback';
}

export function replyFor(
  transcript: string,
  name: string,
  pick: (n: number) => number = (n) => Math.floor(Math.random() * n),
): string {
  const list = LINES[intentFor(transcript)];
  return list[pick(list.length)].replaceAll('{name}', name);
}

export function noSpeechLine(name: string, pick: (n: number) => number = (n) => Math.floor(Math.random() * n)): string {
  const list = LINES.noSpeech;
  return list[pick(list.length)].replaceAll('{name}', name);
}

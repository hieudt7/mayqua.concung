// Plain module (no path aliases). Vietnamese picture words for the letter mini games.
// Review with a native speaker before release.

export interface PicWord {
  /** NFC Vietnamese word as spoken/shown. */
  word: string;
  /** Asset id from the kit manifest. */
  objectId: string;
}

/**
 * Words used by Match Letters / Find the Letter. Rule: the first LETTER names the sound, so words starting with a
 * digraph (ch, th, kh, nh, ng, tr, gi, ph) are left out — a child seeing "C" must not be asked to pick "chó".
 */
export const INITIAL_WORDS: PicWord[] = [
  { word: 'anh đào', objectId: 'cherry' },
  { word: 'bóng', objectId: 'ball' }, { word: 'bò', objectId: 'cow' }, { word: 'bánh quy', objectId: 'cookie' }, { word: 'bút', objectId: 'pen' },
  { word: 'búp bê', objectId: 'doll' }, { word: 'ba lô', objectId: 'backpack' }, { word: 'bình hoa', objectId: 'vase' }, { word: 'bạch tuộc', objectId: 'octopus' }, { word: 'bánh vòng', objectId: 'donut' },
  { word: 'cam', objectId: 'orange' }, { word: 'cáo', objectId: 'fox' }, { word: 'cừu', objectId: 'sheep' }, { word: 'cây', objectId: 'tree' }, { word: 'cầu vồng', objectId: 'rainbow' }, { word: 'cọ vẽ', objectId: 'paintbrush' }, { word: 'cá voi', objectId: 'whale' },
  { word: 'diều', objectId: 'kite' }, { word: 'dâu tây', objectId: 'strawberry' }, { word: 'dừa', objectId: 'coconut' }, { word: 'dưa hấu', objectId: 'watermelone' },
  { word: 'đào', objectId: 'peach' }, { word: 'đàn', objectId: 'xylophone' },
  { word: 'ếch', objectId: 'frog' },
  { word: 'gấu', objectId: 'bear' }, { word: 'gấu trúc', objectId: 'panda' },
  { word: 'hoa', objectId: 'flower' }, { word: 'heo', objectId: 'pig' },
  { word: 'kiến', objectId: 'ant' }, { word: 'kem', objectId: 'ice-cream' }, { word: 'kẹo', objectId: 'candy' }, { word: 'kéo', objectId: 'scissors' }, { word: 'kỳ lân', objectId: 'unicorn' },
  { word: 'lá', objectId: 'leaf' }, { word: 'lê', objectId: 'pear' },
  { word: 'mèo', objectId: 'cat' }, { word: 'mũ', objectId: 'hat' }, { word: 'mặt trời', objectId: 'sun' }, { word: 'mặt trăng', objectId: 'moon' }, { word: 'máy bay', objectId: 'toy-plane' }, { word: 'mận', objectId: 'plum' }, { word: 'máy tính', objectId: 'calculator' },
  { word: 'núi lửa', objectId: 'volcano' }, { word: 'nữ hoàng', objectId: 'queen' },
  { word: 'ô', objectId: 'umbrella' }, { word: 'ốc sên', objectId: 'snail' },
  { word: 'quà', objectId: 'gift' },
  { word: 'rùa', objectId: 'turtle' }, { word: 'rô-bốt', objectId: 'rabot' },
  { word: 'sao', objectId: 'star' }, { word: 'sư tử', objectId: 'lion' }, { word: 'sách', objectId: 'book' },
  { word: 'táo', objectId: 'apple' }, { word: 'tàu hỏa', objectId: 'train' }, { word: 'tên lửa', objectId: 'rocket' }, { word: 'tổ', objectId: 'nest' },
  { word: 'voi', objectId: 'elephant' }, { word: 'vịt', objectId: 'duck' }, { word: 'vở', objectId: 'notebook' }, { word: 'vịt cao su', objectId: 'rubber-duck' },
  { word: 'xe', objectId: 'car' }, { word: 'xoài', objectId: 'mango' },
];

/**
 * Spelling words (Build the Word / Missing Letter): one picture, letters only — no tone marks, since the on-screen
 * keyboard has the 29 letters but not tone keys. "chim" and "nho" start with digraphs, which is fine for spelling.
 */
export const SPELL_WORDS: PicWord[] = [
  { word: 'xe', objectId: 'car' }, { word: 'lê', objectId: 'pear' },
  { word: 'hoa', objectId: 'flower' }, { word: 'sao', objectId: 'star' }, { word: 'voi', objectId: 'elephant' }, { word: 'heo', objectId: 'pig' },
  { word: 'kem', objectId: 'ice-cream' }, { word: 'cam', objectId: 'orange' }, { word: 'dưa', objectId: 'watermelone' }, { word: 'nho', objectId: 'grape' },
  { word: 'chim', objectId: 'bird' },
];

const TONE_MARKS = new Set(['̀', '́', '̃', '̉', '̣']); // huyền sắc ngã hỏi nặng

/** Drops tone marks only; letter marks (â ă ê ô ơ ư) and đ are kept. */
export const stripTones = (s: string): string => [...s.normalize('NFD')].filter((ch) => !TONE_MARKS.has(ch)).join('').normalize('NFC');

/** Base capital letter a word starts with (tones dropped). */
export function initialLetter(word: string): string {
  return stripTones(word)[0].toLocaleUpperCase('vi');
}

/** Split a word into its Vietnamese capital letters, e.g. "dưa" → D Ư A; tones, spaces and hyphens are dropped. */
export function wordLetters(word: string): string[] {
  return [...stripTones(word)].filter((c) => /\p{L}/u.test(c)).map((c) => c.toLocaleUpperCase('vi'));
}

/** Letters whose names sound the same to a child; never mixed as target + distractor in picture games. */
export const SOUND_ALIKE = [['C', 'K', 'Q'], ['E', 'Ê'], ['O', 'Ô', 'Ơ'], ['A', 'Ă', 'Â'], ['U', 'Ư']];
export const soundsAlike = (a: string, b: string) => a === b || SOUND_ALIKE.some((g) => g.includes(a) && g.includes(b));

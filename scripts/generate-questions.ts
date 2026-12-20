// Deterministic generator for data/math_100.json and data/vietnamese_100.json.
// Run: npm run questions   (Node >= 22.6 strips the type annotations natively)
import { writeFileSync, mkdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { VI_LETTERS, viLetter, CONFUSABLE } from '../src/features/learning/content/viLetters.ts';
import { numberWord } from '../src/features/learning/content/numberWords.ts';
import { objectName } from '../src/features/learning/content/objectNames.ts';
import { SYLLABLES, ONSET_POOL, RHYME_POOL } from '../src/features/learning/content/viSyllables.ts';
import type { EquationToken, Option, Question, Stimulus } from '../src/features/learning/types.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// ---------- helpers ----------
function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rnd = mulberry32(20261021);
const shuffle = <T>(xs: T[]): T[] => {
  const a = [...xs];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
};
const pick = <T>(xs: T[]): T => xs[Math.floor(rnd() * xs.length)];
const nfc = <T>(v: T): T => JSON.parse(JSON.stringify(v).normalize('NFC'));
const diff3 = (n: number, lo: number, hi: number): 1 | 2 | 3 => (n <= lo ? 1 : n <= hi ? 2 : 3);

function numOptions(correct: number, min: number, max: number, count: number): number[] {
  const set = new Set<number>([correct]);
  const near = shuffle([-2, -1, 1, 2, 3, -3].map((d) => correct + d).filter((x) => x >= min && x <= max));
  for (const x of near) if (set.size < count) set.add(x);
  for (let x = min; set.size < count && x <= max; x++) set.add(x);
  return shuffle([...set]);
}

const COUNT_POOL = ['banana', 'cherry', 'strawberry', 'pear', 'peach', 'duck', 'pig', 'rabbit', 'sheep', 'bird', 'cookie', 'cupcake', 'candy', 'lollipop', 'drum', 'doll', 'block', 'puzzle-piece'];
let poolIdx = 0;
const nextObject = () => COUNT_POOL[poolIdx++ % COUNT_POOL.length];

const seq = (prefix: string) => {
  let n = 0;
  return () => `${prefix}-${String(++n).padStart(3, '0')}`;
};
const REWARD = 5;

// ---------- MATH ----------
const mid = seq('m');
const math: Question[] = [];

// count (20)
for (let round = 0; round < 2; round++) {
  for (let n = 1; n <= 10; n++) {
    const objectId = nextObject();
    const name = objectName(objectId);
    math.push({
      id: mid(), subject: 'math', type: 'COUNT_OBJECTS', skillId: 'math.count', difficulty: diff3(n, 5, 8),
      prompt: `Có bao nhiêu ${name}?`,
      voicePrompt: `Bé hãy đếm xem có bao nhiêu ${name} nhé!`,
      assetIds: [`object:${objectId}`],
      payload: { objectId, count: n, options: numOptions(n, 1, 10, 3) },
      answer: n,
      hints: [`Chạm vào từng ${name} để đếm, mỗi lần một cái.`, `Đếm từng cái một: ${Array.from({ length: n }, (_, i) => numberWord(i + 1)).join(', ')}.`],
      explanation: `Có ${n} ${name}. Số ${n} đọc là ${numberWord(n)}.`,
      rewardCoins: REWARD,
    });
  }
}

// recognise (15)
for (const n of [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 0, 11, 12, 13, 15]) {
  const opts = numOptions(n, 0, Math.max(10, n + 2), 4);
  math.push({
    id: mid(), subject: 'math', type: 'SELECT_ANSWER', skillId: 'math.recognize', difficulty: n <= 5 ? 1 : n <= 10 ? 2 : 3,
    prompt: 'Nghe và chọn số',
    voicePrompt: `Bé hãy chọn số ${numberWord(n)}.`,
    assetIds: opts.map((o) => `number:${o}`),
    payload: { options: opts.map((o): Option => ({ id: `n:${o}`, item: { kind: 'number', value: o } })) },
    answer: `n:${n}`,
    hints: ['Nghe thật kỹ rồi tìm số đúng nhé.', `Số cần tìm đọc là "${numberWord(n)}".`],
    explanation: `Đây là số ${n}, đọc là ${numberWord(n)}.`,
    rewardCoins: REWARD,
  });
}

// match number ↔ quantity (15)
for (let i = 0; i < 15; i++) {
  const nums = shuffle([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]).slice(0, 3).sort((a, b) => a - b);
  const pairs = shuffle(nums).map((n) => ({ id: `n:${n}`, left: { kind: 'number', value: n } as Stimulus, right: { kind: 'group', objectId: nextObject(), count: n } as Stimulus }));
  math.push({
    id: mid(), subject: 'math', type: 'MATCH_PAIRS', skillId: 'math.match', difficulty: diff3(Math.max(...nums), 4, 7),
    prompt: 'Nối số với số lượng',
    voicePrompt: 'Bé hãy ghép mỗi số với nhóm có số lượng bằng nhau nhé!',
    assetIds: [...nums.map((n) => `number:${n}`), ...pairs.map((p) => `object:${(p.right as { objectId: string }).objectId}`)],
    payload: { pairs },
    answer: Object.fromEntries(pairs.map((p) => [p.id, p.id])),
    hints: ['Đếm số vật trong mỗi nhóm trước nhé.', 'Chọn một số, rồi chọn nhóm có cùng số lượng.'],
    explanation: `Mỗi số ghép với nhóm có đúng số vật: ${nums.map((n) => `${n} ứng với ${n} vật`).join(', ')}.`,
    rewardCoins: REWARD,
  });
}

// compare (15)
const gaps = [4, 3, 2, 1, 3, 2, 1, 4, 2, 1, 3, 4, 2, 1, 3];
for (let i = 0; i < 15; i++) {
  const gap = gaps[i];
  const small = 1 + Math.floor(rnd() * (10 - gap));
  const big = small + gap;
  const bigLeft = rnd() < 0.5;
  const ask = i % 2 === 0 ? 'more' : 'less';
  const left = bigLeft ? big : small;
  const right = bigLeft ? small : big;
  const objectId = nextObject();
  const name = objectName(objectId);
  const answer = ask === 'more' ? (left > right ? 'left' : 'right') : left < right ? 'left' : 'right';
  math.push({
    id: mid(), subject: 'math', type: 'COMPARE_GROUPS', skillId: 'math.compare', difficulty: gap >= 3 ? 1 : gap === 2 ? 2 : 3,
    prompt: ask === 'more' ? 'Bên nào nhiều hơn?' : 'Bên nào ít hơn?',
    voicePrompt: ask === 'more' ? `Bên nào có nhiều ${name} hơn? Bé chạm vào nhé!` : `Bên nào có ít ${name} hơn? Bé chạm vào nhé!`,
    assetIds: [`object:${objectId}`],
    payload: { objectId, left, right, ask },
    answer,
    hints: ['Đếm số vật ở mỗi bên.', ask === 'more' ? 'Bên nào đếm được số lớn hơn thì nhiều hơn.' : 'Bên nào đếm được số nhỏ hơn thì ít hơn.'],
    explanation: `Bên trái có ${left}, bên phải có ${right}. ${ask === 'more' ? 'Nhiều hơn' : 'Ít hơn'} là bên ${answer === 'left' ? 'trái' : 'phải'}.`,
    rewardCoins: REWARD,
  });
}

// missing number (10)
const starts = [1, 2, 3, 4, 5, 6, 7, 8, 11, 14];
const gapIdx = [2, 1, 3, 2, 1, 3, 2, 0, 4, 2];
for (let i = 0; i < 10; i++) {
  const s = starts[i];
  const full = Array.from({ length: 5 }, (_, k) => s + k);
  const miss = gapIdx[i];
  const correct = full[miss];
  math.push({
    id: mid(), subject: 'math', type: 'SEQUENCE', skillId: 'math.missing', difficulty: s <= 4 ? 1 : s <= 8 ? 2 : 3,
    prompt: 'Số nào còn thiếu?',
    voicePrompt: 'Bé nhìn dãy số và chọn số còn thiếu nhé!',
    assetIds: full.map((x) => `number:${x}`),
    payload: { mode: 'fill', series: full.map((x, k) => (k === miss ? null : x)), options: numOptions(correct, Math.max(0, s - 1), s + 6, 3) },
    answer: correct,
    hints: ['Đọc các số theo thứ tự, số sau lớn hơn số trước một đơn vị.', `Số đứng trước chỗ trống là ${full[miss - 1] ?? 'đầu dãy'}${miss < 4 ? `, số đứng sau là ${full[miss + 1]}` : ''}.`],
    explanation: `Dãy số là ${full.join(', ')}. Số còn thiếu là ${correct}.`,
    rewardCoins: REWARD,
  });
}

// add (10) & subtract (10)
const addPairs: [number, number][] = [[1, 1], [1, 2], [2, 1], [2, 2], [3, 2], [2, 3], [3, 3], [4, 3], [5, 4], [6, 4]];
for (const [a, b] of addPairs) {
  const objectId = nextObject();
  const name = objectName(objectId);
  const sum = a + b;
  math.push({
    id: mid(), subject: 'math', type: 'VISUAL_ARITHMETIC', skillId: 'math.add', difficulty: sum <= 4 ? 1 : sum <= 7 ? 2 : 3,
    prompt: `${a} + ${b} = ?`,
    voicePrompt: `Có ${numberWord(a)} ${name}, thêm ${numberWord(b)} ${name} nữa. Tất cả có bao nhiêu ${name}?`,
    assetIds: [`object:${objectId}`, ...numOptions(sum, 0, 10, 3).map((x) => `number:${x}`)],
    payload: { op: '+', a, b, objectId, options: numOptions(sum, 1, 10, 3) },
    answer: sum,
    hints: ['Đếm tất cả các vật ở cả hai nhóm.', `Bắt đầu từ ${a}, đếm thêm ${b} nữa.`],
    explanation: `${a} thêm ${b} bằng ${sum}.`,
    rewardCoins: REWARD,
  });
}
const subPairs: [number, number][] = [[3, 1], [4, 2], [5, 2], [5, 3], [6, 2], [7, 3], [8, 3], [8, 5], [9, 4], [10, 6]];
for (const [a, b] of subPairs) {
  const objectId = nextObject();
  const name = objectName(objectId);
  const res = a - b;
  math.push({
    id: mid(), subject: 'math', type: 'VISUAL_ARITHMETIC', skillId: 'math.subtract', difficulty: a <= 5 ? 1 : a <= 8 ? 2 : 3,
    prompt: `${a} − ${b} = ?`,
    voicePrompt: `Có ${numberWord(a)} ${name}, bớt đi ${numberWord(b)} ${name}. Còn lại bao nhiêu ${name}?`,
    assetIds: [`object:${objectId}`],
    payload: { op: '-', a, b, objectId, options: numOptions(res, 1, 10, 3) },
    answer: res,
    hints: ['Gạch bớt các vật rồi đếm những vật còn lại.', `Từ ${a}, bớt ${b}, đếm xem còn mấy.`],
    explanation: `${a} bớt ${b} còn ${res}.`,
    rewardCoins: REWARD,
  });
}

// order (5)
const orders: { nums: number[]; dir: 'asc' | 'desc'; d: 1 | 2 | 3 }[] = [
  { nums: [3, 1, 2], dir: 'asc', d: 1 },
  { nums: [5, 2, 4, 1], dir: 'asc', d: 2 },
  { nums: [9, 6, 8, 7], dir: 'asc', d: 2 },
  { nums: [6, 9, 7, 8], dir: 'desc', d: 3 },
  { nums: [14, 11, 13, 12, 15], dir: 'asc', d: 3 },
];
for (const o of orders) {
  const sorted = [...o.nums].sort((x, y) => (o.dir === 'asc' ? x - y : y - x));
  math.push({
    id: mid(), subject: 'math', type: 'SEQUENCE', skillId: 'math.order', difficulty: o.d,
    prompt: o.dir === 'asc' ? 'Xếp từ bé đến lớn' : 'Xếp từ lớn đến bé',
    voicePrompt: o.dir === 'asc' ? 'Bé hãy xếp các số từ bé đến lớn nhé!' : 'Bé hãy xếp các số từ lớn đến bé nhé!',
    assetIds: o.nums.map((x) => `number:${x}`),
    payload: { mode: 'order', numbers: o.nums, direction: o.dir },
    answer: sorted,
    hints: [o.dir === 'asc' ? 'Tìm số bé nhất đặt trước.' : 'Tìm số lớn nhất đặt trước.', 'Chạm từng số theo thứ tự đúng.'],
    explanation: `Thứ tự đúng là ${sorted.join(', ')}.`,
    rewardCoins: REWARD,
  });
}

// ---------- VIETNAMESE ----------
const vid = seq('v');
const vi: Question[] = [];
const letterOpt = (u: string): Option => ({ id: `L:${u}`, item: { kind: 'letter', value: u } });
const SOUND_GROUPS = [['C', 'K', 'Q'], ['E', 'Ê'], ['O', 'Ô', 'Ơ'], ['A', 'Ă', 'Â'], ['U', 'Ư'], ['D', 'Đ'], ['I', 'Y']];
const sameSound = (a: string, b: string) => SOUND_GROUPS.some((g) => g.includes(a) && g.includes(b));
const distractors = (target: string, n: number, avoidSound = true): string[] =>
  shuffle(VI_LETTERS.map((l) => l.upper).filter((u) => u !== target && !(avoidSound && sameSound(u, target)))).slice(0, n);

// recognise by initial letter of a picture (15)
const initials: [string, string, string][] = [
  ['B', 'ball', 'bóng'], ['C', 'orange', 'cam'], ['D', 'kite', 'diều'], ['Đ', 'peach', 'đào'], ['Ê', 'frog', 'ếch'],
  ['G', 'bear', 'gấu'], ['H', 'flower', 'hoa'], ['K', 'ant', 'kiến'], ['L', 'leaf', 'lá'], ['M', 'cat', 'mèo'],
  ['N', 'grape', 'nho'], ['Q', 'gift', 'quà'], ['R', 'turtle', 'rùa'], ['S', 'star', 'sao'], ['T', 'apple', 'táo'],
];
for (const [L, objectId, word] of initials) {
  const opts = shuffle([L, ...distractors(L, 2)]);
  vi.push({
    id: vid(), subject: 'vietnamese', type: 'SELECT_ANSWER', skillId: 'vi.recognize', difficulty: 1,
    prompt: 'Từ này bắt đầu bằng chữ nào?',
    voicePrompt: `Đây là ${word}. Từ ${word} bắt đầu bằng chữ nào?`,
    assetIds: [`object:${objectId}`, ...opts.map((o) => `letter:${o}`)],
    payload: { stimulus: { kind: 'object', value: objectId }, options: opts.map(letterOpt) },
    answer: `L:${L}`,
    hints: [`Đọc to "${word}" và nghe âm đầu tiên.`, `Âm đầu của "${word}" giống tên chữ ${viLetter(L).spoken}.`],
    explanation: `"${word}" bắt đầu bằng chữ ${L}.`,
    rewardCoins: REWARD,
  });
}
// recognise by shape (10)
const shape: [string, 1 | 2 | 3][] = [['A', 1], ['E', 1], ['I', 1], ['P', 1], ['O', 2], ['U', 2], ['Ă', 3], ['Â', 3], ['Ơ', 3], ['Ư', 3]];
const shapeDistractors: Record<string, string[]> = { O: ['Q', 'C'], U: ['V', 'N'], Ă: ['A', 'Â'], Â: ['A', 'Ă'], Ơ: ['O', 'Ô'], Ư: ['U', 'V'] };
for (const [L, d] of shape) {
  const ds = shapeDistractors[L] ?? distractors(L, 2, false);
  const opts = shuffle([L, ...ds]);
  vi.push({
    id: vid(), subject: 'vietnamese', type: 'SELECT_ANSWER', skillId: 'vi.recognize', difficulty: d,
    prompt: 'Tìm chữ giống chữ này',
    voicePrompt: 'Bé nhìn chữ to này, rồi tìm chữ giống hệt nhé!',
    assetIds: [`letter:${L}`, ...opts.map((o) => `letter:${o}`)],
    payload: { stimulus: { kind: 'letter', value: L }, options: opts.map(letterOpt) },
    answer: `L:${L}`,
    hints: ['So sánh hình dạng của từng chữ.', d >= 2 ? 'Nhìn kỹ xem chữ có dấu nhỏ ở trên không.' : 'Tìm chữ có hình giống hệt chữ to.'],
    explanation: `Đây là chữ ${L}, đọc là ${viLetter(L).spoken}.`,
    rewardCoins: REWARD,
  });
}

// listen & choose (20)
const listenOrder = ['Ô', 'V', 'X', 'Y', 'B', 'C', 'D', 'Đ', 'Ê', 'G', 'H', 'K', 'L', 'M', 'N', 'Q', 'R', 'S', 'T', 'A'];
for (const L of listenOrder) {
  const opts = shuffle([L, ...distractors(L, 3)]);
  vi.push({
    id: vid(), subject: 'vietnamese', type: 'SELECT_ANSWER', skillId: 'vi.listen', difficulty: 2,
    prompt: 'Nghe và chọn chữ',
    voicePrompt: `Bé hãy chọn chữ ${viLetter(L).spoken}.`,
    assetIds: opts.map((o) => `letter:${o}`),
    payload: { options: opts.map(letterOpt) },
    answer: `L:${L}`,
    hints: ['Nghe lại tên chữ thật kỹ nhé.', 'Bấm nút loa để nghe lần nữa.'],
    explanation: `Đây là chữ ${L}, đọc là ${viLetter(L).spoken}.`,
    rewardCoins: REWARD,
  });
}

// upper/lower matching (15)
{
  const all = VI_LETTERS.map((l) => l.upper);
  let triples: string[][] = [];
  for (let tries = 0; tries < 500; tries++) {
    const stream = [...shuffle(all), ...shuffle(all).slice(0, 16)];
    triples = Array.from({ length: 15 }, (_, i) => stream.slice(i * 3, i * 3 + 3));
    if (triples.every((t) => new Set(t).size === 3)) break;
  }
  for (const t of triples) {
    const pairs = t.map((u) => ({ id: `L:${u}`, left: { kind: 'letter', value: u } as Stimulus, right: { kind: 'lower', value: viLetter(u).lower } as Stimulus }));
    vi.push({
      id: vid(), subject: 'vietnamese', type: 'MATCH_PAIRS', skillId: 'vi.case', difficulty: t.some((u) => viLetter(u).mark) ? 3 : 2,
      prompt: 'Ghép chữ hoa với chữ thường',
      voicePrompt: 'Bé hãy ghép chữ hoa với chữ thường giống nhau nhé!',
      assetIds: t.map((u) => `letter:${u}`),
      payload: { pairs: shuffle(pairs) },
      answer: Object.fromEntries(pairs.map((p) => [p.id, p.id])),
      hints: ['Chữ thường là phiên bản nhỏ hơn của chữ hoa.', 'Chú ý các dấu nhỏ trên chữ.'],
      explanation: t.map((u) => `${u} và ${viLetter(u).lower}`).join('; ') + ' là cặp chữ hoa – chữ thường.',
      rewardCoins: REWARD,
    });
  }
}

// find different (10)
CONFUSABLE.forEach(([x, y], i) => {
  const [base, odd] = i % 2 === 0 ? [x, y] : [y, x];
  const oddIndex = Math.floor(rnd() * 6);
  vi.push({
    id: vid(), subject: 'vietnamese', type: 'FIND_DIFFERENT', skillId: 'vi.different', difficulty: 2,
    prompt: 'Tìm chữ khác các chữ còn lại',
    voicePrompt: 'Có một chữ khác với những chữ còn lại. Bé tìm giúp mình nhé!',
    assetIds: [`letter:${base}`, `letter:${odd}`],
    payload: { base, odd, tiles: 6, oddIndex },
    answer: oddIndex,
    hints: ['Nhìn kỹ từng chữ, so sánh với nhau.', 'Chữ khác có thể có thêm dấu hoặc hình hơi khác.'],
    explanation: `Năm chữ là ${base}, chữ khác là ${odd}.`,
    rewardCoins: REWARD,
  });
});

// trace (15)
const traceLetters: [string, 1 | 2 | 3][] = [['I', 1], ['L', 1], ['T', 1], ['H', 1], ['E', 1], ['O', 2], ['C', 2], ['U', 2], ['V', 2], ['A', 2], ['X', 2], ['N', 2], ['M', 3], ['Ê', 3], ['Ô', 3]];
for (const [L, d] of traceLetters) {
  vi.push({
    id: vid(), subject: 'vietnamese', type: 'TRACE_LETTER', skillId: 'vi.trace', difficulty: d,
    prompt: `Tô chữ ${L}`,
    voicePrompt: `Bé dùng ngón tay tô theo chữ ${viLetter(L).spoken} nhé!`,
    assetIds: [`letter:${L}`],
    payload: { letter: L },
    answer: { minCoverage: 0.6 },
    hints: ['Đặt ngón tay lên chữ và tô từ từ.', 'Tô kín cả chữ, đừng lo nếu lem ra ngoài một chút.'],
    explanation: `Bé đã tô chữ ${L}, đọc là ${viLetter(L).spoken}.`,
    rewardCoins: REWARD,
  });
}

// build syllable (10)
for (const s of SYLLABLES.slice(0, 10)) {
  const onsets = shuffle([s.onset, ...shuffle(ONSET_POOL.filter((o) => o !== s.onset)).slice(0, 2)]);
  const rhymes = shuffle([s.rhyme, ...shuffle(RHYME_POOL.filter((r) => r !== s.rhyme)).slice(0, 2)]);
  // "heo" is the southern word for the pig; the northern one (lợn) is built below
  const region = s.word === 'heo' ? 'south' : undefined;
  const name = objectName(s.objectId, region);
  vi.push({
    id: vid(), subject: 'vietnamese', type: 'BUILD_SYLLABLE', skillId: 'vi.syllable', difficulty: s.word.length >= 3 ? 3 : 2,
    prompt: 'Ghép thành tiếng',
    voicePrompt: `Đây là ${name}. Bé ghép các chữ để thành tiếng "${s.word}" nhé!`,
    assetIds: [`object:${s.objectId}`],
    payload: { objectId: s.objectId, target: s.word, onsets, rhymes },
    answer: { onset: s.onset, rhyme: s.rhyme },
    hints: [`Đọc to "${s.word}" từ từ.`, `Chữ đầu là "${s.onset}", phần còn lại là "${s.rhyme}".`],
    explanation: `${s.onset} + ${s.rhyme} = ${s.word}.`,
    rewardCoins: REWARD,
    ...(region && { region }),
  });
}

// missing letter (5)
const missing: [string, number, string[]][] = [['xe', 0, ['x', 's', 't']], ['hoa', 1, ['o', 'ô', 'ơ']], ['mèo', 0, ['m', 'n', 'l']], ['voi', 2, ['i', 'y', 'u']], ['sao', 1, ['a', 'ă', 'â']]];
const objFor: Record<string, string> = { xe: 'car', hoa: 'flower', 'mèo': 'cat', voi: 'elephant', sao: 'star' };
for (const [word, idx, opts] of missing) {
  const ch = [...word][idx];
  vi.push({
    id: vid(), subject: 'vietnamese', type: 'MISSING_LETTER', skillId: 'vi.missing', difficulty: 3,
    prompt: 'Chữ nào còn thiếu?',
    voicePrompt: `Đây là ${objectName(objFor[word])}. Bé chọn chữ còn thiếu trong tiếng "${word}" nhé!`,
    assetIds: [`object:${objFor[word]}`],
    payload: { objectId: objFor[word], word, missingIndex: idx, options: shuffle(opts) },
    answer: ch,
    hints: [`Đọc to "${word}" và nghe từng âm.`, `Chữ còn thiếu là chữ thứ ${idx + 1} của tiếng này.`],
    explanation: `Tiếng "${word}" có chữ "${ch}" ở vị trí thứ ${idx + 1}.`,
    rewardCoins: REWARD,
  });
}


// ---------- EXTRA: harder questions for 5–6 year olds ----------
// Written after the base banks above so that their random draws (and so their questions) do not change; they go in their own files.
const mathX: Question[] = [];
const viX: Question[] = [];

// numbers up to 19, written as sums with one 'x' to find; read left to right, never below 0 or above 19
const MAX_N = 19;
const xs = seq('mx');
const eqKey = (t: EquationToken[]) => t.join(' ');
const say = (t: EquationToken): string => (t === '+' ? 'cộng' : t === '-' ? 'trừ' : t === '=' ? 'bằng' : t === 'x' ? 'ích xì' : numberWord(t));
function makeEquation(operands: 2 | 3): { tokens: EquationToken[]; answer: number; ops: ('+' | '-')[]; nums: number[]; result: number; unknown: number } | null {
  const ops = Array.from({ length: operands - 1 }, () => (rnd() < 0.5 ? '+' : '-') as '+' | '-');
  const nums: number[] = [1 + Math.floor(rnd() * (operands === 2 ? 18 : 9))];
  let value = nums[0];
  for (const op of ops) {
    const n = 1 + Math.floor(rnd() * (operands === 2 ? 18 : 9));
    value = op === '+' ? value + n : value - n;
    if (value < 0 || value > MAX_N) return null;
    nums.push(n);
  }
  if (value === 0) return null;
  const unknown = Math.floor(rnd() * (operands + 1)); // 0..operands-1 = an operand, operands = the result
  const parts: EquationToken[] = [];
  nums.forEach((n, i) => { if (i > 0) parts.push(ops[i - 1]); parts.push(unknown === i ? 'x' : n); });
  const result: EquationToken = unknown === operands ? 'x' : value;
  const tokens: EquationToken[] = rnd() < 0.25 ? [result, '=', ...parts] : [...parts, '=', result];
  return { tokens, answer: unknown === operands ? value : nums[unknown], ops, nums, result: value, unknown };
}
function hintFor(e: NonNullable<ReturnType<typeof makeEquation>>): string[] {
  const { ops, nums, result, unknown, answer } = e;
  if (nums.length === 2) {
    const [a, b] = nums;
    const op = ops[0];
    if (unknown === 2) return [`Tính ${a} ${op === '+' ? 'cộng' : 'trừ'} ${b} trước.`, `${a} ${op === '+' ? 'cộng' : 'trừ'} ${b} bằng ${answer}.`];
    if (op === '+') return [`Số cần tìm cộng với ${unknown === 0 ? b : a} để được ${result}.`, `Lấy ${result} trừ ${unknown === 0 ? b : a} sẽ ra số cần tìm.`];
    if (unknown === 0) return [`Số cần tìm trừ ${b} thì còn ${result}.`, `Lấy ${result} cộng ${b} sẽ ra số cần tìm.`];
    return [`${a} trừ số cần tìm thì còn ${result}.`, `Lấy ${a} trừ ${result} sẽ ra số cần tìm.`];
  }
  return ['Làm từng phép tính một, từ trái sang phải.', unknown === 3 ? 'Tính hai số đầu trước, rồi tính tiếp với số còn lại.' : 'Thử từng số trong các đáp án, xem số nào làm phép tính đúng.'];
}
const seenEq = new Set<string>();
for (const [operands, skillId, want] of [[2, 'math.equation', 60], [3, 'math.equation3', 40]] as const) {
  let made = 0;
  while (made < want) {
    const e = makeEquation(operands);
    if (!e || seenEq.has(eqKey(e.tokens))) continue;
    seenEq.add(eqKey(e.tokens));
    const written = e.tokens.map((t) => (t === '-' ? '−' : t)).join(' ');
    const spoken = e.tokens.map(say).join(' ');
    mathX.push({
      id: xs(), subject: 'math', type: 'EQUATION', skillId, difficulty: 3,
      prompt: written,
      voicePrompt: `Bé tìm số ích xì còn thiếu nhé! ${spoken.charAt(0).toUpperCase()}${spoken.slice(1)}.`,
      assetIds: [],
      payload: { tokens: e.tokens, options: numOptions(e.answer, 0, MAX_N, 4) },
      answer: e.answer,
      hints: hintFor(e),
      explanation: `Số x là ${e.answer}. ${e.tokens.map((t) => (t === 'x' ? e.answer : t === '-' ? '−' : t)).join(' ')}.`,
      rewardCoins: REWARD,
    });
    made++;
  }
}

// two unknowns, x and y, in a sum of three numbers: the child fills both boxes from a list of numbers (any pair that works)
const MAX_FILL = 30;
const seenFill = new Set<string>();
let madeFill = 0;
while (madeFill < MAX_FILL) {
  const ops = Array.from({ length: 2 }, () => (rnd() < 0.7 ? '+' : '-') as '+' | '-');
  const nums = [1 + Math.floor(rnd() * 9), 1 + Math.floor(rnd() * 9), 1 + Math.floor(rnd() * 9)];
  let value = nums[0];
  ops.forEach((op, i) => { value = op === '+' ? value + nums[i + 1] : value - nums[i + 1]; });
  if (value < 1 || value > MAX_N) continue;
  const slots = shuffle([0, 1, 2]).slice(0, 2).sort((a, b) => a - b); // which two numbers are hidden
  const parts: EquationToken[] = [];
  nums.forEach((n, i) => { if (i > 0) parts.push(ops[i - 1]); parts.push(i === slots[0] ? 'x' : i === slots[1] ? 'y' : n); });
  const tokens: EquationToken[] = rnd() < 0.25 ? [value, '=', ...parts] : [...parts, '=', value];
  if (seenFill.has(eqKey(tokens))) continue;
  const x = nums[slots[0]];
  const y = nums[slots[1]];
  // the list: the two right numbers plus other numbers, 7 tiles, in order
  const pool = new Set<number>([x, y]);
  while (pool.size < 7) pool.add(Math.floor(rnd() * 10));
  const options = [...pool].sort((a, b) => a - b);
  seenFill.add(eqKey(tokens));
  const written = tokens.map((t) => (t === '-' ? '−' : t)).join(' ');
  const spoken = tokens.map((t) => (t === 'y' ? 'i dài' : say(t))).join(' ');
  mathX.push({
    id: xs(), subject: 'math', type: 'EQUATION_FILL', skillId: 'math.equation2x', difficulty: 3,
    prompt: written,
    voicePrompt: `Bé chọn hai số điền vào ô ích xì và ô i dài nhé! ${spoken.charAt(0).toUpperCase()}${spoken.slice(1)}.`,
    assetIds: [],
    payload: { tokens, options },
    answer: { x, y },
    hints: ['Làm phép tính với các số đã biết trước.', 'Thử từng số trong hàng bên dưới, xem hai số nào làm phép tính đúng.'],
    explanation: `Ví dụ ${tokens.map((t) => (t === 'x' ? x : t === 'y' ? y : t === '-' ? '−' : t)).join(' ')}.`,
    rewardCoins: REWARD,
  });
  madeFill++;
}

// digraphs (chữ ghép): two letters that make one sound
const DIGRAPH_SAY: Record<string, string> = { ch: 'chờ', kh: 'khờ', th: 'thờ', nh: 'nhờ', tr: 'trờ', ng: 'ngờ', gi: 'giờ', ph: 'phờ' };
// the south says "tr" like "ch", so the two are never shown side by side
const clash = (a: string, b: string) => (a === 'ch' && b === 'tr') || (a === 'tr' && b === 'ch');
const digraphOptions = (target: string): string[] => {
  const ds = shuffle(Object.keys(DIGRAPH_SAY).filter((d) => d !== target && !clash(d, target)));
  const picked: string[] = [];
  for (const d of ds) if (picked.length < 2 && !picked.some((p) => clash(p, d))) picked.push(d);
  return shuffle([target, ...picked]);
};
const textOpt = (d: string): Option => ({ id: `D:${d}`, item: { kind: 'text', value: d } });
const dx = seq('vx');
const DIGRAPH_WORDS: [string, string, string][] = [
  ['ch', 'dog', 'chó'], ['ch', 'bird', 'chim'], ['ch', 'lemon', 'chanh'], ['ch', 'banana', 'chuối'],
  ['kh', 'monkey', 'khỉ'], ['th', 'rabbit', 'thỏ'], ['th', 'yacht', 'thuyền'],
  ['nh', 'grape', 'nho'], ['nh', 'house', 'nhà'], ['tr', 'egg', 'trứng'], ['tr', 'drum', 'trống'], ['ng', 'rocking-horse', 'ngựa'],
];
for (const [d, objectId, word] of DIGRAPH_WORDS) {
  viX.push({
    id: dx(), subject: 'vietnamese', type: 'SELECT_ANSWER', skillId: 'vi.digraph', difficulty: 3,
    prompt: 'Từ này bắt đầu bằng chữ ghép nào?',
    voicePrompt: `Đây là ${word}. Từ ${word} bắt đầu bằng chữ ghép nào?`,
    assetIds: [`object:${objectId}`],
    payload: { stimulus: { kind: 'object', value: objectId }, options: digraphOptions(d).map(textOpt) },
    answer: `D:${d}`,
    hints: [`Đọc to "${word}" và nghe âm đầu tiên.`, `Âm đầu của "${word}" đọc là "${DIGRAPH_SAY[d]}", viết bằng hai chữ cái.`],
    explanation: `"${word}" bắt đầu bằng chữ ghép ${d}, đọc là ${DIGRAPH_SAY[d]}.`,
    rewardCoins: REWARD,
  });
}
for (const d of Object.keys(DIGRAPH_SAY)) {
  viX.push({
    id: dx(), subject: 'vietnamese', type: 'SELECT_ANSWER', skillId: 'vi.digraph', difficulty: 3,
    prompt: 'Nghe và chọn chữ ghép',
    voicePrompt: `Bé hãy chọn chữ ghép ${DIGRAPH_SAY[d]}.`,
    assetIds: [],
    payload: { options: digraphOptions(d).map(textOpt) },
    answer: `D:${d}`,
    hints: ['Nghe lại thật kỹ nhé.', 'Chữ ghép được viết bằng hai chữ cái đứng cạnh nhau.'],
    explanation: `Chữ ghép ${d} đọc là ${DIGRAPH_SAY[d]}.`,
    rewardCoins: REWARD,
  });
}

// build words that start with a digraph: onset (the digraph) + rhyme
const DIGRAPH_ONSETS = ['ch', 'kh', 'th', 'nh', 'tr', 'ng', 'gi', 'ph', 'b', 'm', 'v', 'h', 's', 'c', 'l', 'd'];
const DIGRAPH_RHYMES = ['im', 'anh', 'uối', 'uyền', 'à', 'ứng', 'ống', 'ựa', 'o', 'ỏ', 'ó', 'ợn', 'oi', 'ao', 'ây', 'ôi'];
const BUILD_DIGRAPH: { word: string; onset: string; rhyme: string; objectId: string; region?: 'north' }[] = [
  { word: 'chim', onset: 'ch', rhyme: 'im', objectId: 'bird' }, { word: 'chanh', onset: 'ch', rhyme: 'anh', objectId: 'lemon' },
  { word: 'chuối', onset: 'ch', rhyme: 'uối', objectId: 'banana' }, { word: 'thuyền', onset: 'th', rhyme: 'uyền', objectId: 'yacht' },
  { word: 'nhà', onset: 'nh', rhyme: 'à', objectId: 'house' }, { word: 'trứng', onset: 'tr', rhyme: 'ứng', objectId: 'egg' },
  { word: 'trống', onset: 'tr', rhyme: 'ống', objectId: 'drum' }, { word: 'ngựa', onset: 'ng', rhyme: 'ựa', objectId: 'rocking-horse' },
  { word: 'nho', onset: 'nh', rhyme: 'o', objectId: 'grape' },
  // the northern word for the pig; its southern twin ("heo") is in the base bank
  { word: 'lợn', onset: 'l', rhyme: 'ợn', objectId: 'pig', region: 'north' },
];
const buildOnsets = (s: { onset: string }) => {
  const picked: string[] = [];
  for (const o of shuffle(DIGRAPH_ONSETS.filter((x) => x !== s.onset && !clash(x, s.onset)))) if (picked.length < 2 && !picked.some((p) => clash(p, o))) picked.push(o);
  return shuffle([s.onset, ...picked]);
};
for (const s of BUILD_DIGRAPH) {
  const rhymes = shuffle([s.rhyme, ...shuffle(DIGRAPH_RHYMES.filter((r) => r !== s.rhyme)).slice(0, 2)]);
  const name = objectName(s.objectId, s.region);
  viX.push({
    id: dx(), subject: 'vietnamese', type: 'BUILD_SYLLABLE', skillId: 'vi.digraph.build', difficulty: 3,
    prompt: 'Ghép thành tiếng',
    voicePrompt: `Đây là ${name}. Bé ghép các chữ để thành tiếng "${s.word}" nhé!`,
    assetIds: [`object:${s.objectId}`],
    payload: { objectId: s.objectId, target: s.word, onsets: buildOnsets(s), rhymes },
    answer: { onset: s.onset, rhyme: s.rhyme },
    hints: [`Đọc to "${s.word}" từ từ.`, `Phần đầu là "${s.onset}", phần còn lại là "${s.rhyme}".`],
    explanation: `${s.onset} + ${s.rhyme} = ${s.word}.`,
    rewardCoins: REWARD,
    ...(s.region && { region: s.region }),
  });
}

// ---------- write ----------
const out = (name: string, qs: Question[]) => {
  const file = resolve(ROOT, 'src/data', name);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(nfc(qs), null, 2) + '\n');
  console.log(`${name}: ${qs.length} questions`);
};
out('math_100.json', math);
out('vietnamese_100.json', vi);
out('math_extra.json', mathX);
out('vietnamese_extra.json', viX);

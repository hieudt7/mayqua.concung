// Per-game description of which parts of each CraftPix preview SVG are static scene vs dynamic content.
// Paths are raw child indices from the <svg> root (defs/style count as children). `prune: { group: [keep…] }` removes
// every other child of that group; `groups` records design-space boxes; `templates` exports standalone parts.
const ALPHA = 'docs/craftpix-net-370419-free-alphabet-vector-asset-kit-for-education-games/Mini_Game/SVG/Mini-game preview';
const MATH = 'docs/craftpix-net-454346-free-kids-math-game-ui-kit-numbers-counting/Mini Game/SVG/2_Mini-game preview';
const range = (a, b) => Array.from({ length: b - a + 1 }, (_, i) => a + i);
const paths = (prefix, a, b) => range(a, b).map((i) => `${prefix}.${i}`);

export const MANIFEST = {
  // ───────── alphabet kit ─────────
  'match-letters': {
    src: `${ALPHA}2.svg`,
    mascot: '1.1.24',
    prune: { '1.1': range(0, 11) },
    groups: { tilesTop: paths('1.1', 0, 5), tilesBottom: paths('1.1', 6, 11), lettersDesign: paths('1.1', 12, 17), picsDesign: paths('1.1', 18, 23) },
  },
  'find-letter': {
    src: `${ALPHA}3.svg`,
    mascot: '2.18',
    prune: { '2': [0, 2] },
    anchors: { board: '2.2', card: '2.1.1', cardLetter: '2.1.2' },
    groups: { pics: paths('2', 3, 17) },
    templates: { card: '2.1.1' },
  },
  'build-word': {
    src: `${ALPHA}4.svg`,
    mascot: '2.10',
    prune: { '2': [0, 2, 9, 11, 12], '2.2': [1] },
    anchors: { card: '2.2.1', picture: '2.3', label: '2.2.0', keysAll: '2.1' },
    groups: { slots: paths('2', 4, 8), keys: paths('2.1', 0, 25) },
    templates: { slot: '2.4', key: '2.1.0' },
  },
  'trace-letter': {
    src: `${ALPHA}5.svg`,
    mascot: '2.4',
    remove: ['2.0', '2.2'],
    anchors: { board: '2.1', guide: '2.2' },
    groups: { keys: paths('2.0', 0, 25) },
    templates: { key: '2.0.0.0', btnPlay: '2.3.0', btnNext: '2.3.1', btnBack: '2.3.2', btnHome: '2.3.3', btnReplay: '2.3.4' },
  },
  'missing-letter': {
    src: `${ALPHA}6.svg`,
    mascot: '2.10',
    prune: { '2': [0, 2, 3, 11], '2.2': [0] },
    anchors: { pictureCard: '2.2.0', pill: '2.3' },
    groups: { keys: paths('2.1', 0, 25), letters: paths('2', 4, 8), underscore: ['2.9'] },
    templates: { key: '2.1.0.0', blank: '2.9' },
  },
  // ───────── math kit ─────────
  count: {
    src: `${MATH}2.svg`,
    mascot: '1.18',
    prune: { '1': [0, 2, 3, 4, 5, 6, 7] },
    anchors: { tray: '1.2', slot: '1.7' },
    groups: { options: paths('1', 3, 6), optionNums: paths('1', 9, 12), objects: paths('1', 13, 17), slotNum: ['1.8'] },
  },
  compare: {
    src: `${MATH}3.svg`,
    mascot: '1.11',
    prune: { '1': [0, 1, 4, 5, 6, 10] },
    anchors: { board: '1.1', slot: '1.10' },
    groups: { options: paths('1', 4, 6), numLeft: ['1.3'], numRight: ['1.2'], signs: ['1.8', '1.7', '1.9'] },
    templates: { signLt: '1.8', signEq: '1.7', signGt: '1.9' },
  },
  add: {
    src: `${MATH}4.svg`,
    mascot: '2.13',
    prune: { '2': [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] },
    anchors: { board: '2.5', equals: '2.6', result: '2.10' },
    groups: { options: paths('2', 7, 9), optionNums: ['2.12', '2.11', '2.24'], objA: paths('2', 14, 18), objB: paths('2', 19, 23) },
  },
  sub: {
    src: `${MATH}5.svg`,
    // no mascot in this design; 3.11 is the group of five ducks
    prune: { '3': [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10] },
    anchors: { board: '3.1', equals: '3.2', result: '3.17', minus: '3.10' },
    groups: { options: paths('3', 3, 5), optionNums: ['3.15', '3.18', '3.16'], objA: ['3.11'], objB: paths('3', 12, 14) },
  },
  memory: {
    src: `${MATH}6.svg`,
    prune: { '1': [0, 1, 11] },
    anchors: { panel: '1.11' },
    groups: { cards: paths('1', 2, 10), drums: paths('1', 12, 15) },
    templates: { cardBack: '1.2', cardFace: '1.5' },
  },
};

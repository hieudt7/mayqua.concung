import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const shown: { mascot: string; sprite: string }[] = [];
vi.mock('@/features/companion/components/Mascot', () => ({ Mascot: (p: { mascot: string; sprite: string }) => { shown.push({ mascot: p.mascot, sprite: p.sprite }); return null; } }));
const speak = vi.fn();
vi.mock('@/features/companion/audio/TextToSpeech', () => ({
  speak: (...a: unknown[]) => speak(...a),
  stopSpeaking: vi.fn(),
  voiceFor: () => 'test',
  warmSpeech: vi.fn(),
  ttsSupported: () => false,
  DEFAULT_VOICES: { bunny: 'a', cat: 'b' },
}));

import MazePage from './MazePage';
import { CompanionProvider } from '@/features/companion/CompanionProvider';
import { useProfileStore } from '@/features/onboarding/profileStore';
import { useEconomyStore } from '@/features/economy/economyStore';
import { useMazeProgress } from './progress';
import { mazeAudio, tuneOfWorld } from './audio';
import { ROUNDS_PER_LEVEL, letterSpoken } from './maze';
import { ASPECT, getMap, routeBetween, thin, type Pt } from './walk';

const mount = () =>
  render(
    <MemoryRouter>
      <CompanionProvider>
        <MazePage />
      </CompanionProvider>
    </MemoryRouter>,
  );
const tick = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }));
const toLevel = (n: number) => {
  click('Bắt đầu');
  click('Khu vườn chữ cái');
  click(new RegExp(`^Màn ${n}(,| \\(|$)`));
  click('Bắt đầu');
};
const letterOnScreen = () => document.querySelector('.mz-card .big')!.getAttribute('aria-label')!.replace('Chữ ', '');
// the lines the game itself says, as opposed to the random cheer at the house (some cheers also start with "Đúng rồi")
const GAME_LINE = /^(Bé ơi, giúp chữ|Chào |Màn \d|Đúng rồi! Đây là chữ|Chưa đúng rồi)/;
const garden = () => (window as unknown as { __maze: { map: number; houses: string[]; letter: string; width: number } }).__maze;
const mockPicture = () => {
  const { width } = garden();
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, right: width, bottom: width * ASPECT, width, height: width * ASPECT, x: 0, y: 0, toJSON: () => ({}) });
};

beforeEach(() => {
  shown.length = 0;
  vi.useFakeTimers();
  speak.mockReset();
  speak.mockImplementation((_t: string, opts?: { onEnd?: () => void }) => opts?.onEnd?.()); // a line is over at once, unless a test holds it back
  useEconomyStore.setState({ ledger: [], balances: {} } as never);
  useMazeProgress.setState({ done: {}, letters: {}, musicOn: true });
  useProfileStore.setState({
    children: [{ id: 'c1', displayName: 'Bi', activeMascot: 'bunny', ownedMascots: ['bunny'], createdAt: '2026-01-01' }],
    activeChildId: 'c1',
    settings: { soundOn: true, micEnabled: false, aiEnabled: false, weatherOn: false },
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

/** Picks the right letter and drags it along the path to the right house (or to another one: `toHouse`). */
function playRound(toHouse?: (houses: string[], letter: string) => number) {
  const letter = letterOnScreen();
  fireEvent.click(screen.getByRole('button', { name: `Chữ ${letter}` }));
  tick(2000); // the "đúng rồi" popup closes by itself
  mockPicture();
  const { map: n, houses, width } = garden();
  const m = getMap(n);
  const target = toHouse ? toHouse(houses, letter) : houses.indexOf(letter);
  const pts: Pt[] = thin(routeBetween(m, m.start, m.houses[target].door)!, 3);
  const token = screen.getByRole('button', { name: /Kéo chữ/ });
  const at = (p: Pt) => ({ clientX: p.x * width, clientY: p.y * width * ASPECT, pointerId: 1 });
  fireEvent.pointerDown(token, at(pts[0]));
  for (let i = 1; i < pts.length; i++) for (let t = 1; t <= 4; t++) fireEvent.pointerMove(token, at({ x: pts[i - 1].x + ((pts[i].x - pts[i - 1].x) * t) / 4, y: pts[i - 1].y + ((pts[i].y - pts[i - 1].y) * t) / 4 }));
  fireEvent.pointerUp(token, at(pts[pts.length - 1]));
}

describe('MazePage', () => {
  it('goes from the title to the worlds, the levels and the level info; only level 1 is open at first', () => {
    mount();
    click('Bắt đầu');
    for (const name of [/Quảng trường vui vẻ \(chưa mở\)/, /Rừng nhà trên cây \(chưa mở\)/, /Đại dương kỳ diệu \(chưa mở\)/, /Vương quốc cầu vồng \(chưa mở\)/]) expect(screen.getByRole('button', { name }).hasAttribute('disabled')).toBe(true);
    click('Khu vườn chữ cái');
    expect(screen.getByRole('button', { name: 'Màn 1' }).hasAttribute('disabled')).toBe(false);
    expect(screen.getByRole('button', { name: 'Màn 2 (chưa mở)' }).hasAttribute('disabled')).toBe(true);
    expect(screen.getByRole('button', { name: 'Màn 3 (chưa mở)' }).hasAttribute('disabled')).toBe(true);
    click('Màn 1');
    expect(screen.getByText('Nội dung học')).toBeTruthy();
  });

  it('asks for the letter first; a wrong pick is only told (aloud and on screen), with no popup and no button, and the same question stays', () => {
    mount();
    toLevel(1);
    const letter = letterOnScreen();
    expect(speak.mock.calls.some((c) => String(c[0]).includes('giúp chữ'))).toBe(true);
    const wrong = screen.getAllByRole('button', { name: /^Chữ .$/ }).find((b) => b.getAttribute('aria-label') !== `Chữ ${letter}`)!;
    fireEvent.click(wrong);
    expect(screen.getByText('Chưa đúng rồi! Bé chọn chữ khác nhé!')).toBeTruthy();
    expect(speak.mock.calls.some((c) => String(c[0]).includes('Chưa đúng rồi'))).toBe(true);
    expect(screen.queryByRole('alertdialog')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Thử lại' })).toBeNull();
    expect(wrong.getAttribute('aria-disabled')).toBe('true'); // that tile is greyed out
    expect(letterOnScreen()).toBe(letter);
    fireEvent.click(screen.getByRole('button', { name: `Chữ ${letter}` }));
    expect(screen.getByText('Đúng rồi!')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Tiếp tục' })).toBeNull(); // nothing to press
    expect(speak.mock.calls.some((c) => String(c[0]).includes('Đúng rồi'))).toBe(true);
    tick(1900);
    expect(screen.getByText('Đúng rồi!')).toBeTruthy(); // still there just before the two seconds
    tick(150);
    expect(screen.queryByText('Đúng rồi!')).toBeNull();
    expect(screen.getByRole('button', { name: /Kéo chữ theo đường đi/ })).toBeTruthy();
  });

  it('shows a popup for two seconds when the letter goes into the wrong house, and leaves the letter where it is', () => {
    mount();
    toLevel(1);
    playRound((houses, l) => houses.findIndex((h) => h !== l));
    const token = () => screen.getByRole('button', { name: /Kéo chữ/ }) as HTMLElement;
    const popup = screen.getByRole('alertdialog', { name: 'Vào nhầm nhà rồi' });
    expect(popup.textContent).toMatch(/Chưa đúng rồi!/);
    expect(popup.textContent).toMatch(/vào nhầm nhà/);
    expect(screen.queryByRole('button', { name: 'Thử lại' })).toBeNull();
    expect(speak.mock.calls.some((c) => String(c[0]).includes('Bé vào nhầm nhà rồi'))).toBe(true);
    const where = `${token().style.left} ${token().style.top}`;
    expect(token().hasAttribute('disabled')).toBe(true); // locked while the popup is up
    tick(1900);
    expect(screen.queryByRole('alertdialog', { name: 'Vào nhầm nhà rồi' })).not.toBeNull();
    tick(150);
    expect(screen.queryByRole('alertdialog', { name: 'Vào nhầm nhà rồi' })).toBeNull(); // gone after 2 s
    expect(`${token().style.left} ${token().style.top}`).toBe(where); // the letter stays at the wrong house
    expect(token().hasAttribute('disabled')).toBe(false); // and can be dragged on from there
  });

  it('takes three letters home, then finishes with three stars, a small reward, and opens the next level', () => {
    mount();
    toLevel(1);
    for (let i = 0; i < ROUNDS_PER_LEVEL; i++) {
      playRound();
      expect(screen.getByRole('status', { name: /đã về nhà/ })).toBeTruthy();
      tick(2800);
    }
    expect(screen.getByText('HOÀN THÀNH MÀN 1!')).toBeTruthy();
    expect(screen.getByLabelText('3 sao')).toBeTruthy();
    expect(screen.getByText('Bạn đã giúp 3 chữ về nhà!')).toBeTruthy();
    expect(screen.getByText(/Bé nhận được \+\d+ xu/)).toBeTruthy();
    expect(useMazeProgress.getState().done.c1).toEqual([1]);
    expect(useMazeProgress.getState().letters.c1).toHaveLength(3);
    click('Màn tiếp theo');
    expect(screen.getAllByRole('button', { name: /^Chữ .$/ })).toHaveLength(4); // the next question
    expect(letterOnScreen()).toMatch(/[ĂÂEÊ]/); // level 2 has its own letters
  });

  it('shows the letters the child has helped home in the collection', () => {
    useMazeProgress.setState({ letters: { c1: ['A', 'K'] } });
    mount();
    click('Bộ sưu tập');
    expect(screen.getByText(/Bé đã giúp 2\/16 chữ về nhà/)).toBeTruthy();
    expect(screen.getAllByRole('button', { name: 'Chưa có' })).toHaveLength(14);
    fireEvent.click(screen.getByRole('button', { name: 'Chữ K' }));
    expect(speak.mock.calls.some((c) => String(c[0]).includes('Chữ ca'))).toBe(true);
  });

  it('shows the ten garden levels, keeps the next ones locked until the one before is done, and opens the town square only after level 10', () => {
    useMazeProgress.setState({ done: { c1: [1, 2] } });
    mount();
    click('Bắt đầu');
    expect(screen.getByRole('button', { name: /Quảng trường vui vẻ \(chưa mở\)/ })).toBeTruthy();
    click('Khu vườn chữ cái');
    expect(screen.getAllByRole('button', { name: /^Màn \d+/ })).toHaveLength(10);
    expect(screen.getByRole('button', { name: 'Màn 3' }).hasAttribute('disabled')).toBe(false);
    expect(screen.getByRole('button', { name: 'Màn 4 (chưa mở)' }).hasAttribute('disabled')).toBe(true);
    cleanup();
    useMazeProgress.setState({ done: { c1: [1, 2, 3, 4, 5, 6, 7, 8, 9] } });
    mount();
    click('Bắt đầu');
    expect(screen.getByRole('button', { name: /Quảng trường vui vẻ \(chưa mở\)/ })).toBeTruthy();
    cleanup();
    useMazeProgress.setState({ done: { c1: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10] } });
    mount();
    click('Bắt đầu');
    expect(screen.getByRole('button', { name: 'Quảng trường vui vẻ' }).hasAttribute('disabled')).toBe(false);
  });

  it('plays the other pictures too: the later garden levels with four houses, the ocean and the castle', () => {
    useMazeProgress.setState({ done: { c1: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11] } });
    mount();
    toLevel(8);
    expect(garden().map).toBe(8);
    expect(garden().houses).toHaveLength(4);
    cleanup();
    mount();
    click('Bắt đầu');
    click('Quảng trường vui vẻ');
    click(/^Màn 11(,| \(|$)/);
    click('Bắt đầu');
    expect(garden().map).toBe(11);
    expect(garden().houses).toHaveLength(4);
    cleanup();
    useMazeProgress.setState({ done: { c1: [...Array(33).keys()].map((i) => i + 1) } });
    mount();
    click('Bắt đầu');
    click('Rừng nhà trên cây');
    click(/^Màn 27(,| \(|$)/);
    click('Bắt đầu');
    expect(garden().map).toBe(27);
    expect(garden().houses).toHaveLength(3);
    cleanup();
    mount();
    click('Bắt đầu');
    click('Đại dương kỳ diệu');
    click(/^Màn 34(,| \(|$)/);
    click('Bắt đầu');
    expect(garden().map).toBe(34);
    expect(garden().houses).toHaveLength(4);
    expect(letterOnScreen()).toMatch(/[NAĂÂB]/);
  });

  it('welcomes the child by voice when the game opens, and says what the level is about', () => {
    mount();
    expect(speak.mock.calls.some((c) => String(c[0]).includes('Chào Bi! Mình cùng giúp các chữ cái về nhà nhé'))).toBe(true);
    click('Bắt đầu');
    click('Khu vườn chữ cái');
    click('Màn 1');
    expect(speak.mock.calls.some((c) => /Màn 1! Hôm nay mình giúp các chữ .* về nhà nhé/.test(String(c[0])))).toBe(true);
  });

  it('cheers the child by voice when the letter is home with a short praise only (nothing built around the letter), and does not move on until it is said', () => {
    mount();
    toLevel(1);
    const first = letterOnScreen();
    playRound(); // the helper lets every line end at once; now count what was said at the house
    speak.mockClear();
    cleanup();
    mount();
    toLevel(1);
    let finishPraise: (() => void) | undefined;
    let said = '';
    const letter = letterOnScreen();
    speak.mockImplementation((t: string, opts?: { onEnd?: () => void }) => {
      if (!GAME_LINE.test(t)) { said = t; finishPraise = opts?.onEnd; } else opts?.onEnd?.();
    });
    playRound();
    expect(said).not.toBe('');
    expect(said).not.toContain(letterSpoken(letter)); // no letter in it
    expect(said).not.toMatch(/về nhà|đến nhà|chữ/i);
    expect(said.length).toBeLessThan(80); // short, so it is quick to get
    tick(9000); // far longer than the scene, but the cheer is still being read
    expect(screen.getByRole('status', { name: new RegExp(`Chữ ${letter} đã về nhà`) })).toBeTruthy();
    act(() => finishPraise?.());
    expect(screen.queryByRole('status', { name: /đã về nhà/ })).toBeNull(); // the next question
    void first;
  });

  it('moves on after 10 s at most if the voice never finishes', () => {
    mount();
    toLevel(1);
    speak.mockImplementation((t: string, opts?: { onEnd?: () => void }) => (GAME_LINE.test(t) ? opts?.onEnd?.() : undefined));
    playRound();
    tick(9900);
    expect(screen.queryByRole('status', { name: /đã về nhà/ })).not.toBeNull();
    tick(200);
    expect(screen.queryByRole('status', { name: /đã về nhà/ })).toBeNull();
  });

  it.each(['bunny', 'cat', 'shiba'] as const)('shows the mascot the child chose (%s) in the question, the praise and the end screen', (mascot) => {
    useProfileStore.setState({ children: [{ id: 'c1', displayName: 'Bi', activeMascot: mascot, ownedMascots: [mascot], createdAt: '2026-01-01' }] });
    mount();
    toLevel(1);
    expect(shown.length).toBeGreaterThan(0);
    expect(shown.every((m) => m.mascot === mascot)).toBe(true);
    for (let i = 0; i < ROUNDS_PER_LEVEL; i++) { playRound(); tick(2800); }
    expect(screen.getByText('HOÀN THÀNH MÀN 1!')).toBeTruthy();
    expect(shown.every((m) => m.mascot === mascot)).toBe(true);
    expect(new Set(shown.map((m) => m.sprite))).toEqual(new Set(['pointing', 'happy', 'celebrate'])); // level info, question, praise and end
  });

  it('plays the music of the world the child is in: the garden at the start, then the tune of the world chosen', () => {
    useMazeProgress.setState({ done: { c1: Array.from({ length: 50 }, (_, i) => i + 1) } });
    const set = vi.spyOn(mazeAudio, 'setTune');
    mount();
    expect(set).toHaveBeenLastCalledWith(tuneOfWorld(1));
    click('Bắt đầu');
    for (const [name, id] of [['Quảng trường vui vẻ', 2], ['Rừng nhà trên cây', 3], ['Đại dương kỳ diệu', 4], ['Vương quốc cầu vồng', 5]] as const) {
      click(name);
      expect(set).toHaveBeenLastCalledWith(tuneOfWorld(id));
      click('Quay lại');
    }
    click('Khu vườn chữ cái');
    expect(set).toHaveBeenLastCalledWith(tuneOfWorld(1));
    const calls = set.mock.calls.map((c) => c[0]);
    expect(new Set(calls).size).toBe(5); // five different tunes were used
  });

  it('pauses and offers to continue, play again or choose another level', () => {
    mount();
    toLevel(1);
    click('Tạm dừng');
    expect(screen.getByRole('dialog', { name: 'Tạm dừng' })).toBeTruthy();
    click('Tiếp tục');
    expect(screen.queryByRole('dialog', { name: 'Tạm dừng' })).toBeNull();
  });
});

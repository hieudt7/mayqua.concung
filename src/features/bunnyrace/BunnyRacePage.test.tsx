import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/features/companion/components/Mascot', () => ({ Mascot: () => null }));
vi.mock('@/features/companion/audio/TextToSpeech', () => ({
  speak: vi.fn(),
  stopSpeaking: vi.fn(),
  voiceFor: () => 'test',
  warmSpeech: vi.fn(),
  ttsSupported: () => false,
  DEFAULT_VOICES: { bunny: 'a', cat: 'b' },
}));

import BunnyRacePage from './BunnyRacePage';
import { CompanionProvider } from '@/features/companion/CompanionProvider';
import { useProfileStore } from '@/features/onboarding/profileStore';
import { useEconomyStore } from '@/features/economy/economyStore';
import { ACCESSORIES, useRaceRewards } from './rewards';

const mount = () =>
  render(
    <MemoryRouter>
      <CompanionProvider>
        <BunnyRacePage />
      </CompanionProvider>
    </MemoryRouter>,
  );
const tick = (ms: number) => act(() => void vi.advanceTimersByTime(ms));
const card = () => document.querySelector('.br-card') as HTMLElement;
const startRaceNow = () => {
  fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu' }));
  fireEvent.click(screen.getByRole('button', { name: 'Xác nhận' }));
};
/** From the start line to the first question. */
const toFirstQuestion = () => { tick(900); tick(3200); };
const rightAnswer = () => card().querySelector('[data-target]') as HTMLElement;
const wrongAnswer = () => card().querySelector('button:not([data-target]):not(.snd):not([aria-label^="Vật"])') as HTMLElement;

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  useEconomyStore.setState({ ledger: [], balances: {} } as never);
  useRaceRewards.setState({ owned: {}, worn: {}, musicOn: true });
  useProfileStore.setState({
    children: [{ id: 'c1', displayName: 'Bi', activeMascot: 'bunny', ownedMascots: ['bunny'], createdAt: '2026-01-01' }],
    activeChildId: 'c1',
    settings: { soundOn: false, micEnabled: false, aiEnabled: false, weatherOn: false },
  });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('BunnyRacePage', () => {
  it('goes from the title to the age choice to the start line', () => {
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'Bắt đầu' }));
    expect(screen.getByRole('radiogroup', { name: 'Chọn độ tuổi' })).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: /5–6 tuổi/ }));
    fireEvent.click(screen.getByRole('button', { name: 'Xác nhận' }));
    expect(screen.getByRole('progressbar', { name: 'Tiến độ cuộc đua' }).getAttribute('aria-valuenow')).toBe('0');
  });

  it('asks the first question when the bunny reaches the first obstacle', () => {
    mount();
    startRaceNow();
    expect(document.querySelector('.br-ask')).toBeNull(); // still running
    toFirstQuestion();
    expect(screen.getByText('Câu 1 / 15')).toBeTruthy();
  });

  it('trips on a wrong answer and, once back on its feet, asks the same question again with a hint (no button to press)', () => {
    mount();
    startRaceNow();
    toFirstQuestion();
    const first = screen.getByRole('heading', { level: 1 }).textContent;
    fireEvent.click(wrongAnswer());
    expect(document.querySelector('.br-stumble')).not.toBeNull();
    expect(document.querySelector('.br-ask')).toBeNull();
    expect(screen.getByText(/chưa đúng/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Thử lại' })).toBeNull();
    tick(1500);
    expect(screen.getByText('Câu 1 / 15')).toBeTruthy();
    expect(screen.getByRole('heading', { level: 1 }).textContent).toBe(first);
    expect(screen.getByRole('note').textContent).toMatch(/💡/);
  });

  it('jumps on a right answer and runs on to question 2', () => {
    mount();
    startRaceNow();
    toFirstQuestion();
    fireEvent.click(rightAnswer());
    expect(document.querySelector('.br-hop')).not.toBeNull();
    expect(screen.getByText(/Đúng rồi/)).toBeTruthy();
    tick(1500);
    expect(document.querySelector('.br-hop')).toBeNull();
    tick(2600);
    expect(screen.getByText('Câu 2 / 15')).toBeTruthy();
  });

  it('finishes after 15 questions: always three stars, the coin reward, then a new accessory to claim', () => {
    mount();
    startRaceNow();
    toFirstQuestion();
    // one slip on the way: the stars do not change
    fireEvent.click(wrongAnswer());
    tick(1500);
    for (let i = 1; i <= 15; i++) {
      expect(screen.getByText(`Câu ${i} / 15`)).toBeTruthy();
      fireEvent.click(rightAnswer());
      tick(1500);
      if (i < 15) tick(2600);
    }
    expect(document.querySelector('.br-finishfade')).not.toBeNull(); // the finish line scene
    tick(3400);
    expect(screen.getByText('Về đích!')).toBeTruthy();
    expect(screen.getByLabelText('3 sao')).toBeTruthy();
    expect(screen.getByText('Đúng ngay lần đầu: 14/15 câu')).toBeTruthy();
    expect(screen.getByText(/Bé nhận được \+\d+ xu/)).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }));
    expect(screen.getByText('MỚI')).toBeTruthy();
    expect(useRaceRewards.getState().owned.c1).toHaveLength(1);
    expect(screen.queryByRole('button', { name: 'Chơi lại' })).toBeNull();
    fireEvent.click(screen.getByRole('button', { name: 'Nhận ngay' }));
    expect(screen.getByRole('button', { name: 'Chơi lại' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Chọn màn khác' })).toBeTruthy();
  });

  it('goes straight to the end buttons when the whole collection is already won', () => {
    useRaceRewards.setState({ owned: { c1: ACCESSORIES.map((a) => a.id) } });
    mount();
    startRaceNow();
    toFirstQuestion();
    for (let i = 1; i <= 15; i++) {
      fireEvent.click(rightAnswer());
      tick(1500);
      if (i < 15) tick(2600);
    }
    tick(3400);
    expect(screen.queryByRole('button', { name: 'Tiếp tục' })).toBeNull();
    expect(screen.getByRole('button', { name: 'Chơi lại' })).toBeTruthy();
  });

  it('shows the collection with what the child has won, and lets them put it on the bunny', () => {
    useRaceRewards.setState({ owned: { c1: ['cap-blue', 'crown'] }, worn: {} });
    mount();
    fireEvent.click(screen.getByRole('button', { name: 'Bộ sưu tập' }));
    expect(screen.getByText(`Bé có 2/${ACCESSORIES.length} món. Chạm vào món đồ để mặc cho thỏ!`)).toBeTruthy();
    expect(screen.getAllByRole('listitem', { name: 'Chưa có' })).toHaveLength(ACCESSORIES.length - 2);
    fireEvent.click(screen.getByRole('listitem', { name: 'Mũ thể thao xanh' }));
    expect(useRaceRewards.getState().worn.c1).toEqual({ head: 'cap-blue' });
    expect(document.querySelector('.br-dressed img.worn')).not.toBeNull();
    fireEvent.click(screen.getByRole('listitem', { name: 'Vương miện' })); // one head item at a time
    expect(useRaceRewards.getState().worn.c1).toEqual({ head: 'crown' });
    fireEvent.click(screen.getByRole('listitem', { name: 'Vương miện' })); // again: takes it off
    expect(useRaceRewards.getState().worn.c1).toEqual({});
  });
});

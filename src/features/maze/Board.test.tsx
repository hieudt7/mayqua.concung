import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Board } from './Board';
import { ASPECT, getMap, routeBetween, thin, type Pt } from './walk';

const W = 800;
const H = W * ASPECT;
const map = getMap(1);
const HOUSES = ['A', 'B', 'C'];

beforeEach(() => {
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockReturnValue({ left: 0, top: 0, right: W, bottom: H, width: W, height: H, x: 0, y: 0, toJSON: () => ({}) });
});
afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

const at = (p: Pt) => ({ clientX: p.x * W, clientY: p.y * H, pointerId: 1 });
const token = () => screen.getByRole('button', { name: /Kéo chữ/ });
/** Presses the letter on its start and drags it through the points, a little at a time, like a finger. */
function drag(points: Pt[], release = true) {
  fireEvent.pointerDown(token(), at(points[0]));
  for (let i = 1; i < points.length; i++) {
    for (let t = 1; t <= 6; t++) {
      const a = points[i - 1], b = points[i];
      fireEvent.pointerMove(token(), at({ x: a.x + ((b.x - a.x) * t) / 6, y: a.y + ((b.y - a.y) * t) / 6 }));
    }
  }
  if (release) fireEvent.pointerUp(token(), at(points[points.length - 1]));
}
const routeTo = (i: number) => thin(routeBetween(map, map.start, map.houses[i].door)!, 3);
const props = (over: Partial<Parameters<typeof Board>[0]> = {}) => ({ mapN: 1, houses: HOUSES, letter: 'B', width: W, hint: false, resetKey: 0, locked: false, onArrive: vi.fn(), ...over });
const pose = () => (token().querySelector('[role="img"]') as HTMLElement).style.backgroundImage;

describe('Board', () => {
  it('puts a plaque with its letter on every house and shows the letter to take home', () => {
    render(<Board {...props()} />);
    expect(screen.getAllByRole('img', { name: /^Nhà chữ/ }).map((h) => h.textContent)).toEqual(HOUSES);
    expect(token().getAttribute('aria-label')).toMatch(/Chữ B/);
  });

  it.each([0, 1, 2])('lets the child drag the letter along the path to house %i', (i) => {
    const onArrive = vi.fn();
    render(<Board {...props({ onArrive })} />);
    drag(routeTo(i));
    expect(onArrive).toHaveBeenCalledTimes(1);
    expect(onArrive).toHaveBeenCalledWith(HOUSES[i]);
  });

  it('plays the idle animation when standing and the walking one while it is dragged', () => {
    render(<Board {...props()} />);
    expect(pose()).toContain('/letters/idle/B.webp');
    drag(routeTo(0).slice(0, 4), false);
    expect(pose()).toContain('/letters/walk/B.webp');
    fireEvent.pointerUp(token(), at(map.start));
    expect(pose()).toContain('/letters/idle/B.webp');
  });

  it('goes back to idle by itself a moment after the finger stops', () => {
    vi.useFakeTimers();
    render(<Board {...props()} />);
    drag(routeTo(0).slice(0, 4), false);
    expect(pose()).toContain('/walk/');
    act(() => void vi.advanceTimersByTime(300));
    expect(pose()).toContain('/idle/');
    vi.useRealTimers();
  });

  it('draws the way the letter has gone', () => {
    render(<Board {...props()} />);
    expect(document.querySelector('.mz-trail')).toBeNull();
    drag(routeTo(0).slice(0, 5));
    expect(document.querySelector('.mz-trail')).not.toBeNull();
  });

  it('cannot be dragged through the scenery straight to a house', () => {
    const onArrive = vi.fn();
    render(<Board {...props({ onArrive })} />);
    // straight from the start to the door of the farthest house, ignoring the path
    const far = [0, 1, 2].map((i) => ({ i, len: routeBetween(map, map.start, map.houses[i].door)!.length })).sort((a, b) => b.len - a.len)[0].i;
    drag([map.start, map.houses[far].door]);
    expect(onArrive).not.toHaveBeenCalled();
  });

  it('does not arrive again while it stays at a house or leaves it, only on entering one', () => {
    const onArrive = vi.fn();
    render(<Board {...props({ onArrive })} />);
    const route = routeTo(0);
    drag(route);
    expect(onArrive).toHaveBeenCalledTimes(1);
    // pressed again at the door and dragged a little back along the path: still the same house, no second arrival
    drag([route[route.length - 1], route[route.length - 2], route[route.length - 3]]);
    expect(onArrive).toHaveBeenCalledTimes(1);
  });

  it('does nothing while locked', () => {
    const onArrive = vi.fn();
    render(<Board {...props({ onArrive, locked: true })} />);
    drag(routeTo(0));
    expect(onArrive).not.toHaveBeenCalled();
  });

  it('moves along the path with the arrow keys', () => {
    render(<Board {...props()} />);
    const before = (token() as HTMLElement).style.top;
    for (let i = 0; i < 30; i++) fireEvent.keyDown(token(), { key: 'ArrowUp' });
    expect((token() as HTMLElement).style.top).not.toBe(before);
  });

  it('goes back to the start when told to', () => {
    const { rerender } = render(<Board {...props()} />);
    const start = (token() as HTMLElement).style.left;
    drag(routeTo(0).slice(0, 5));
    expect((token() as HTMLElement).style.left).not.toBe(start);
    rerender(<Board {...props({ resetKey: 1 })} />);
    expect((token() as HTMLElement).style.left).toBe(start);
    expect(document.querySelector('.mz-trail')).toBeNull();
  });

  it('shows the way to the right house when asked for a hint', () => {
    const { rerender } = render(<Board {...props()} />);
    expect(document.querySelector('.mz-hint')).toBeNull();
    rerender(<Board {...props({ hint: true })} />);
    expect(document.querySelector('.mz-hint')).not.toBeNull();
  });
});

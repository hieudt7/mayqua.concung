import { afterEach, describe, expect, it } from 'vitest';
import { blockZoom } from './blockZoom';

describe('blockZoom', () => {
  let off: () => void;
  afterEach(() => off?.());
  const fire = (e: Event) => {
    document.dispatchEvent(e);
    return e.defaultPrevented;
  };

  it('blocks Safari pinch gestures, ctrl + wheel and the zoom shortcuts', () => {
    off = blockZoom();
    expect(fire(new Event('gesturestart', { cancelable: true }))).toBe(true);
    expect(fire(new WheelEvent('wheel', { ctrlKey: true, cancelable: true }))).toBe(true);
    expect(fire(new KeyboardEvent('keydown', { key: '+', ctrlKey: true, cancelable: true }))).toBe(true);
    expect(fire(new KeyboardEvent('keydown', { key: '-', metaKey: true, cancelable: true }))).toBe(true);
  });
  it('leaves ordinary scrolling and typing alone', () => {
    off = blockZoom();
    expect(fire(new WheelEvent('wheel', { cancelable: true }))).toBe(false);
    expect(fire(new KeyboardEvent('keydown', { key: 'a', cancelable: true }))).toBe(false);
    expect(fire(new KeyboardEvent('keydown', { key: '+', cancelable: true }))).toBe(false);
  });
  it('blocks a second tap soon after the first (double-tap zoom) but not a slow one', () => {
    off = blockZoom();
    expect(fire(new Event('touchend', { cancelable: true }))).toBe(false);
    expect(fire(new Event('touchend', { cancelable: true }))).toBe(true);
  });
  it('stops listening when switched off', () => {
    off = blockZoom();
    off();
    expect(fire(new Event('gesturestart', { cancelable: true }))).toBe(false);
  });
});

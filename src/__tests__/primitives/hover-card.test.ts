import { describe, it, expect, vi, afterEach } from 'vitest';
import { createHoverIntent, resolveSide } from '../../../templates/shared/utils/hover-card';

afterEach(() => vi.useRealTimers());

describe('createHoverIntent', () => {
  it('opens after the open delay, not before', () => {
    vi.useFakeTimers();
    const set = vi.fn();
    const intent = createHoverIntent(set, { openDelay: 700, closeDelay: 300 });
    intent.enter();
    vi.advanceTimersByTime(699);
    expect(set).not.toHaveBeenCalled();
    vi.advanceTimersByTime(1);
    expect(set).toHaveBeenCalledWith(true);
  });

  it('a quick pass over the trigger never opens it', () => {
    vi.useFakeTimers();
    const set = vi.fn();
    const intent = createHoverIntent(set);
    intent.enter();
    vi.advanceTimersByTime(200);
    intent.leave();
    vi.advanceTimersByTime(2000);
    expect(set).not.toHaveBeenCalled();
  });

  it('moving from the trigger into the card cancels the close', () => {
    vi.useFakeTimers();
    const set = vi.fn();
    const intent = createHoverIntent(set, { openDelay: 0, closeDelay: 300 });
    intent.enter();
    expect(set).toHaveBeenLastCalledWith(true);
    intent.leave();
    vi.advanceTimersByTime(200);
    intent.enter();
    vi.advanceTimersByTime(1000);
    expect(set).toHaveBeenCalledTimes(1);
  });

  it('closes after the close delay', () => {
    vi.useFakeTimers();
    const set = vi.fn();
    const intent = createHoverIntent(set, { openDelay: 0, closeDelay: 300 });
    intent.enter();
    intent.leave();
    vi.advanceTimersByTime(299);
    expect(set).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(1);
    expect(set).toHaveBeenLastCalledWith(false);
  });

  it('openNow / closeNow skip the delays and cancel pending work', () => {
    vi.useFakeTimers();
    const set = vi.fn();
    const intent = createHoverIntent(set);
    intent.enter();
    intent.openNow();
    expect(set).toHaveBeenCalledWith(true);
    intent.leave();
    intent.closeNow();
    expect(set).toHaveBeenLastCalledWith(false);
    vi.advanceTimersByTime(5000);
    expect(set).toHaveBeenCalledTimes(2);
  });

  it('dispose drops pending timers', () => {
    vi.useFakeTimers();
    const set = vi.fn();
    const intent = createHoverIntent(set);
    intent.enter();
    intent.dispose();
    vi.advanceTimersByTime(5000);
    expect(set).not.toHaveBeenCalled();
  });
});

describe('createHoverIntent with function delays', () => {
  it('reads the delay when the pointer enters, so it can change after setup', () => {
    vi.useFakeTimers();
    const set = vi.fn();
    let delay = 500;
    const intent = createHoverIntent(set, { openDelay: () => delay });
    delay = 50;
    intent.enter();
    vi.advanceTimersByTime(50);
    expect(set).toHaveBeenCalledWith(true);
  });
});

describe('resolveSide', () => {
  const viewport = { width: 1000, height: 800 };
  const card = { width: 300, height: 200 };
  const at = (top: number, left: number) => ({ top, left, bottom: top + 20, right: left + 80 });

  it('keeps the preferred side when it fits', () => {
    expect(resolveSide('bottom', at(100, 100), card, viewport)).toBe('bottom');
    expect(resolveSide('top', at(400, 100), card, viewport)).toBe('top');
    expect(resolveSide('right', at(100, 100), card, viewport)).toBe('right');
  });
  it('flips when the preferred side overflows and the opposite fits', () => {
    expect(resolveSide('bottom', at(700, 100), card, viewport)).toBe('top');
    expect(resolveSide('top', at(50, 100), card, viewport)).toBe('bottom');
    expect(resolveSide('right', at(100, 800), card, viewport)).toBe('left');
    expect(resolveSide('left', at(100, 50), card, viewport)).toBe('right');
  });
  it('picks the roomier side when neither fits', () => {
    expect(resolveSide('bottom', at(500, 100), { width: 300, height: 700 }, viewport)).toBe('top');
  });
});

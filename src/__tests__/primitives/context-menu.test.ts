import { describe, it, expect } from 'vitest';
import { isSeparator, menuActions, placeMenu, type MenuEntry } from '../../../templates/shared/utils/context-menu';

const menu = { width: 200, height: 300 };
const viewport = { width: 1000, height: 800 };

describe('menuActions', () => {
  it('drops separators and keeps disabled actions in order', () => {
    const entries: MenuEntry[] = [
      { value: 'a', label: 'A' },
      { type: 'separator' },
      { value: 'b', label: 'B', disabled: true },
      { type: 'item', value: 'c', label: 'C' },
    ];
    expect(menuActions(entries).map((e) => e.value)).toEqual(['a', 'b', 'c']);
    expect(isSeparator(entries[1])).toBe(true);
    expect(isSeparator(entries[0])).toBe(false);
  });
});

describe('placeMenu', () => {
  it('opens at the pointer when there is room', () => {
    expect(placeMenu({ x: 100, y: 120 }, menu, viewport)).toEqual({ x: 100, y: 120 });
  });
  it('flips left when it would overflow the right edge', () => {
    expect(placeMenu({ x: 900, y: 100 }, menu, viewport).x).toBe(700);
  });
  it('flips up when it would overflow the bottom edge', () => {
    expect(placeMenu({ x: 100, y: 700 }, menu, viewport).y).toBe(400);
  });
  it('flips both ways in the bottom-right corner', () => {
    expect(placeMenu({ x: 990, y: 790 }, menu, viewport)).toEqual({ x: 790, y: 490 });
  });
  it('clamps to the margin when flipping would leave the screen', () => {
    expect(placeMenu({ x: 50, y: 50 }, { width: 400, height: 900 }, { width: 300, height: 600 })).toEqual({ x: 8, y: 8 });
  });
  it('honours a custom margin', () => {
    expect(placeMenu({ x: 0, y: 0 }, menu, viewport, 20)).toEqual({ x: 20, y: 20 });
  });
});

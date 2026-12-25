/**
 * Maps a key press to a navigation intent for lists, menus and listboxes, so every component
 * agrees on what the arrow keys do (including right-to-left layouts).
 *
 *   navIntent('ArrowDown')                         // 'next'
 *   navIntent('ArrowLeft', 'horizontal', 'rtl')    // 'next'
 *   navIntent('Home')                              // 'first'
 */
export type NavOrientation = 'horizontal' | 'vertical' | 'both';
export type NavIntent = 'next' | 'prev' | 'first' | 'last';

export function navIntent(
  key: string,
  orientation: NavOrientation = 'vertical',
  dir: 'ltr' | 'rtl' = 'ltr',
): NavIntent | null {
  if (key === 'Home') return 'first';
  if (key === 'End') return 'last';

  const vertical = orientation !== 'horizontal';
  const horizontal = orientation !== 'vertical';
  if (vertical && key === 'ArrowDown') return 'next';
  if (vertical && key === 'ArrowUp') return 'prev';
  if (horizontal) {
    const forward = dir === 'rtl' ? 'ArrowLeft' : 'ArrowRight';
    const back = dir === 'rtl' ? 'ArrowRight' : 'ArrowLeft';
    if (key === forward) return 'next';
    if (key === back) return 'prev';
  }
  return null;
}

/** Index reached from `current` for an intent; wraps when `loop` is true, otherwise clamps. */
export function stepIndex(intent: NavIntent, current: number, count: number, loop = true): number {
  if (count <= 0) return -1;
  if (intent === 'first') return 0;
  if (intent === 'last') return count - 1;
  const delta = intent === 'next' ? 1 : -1;
  const next = current + delta;
  if (loop) return (next + count) % count;
  return Math.min(count - 1, Math.max(0, next));
}

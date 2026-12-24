/**
 * Framework-agnostic helpers for finding focusable elements. Shared by the focus trap and any
 * overlay that needs to move focus into / around its content.
 */
export const FOCUSABLE_SELECTOR = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable="true"]',
].join(', ');

/** Focusable descendants of `container` in DOM order, skipping `hidden` / `inert` subtrees. */
export function getFocusable(container: HTMLElement): HTMLElement[] {
  return Array.from(container.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
    (el) => !el.hidden && !el.closest('[hidden], [inert]'),
  );
}

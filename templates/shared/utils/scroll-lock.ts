/**
 * Reference-counted body scroll lock. Several overlays can be open at once (a dialog opening a
 * confirm dialog); the page unlocks only when the last one releases, and the original inline
 * `overflow` / `padding-right` are restored rather than reset to ''.
 */
// Shared by all copies of this file.
type LockState = { locks: number; saved: { overflow: string; paddingRight: string } | null };
const shared = globalThis as typeof globalThis & { __crucibleScrollLock?: LockState };
const state = (shared.__crucibleScrollLock ??= { locks: 0, saved: null });

export function lockScroll(doc: Document = document): () => void {
  const body = doc.body;
  if (state.locks === 0) {
    state.saved = { overflow: body.style.overflow, paddingRight: body.style.paddingRight };
    // Reserve the scrollbar's width so the page does not shift sideways when it disappears.
    const scrollbar = (doc.defaultView?.innerWidth ?? 0) - doc.documentElement.clientWidth;
    if (scrollbar > 0) {
      const current = parseFloat(doc.defaultView?.getComputedStyle(body).paddingRight ?? '0') || 0;
      body.style.paddingRight = `${current + scrollbar}px`;
    }
    body.style.overflow = 'hidden';
  }
  state.locks++;

  let released = false;
  return () => {
    if (released) return;
    released = true;
    state.locks = Math.max(0, state.locks - 1);
    if (state.locks === 0 && state.saved) {
      body.style.overflow = state.saved.overflow;
      body.style.paddingRight = state.saved.paddingRight;
      state.saved = null;
    }
  };
}

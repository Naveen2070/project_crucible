/**
 * Reference-counted body scroll lock. Several overlays can be open at once (a dialog opening a
 * confirm dialog); the page unlocks only when the last one releases, and the original inline
 * `overflow` / `padding-right` are restored rather than reset to ''.
 */
let locks = 0;
let saved: { overflow: string; paddingRight: string } | null = null;

export function lockScroll(doc: Document = document): () => void {
  const body = doc.body;
  if (locks === 0) {
    saved = { overflow: body.style.overflow, paddingRight: body.style.paddingRight };
    // Reserve the scrollbar's width so the page does not shift sideways when it disappears.
    const scrollbar = (doc.defaultView?.innerWidth ?? 0) - doc.documentElement.clientWidth;
    if (scrollbar > 0) {
      const current = parseFloat(doc.defaultView?.getComputedStyle(body).paddingRight ?? '0') || 0;
      body.style.paddingRight = `${current + scrollbar}px`;
    }
    body.style.overflow = 'hidden';
  }
  locks++;

  let released = false;
  return () => {
    if (released) return;
    released = true;
    locks = Math.max(0, locks - 1);
    if (locks === 0 && saved) {
      body.style.overflow = saved.overflow;
      body.style.paddingRight = saved.paddingRight;
      saved = null;
    }
  };
}

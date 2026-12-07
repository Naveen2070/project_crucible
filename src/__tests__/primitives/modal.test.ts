// @vitest-environment jsdom
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { getFocusable } from '../../../templates/shared/utils/focusable';
import { lockScroll } from '../../../templates/shared/utils/scroll-lock';
import { createFocusTrap } from '../../../templates/shared/utils/focus-trap';
import { createDismiss } from '../../../templates/shared/utils/dismiss';
import { getPortalRoot, mountInPortal } from '../../../templates/shared/utils/portal';
import { activateModal } from '../../../templates/shared/utils/modal';

const key = (k: string, init: KeyboardEventInit = {}) =>
  document.dispatchEvent(
    new KeyboardEvent('keydown', { key: k, bubbles: true, cancelable: true, ...init }),
  );

function mountDialog() {
  document.body.innerHTML = `
    <button id="opener">open</button>
    <div id="dlg"><button id="a">a</button><button id="b" disabled>b</button><input id="c" /><button id="d">d</button></div>`;
  return {
    opener: document.getElementById('opener') as HTMLElement,
    dlg: document.getElementById('dlg') as HTMLElement,
    el: (id: string) => document.getElementById(id) as HTMLElement,
  };
}

beforeEach(() => {
  document.body.innerHTML = '';
  document.body.removeAttribute('style');
});
afterEach(() => vi.restoreAllMocks());

describe('getFocusable', () => {
  it('skips disabled controls and hidden/inert subtrees', () => {
    document.body.innerHTML =
      '<div id="r"><button id="x">x</button><button disabled>y</button><div hidden><button>z</button></div><div inert><button>w</button></div></div>';
    expect(getFocusable(document.getElementById('r')!).map((e) => e.id)).toEqual(['x']);
  });
});

describe('lockScroll', () => {
  it('is reference counted and restores the previous inline overflow', () => {
    document.body.style.overflow = 'scroll';
    const a = lockScroll();
    const b = lockScroll();
    expect(document.body.style.overflow).toBe('hidden');
    a();
    expect(document.body.style.overflow).toBe('hidden');
    b();
    expect(document.body.style.overflow).toBe('scroll');
  });

  it('release is idempotent', () => {
    const a = lockScroll();
    const b = lockScroll();
    a();
    a();
    expect(document.body.style.overflow).toBe('hidden');
    b();
    expect(document.body.style.overflow).toBe('');
  });
});

describe('createFocusTrap', () => {
  it('focuses the first focusable, wraps Tab/Shift+Tab, and restores focus', () => {
    const { opener, dlg, el } = mountDialog();
    opener.focus();
    const trap = createFocusTrap(dlg);
    trap.activate();
    expect(document.activeElement).toBe(el('a'));

    el('d').focus();
    key('Tab');
    expect(document.activeElement).toBe(el('a'));

    key('Tab', { shiftKey: true });
    expect(document.activeElement).toBe(el('d'));

    trap.deactivate();
    expect(document.activeElement).toBe(opener);
  });

  it('falls back to the container when nothing inside is focusable', () => {
    document.body.innerHTML = '<div id="dlg"><p>hi</p></div>';
    const dlg = document.getElementById('dlg')!;
    createFocusTrap(dlg).activate();
    expect(document.activeElement).toBe(dlg);
  });

  it('honours initialFocus', () => {
    const { dlg, el } = mountDialog();
    createFocusTrap(dlg, { initialFocus: () => el('c') }).activate();
    expect(document.activeElement).toBe(el('c'));
  });
});

describe('createDismiss', () => {
  it('only the topmost layer receives Escape', () => {
    const { dlg } = mountDialog();
    const inner = document.createElement('div');
    document.body.appendChild(inner);
    const outerClose = vi.fn();
    const innerClose = vi.fn();
    const offOuter = createDismiss(dlg, outerClose);
    const offInner = createDismiss(inner, innerClose);

    key('Escape');
    expect(innerClose).toHaveBeenCalledTimes(1);
    expect(outerClose).not.toHaveBeenCalled();

    offInner();
    key('Escape');
    expect(outerClose).toHaveBeenCalledTimes(1);
    offOuter();
  });

  it('outsidePress ignores presses inside the element', () => {
    const { dlg, el } = mountDialog();
    const close = vi.fn();
    const off = createDismiss(dlg, close, { escape: false, outsidePress: true });
    el('a').dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(close).not.toHaveBeenCalled();
    document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
    expect(close).toHaveBeenCalledTimes(1);
    off();
  });
});

describe('portal', () => {
  it('creates one shared root and returns the element on cleanup', () => {
    const host = document.createElement('section');
    const child = document.createElement('div');
    host.appendChild(child);
    document.body.appendChild(host);

    const restore = mountInPortal(child);
    expect(child.parentElement).toBe(getPortalRoot());
    expect(document.querySelectorAll('#crucible-portal-root')).toHaveLength(1);
    restore();
    expect(child.parentElement).toBe(host);
  });
});

describe('activateModal', () => {
  it('traps focus, locks scroll, closes on Escape and cleans everything up', () => {
    const { opener, dlg, el } = mountDialog();
    opener.focus();
    const onClose = vi.fn();
    const off = activateModal(dlg, { onClose });

    expect(document.activeElement).toBe(el('a'));
    expect(document.body.style.overflow).toBe('hidden');
    key('Escape');
    expect(onClose).toHaveBeenCalledTimes(1);

    off();
    expect(document.body.style.overflow).toBe('');
    expect(document.activeElement).toBe(opener);
    key('Escape');
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});

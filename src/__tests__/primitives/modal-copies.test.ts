// @vitest-environment jsdom
import { describe, it, expect, vi } from 'vitest';

// `crucible add` gives every component folder its own copy of utils/, so a Sheet opened over a
// Dialog runs two module instances. resetModules() reproduces that.
async function loadCopy() {
  vi.resetModules();
  return import('../../../templates/shared/utils/modal');
}

const press = (key: string) => {
  const event = new KeyboardEvent('keydown', { key, bubbles: true, cancelable: true });
  (document.activeElement ?? document.body).dispatchEvent(event);
  return event;
};

describe('modals from separate utils/ copies', () => {
  it('share one layer stack and one scroll lock', async () => {
    const lower = await loadCopy();
    const upper = await loadCopy();
    document.body.innerHTML = `
      <button id="opener">open</button>
      <div id="dialog"><input id="d1" /><button id="d2">d</button></div>
      <div id="sheet"><button id="s1">x</button><input id="s2" /></div>`;
    const el = (id: string) => document.getElementById(id)!;
    el('opener').focus();

    const closeDialog = vi.fn();
    const closeSheet = vi.fn();
    const releaseDialog = lower.activateModal(el('dialog'), { onClose: closeDialog });
    el('d2').focus();
    const releaseSheet = upper.activateModal(el('sheet'), { onClose: closeSheet });

    // Only the top trap acts: Tab from the sheet's first control is left to the browser.
    expect(document.activeElement).toBe(el('s1'));
    expect(press('Tab').defaultPrevented).toBe(false);
    expect(document.activeElement).toBe(el('s1'));

    press('Escape');
    expect(closeSheet).toHaveBeenCalledTimes(1);
    expect(closeDialog).not.toHaveBeenCalled();

    releaseSheet();
    expect(document.activeElement).toBe(el('d2'));
    expect(document.body.style.overflow).toBe('hidden');

    press('Escape');
    expect(closeDialog).toHaveBeenCalledTimes(1);

    releaseDialog();
    expect(document.body.style.overflow).toBe('');
    expect(document.activeElement).toBe(el('opener'));
  });

  it('unlocks the page when the lower layer is released first', async () => {
    const lower = await loadCopy();
    const upper = await loadCopy();
    document.body.innerHTML = '<div id="a"></div><div id="b"></div>';
    const releaseA = lower.activateModal(document.getElementById('a')!, { onClose: () => {} });
    const releaseB = upper.activateModal(document.getElementById('b')!, { onClose: () => {} });
    releaseA();
    releaseB();
    expect(document.body.style.overflow).toBe('');
  });

  it('closes one layer per Escape even when the top layer closes synchronously', async () => {
    const lower = await loadCopy();
    const upper = await loadCopy();
    document.body.innerHTML = '<div id="a"></div><div id="b"></div>';
    const closeLower = vi.fn();
    let releaseUpper = () => {};
    // Upper listener registered first, as happens when a lower layer re-activates.
    let releaseLower = lower.activateModal(document.getElementById('a')!, { onClose: closeLower });
    releaseUpper = upper.activateModal(document.getElementById('b')!, {
      onClose: () => releaseUpper(),
    });
    press('Escape');
    expect(closeLower).not.toHaveBeenCalled();
    releaseLower();
    releaseLower = () => {};
  });
});

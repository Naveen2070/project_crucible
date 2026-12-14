import { createDismiss } from './dismiss';
import { createFocusTrap, type FocusTrapOptions } from './focus-trap';
import { lockScroll } from './scroll-lock';

export interface ModalOptions extends FocusTrapOptions {
  /** Called on Escape (and on outside press when `closeOnOutsidePress` is set). */
  onClose: () => void;
  closeOnEscape?: boolean;
  closeOnOutsidePress?: boolean;
  lockBodyScroll?: boolean;
}

/**
 * Everything a modal overlay needs in one call: focus moves in and is trapped, Escape closes the
 * topmost layer, the page behind stops scrolling, and focus returns on close. Call it when the
 * overlay opens (after the element is in the DOM) and run the returned function when it closes.
 */
export function activateModal(container: HTMLElement, options: ModalOptions): () => void {
  const trap = createFocusTrap(container, options);
  const unlock = options.lockBodyScroll === false ? () => {} : lockScroll(container.ownerDocument);
  const stopDismiss = createDismiss(container, options.onClose, {
    escape: options.closeOnEscape !== false,
    outsidePress: options.closeOnOutsidePress === true,
  });
  trap.activate();

  return () => {
    stopDismiss();
    trap.deactivate();
    unlock();
  };
}

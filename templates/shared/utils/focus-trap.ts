import { getFocusable } from './focusable';

export interface FocusTrapOptions {
  /** Element (or resolver) to focus on activation. Default: first focusable, else the container. */
  initialFocus?: HTMLElement | (() => HTMLElement | null | undefined);
  /** Return focus to the previously focused element on deactivate. Default: true. */
  restoreFocus?: boolean;
}

export interface FocusTrap {
  activate(): void;
  deactivate(): void;
}

// Innermost last; only the top trap handles Tab. Shared by all copies of this file.
const shared = globalThis as typeof globalThis & { __crucibleTrapStack?: object[] };
const stack = (shared.__crucibleTrapStack ??= []);

/**
 * Keeps Tab / Shift+Tab inside `container` while active, moves focus in on activate and puts it
 * back where it was on deactivate. The container gets `tabindex="-1"` if it has none so it can be
 * the fallback focus target when it holds nothing focusable.
 */
export function createFocusTrap(container: HTMLElement, options: FocusTrapOptions = {}): FocusTrap {
  let previous: HTMLElement | null = null;
  let active = false;
  const doc = container.ownerDocument;
  const token = {};

  const onKeydown = (event: KeyboardEvent) => {
    if (event.key !== 'Tab' || stack[stack.length - 1] !== token) return;
    const items = getFocusable(container);
    if (items.length === 0) {
      event.preventDefault();
      container.focus();
      return;
    }
    const first = items[0];
    const last = items[items.length - 1];
    const current = doc.activeElement;
    if (event.shiftKey && (current === first || current === container)) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && current === last) {
      event.preventDefault();
      first.focus();
    } else if (!container.contains(current)) {
      // Focus escaped (e.g. clicked outside): pull it back in.
      event.preventDefault();
      (event.shiftKey ? last : first).focus();
    }
  };

  return {
    activate() {
      if (active) return;
      active = true;
      previous = doc.activeElement as HTMLElement | null;
      if (!container.hasAttribute('tabindex')) container.setAttribute('tabindex', '-1');
      stack.push(token);
      doc.addEventListener('keydown', onKeydown, true);

      const wanted =
        typeof options.initialFocus === 'function' ? options.initialFocus() : options.initialFocus;
      (wanted ?? getFocusable(container)[0] ?? container).focus({ preventScroll: true });
    },
    deactivate() {
      if (!active) return;
      active = false;
      doc.removeEventListener('keydown', onKeydown, true);
      stack.splice(stack.indexOf(token), 1);
      if (options.restoreFocus !== false) previous?.focus?.({ preventScroll: true });
      previous = null;
    },
  };
}

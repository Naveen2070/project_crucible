export interface DismissOptions {
  /** Close on Escape. Default: true. */
  escape?: boolean;
  /** Close on pointerdown outside `element`. Default: false. */
  outsidePress?: boolean;
}

// Open layers, innermost last. Escape / outside-press only reach the topmost one, so a popover
// inside a dialog closes first and the dialog stays open. Shared by all copies of this file.
const shared = globalThis as typeof globalThis & { __crucibleDismissStack?: object[] };
const stack = (shared.__crucibleDismissStack ??= []);

/** Calls `onDismiss` when the user presses Escape or clicks outside. Returns a cleanup function. */
export function createDismiss(
  element: HTMLElement,
  onDismiss: () => void,
  options: DismissOptions = {},
): () => void {
  const { escape = true, outsidePress = false } = options;
  const doc = element.ownerDocument;
  const token = {};
  stack.push(token);

  const isTop = () => stack[stack.length - 1] === token;

  const onKeydown = (event: KeyboardEvent) => {
    if (escape && event.key === 'Escape' && isTop()) {
      // Immediate: layers below must not see this key press.
      event.stopImmediatePropagation();
      onDismiss();
    }
  };
  const onPointerDown = (event: PointerEvent) => {
    if (outsidePress && isTop() && !element.contains(event.target as Node)) onDismiss();
  };

  doc.addEventListener('keydown', onKeydown);
  doc.addEventListener('pointerdown', onPointerDown, true);

  return () => {
    doc.removeEventListener('keydown', onKeydown);
    doc.removeEventListener('pointerdown', onPointerDown, true);
    const i = stack.indexOf(token);
    if (i !== -1) stack.splice(i, 1);
  };
}

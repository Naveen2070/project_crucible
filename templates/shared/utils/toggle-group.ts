/**
 * Framework-agnostic logic for ToggleGroup: which values are pressed after a click, and
 * arrow-key navigation between the buttons of a group.
 */
export type ToggleType = 'single' | 'multiple';
export type ToggleValue = string | string[];

const asArray = (value: ToggleValue | undefined): string[] =>
  Array.isArray(value) ? value : value ? [value] : [];

export function isPressed(current: ToggleValue | undefined, item: string): boolean {
  return asArray(current).includes(item);
}

/**
 * New value after `item` is clicked. `single` returns the item (or '' when it was already
 * pressed, so a group can be cleared); `multiple` adds or removes it, keeping insertion order.
 */
export function toggleValue(type: ToggleType, current: ToggleValue | undefined, item: string): ToggleValue {
  if (type === 'multiple') {
    const values = asArray(current);
    return values.includes(item) ? values.filter((v) => v !== item) : [...values, item];
  }
  return asArray(current)[0] === item ? '' : item;
}

const KEYS: Record<string, 'prev' | 'next' | 'first' | 'last'> = {
  ArrowLeft: 'prev',
  ArrowUp: 'prev',
  ArrowRight: 'next',
  ArrowDown: 'next',
  Home: 'first',
  End: 'last',
};

/** Moves focus between the enabled buttons of `container` with arrows / Home / End (wraps). */
export function handleToggleKeydown(event: KeyboardEvent, container: HTMLElement): void {
  const move = KEYS[event.key];
  if (!move) return;
  const buttons = Array.from(container.querySelectorAll<HTMLButtonElement>('button:not(:disabled)'));
  if (buttons.length === 0) return;
  const current = buttons.indexOf(container.ownerDocument.activeElement as HTMLButtonElement);
  let next: number;
  if (move === 'first') next = 0;
  else if (move === 'last') next = buttons.length - 1;
  else if (current === -1) next = 0;
  else next = (current + (move === 'next' ? 1 : -1) + buttons.length) % buttons.length;
  event.preventDefault();
  buttons[next].focus();
}

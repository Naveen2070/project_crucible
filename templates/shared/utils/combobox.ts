import type { NavIntent } from './nav-keys';

export interface ComboboxOption {
  value: string;
  label: string;
  disabled?: boolean;
}

/** Decides whether an option matches what the user has typed. */
export type OptionFilter = (option: ComboboxOption, query: string) => boolean;

/** Case-insensitive "label contains query". */
export const defaultFilter: OptionFilter = (option, query) =>
  option.label.toLowerCase().includes(query.trim().toLowerCase());

/** Options that match `query`; an empty query keeps everything. */
export function filterOptions(
  options: ComboboxOption[],
  query: string,
  filter: OptionFilter = defaultFilter,
): ComboboxOption[] {
  return query.trim() === '' ? options : options.filter((option) => filter(option, query));
}

/** Index of the first option that can be chosen, or -1. */
export function firstEnabled(options: ComboboxOption[]): number {
  return options.findIndex((option) => !option.disabled);
}

/**
 * Next active index for ArrowDown ('next') / ArrowUp ('prev'), skipping disabled options.
 * From "nothing active" (-1) `next` lands on the first enabled option and `prev` on the last.
 * Wraps when `loop` is true. Returns -1 when no option can be chosen.
 */
export function moveActive(
  options: ComboboxOption[],
  current: number,
  intent: Extract<NavIntent, 'next' | 'prev'>,
  loop = true,
): number {
  const count = options.length;
  if (count === 0 || options.every((option) => option.disabled)) return -1;
  const delta = intent === 'next' ? 1 : -1;
  let index = current < 0 ? (intent === 'next' ? -1 : count) : current;
  for (let i = 0; i < count; i++) {
    index += delta;
    if (index < 0 || index >= count) {
      if (!loop) return current;
      index = (index + count) % count;
    }
    if (!options[index].disabled) return index;
  }
  return current;
}

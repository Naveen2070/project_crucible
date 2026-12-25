/**
 * Type-to-find for listboxes, menus and comboboxes (the WAI-ARIA "typeahead" behaviour).
 *
 * Feed it key presses; it keeps a short buffer and tells you which item to move to.
 *   - One character: jump to the next item that starts with it, cycling when you repeat the key.
 *   - Several characters typed quickly: narrow down to the first item starting with all of them.
 *
 * `labels` holds one entry per item in DOM order; use `null` for items that can't take focus
 * (disabled / hidden) so they are skipped but indexes still line up with your list.
 */
export interface Typeahead {
  /** Returns the index to move to, or -1 when nothing matches or the key isn't typeahead input. */
  match(key: string, labels: ReadonlyArray<string | null>, current: number): number;
  reset(): void;
}

export interface TypeaheadOptions {
  /** Idle time in ms after which the buffer is forgotten. Default 500. */
  timeout?: number;
  now?: () => number;
}

export function createTypeahead(options: TypeaheadOptions = {}): Typeahead {
  const timeout = options.timeout ?? 500;
  const now = options.now ?? (() => Date.now());
  let buffer = '';
  let last = 0;

  const findFrom = (labels: ReadonlyArray<string | null>, start: number, prefix: string) => {
    for (let step = 0; step < labels.length; step++) {
      const i = (start + step) % labels.length;
      const label = labels[i];
      if (label != null && label.trim().toLowerCase().startsWith(prefix)) return i;
    }
    return -1;
  };

  return {
    match(key, labels, current) {
      if (labels.length === 0) return -1;
      // Printable single characters only; a space only continues a word already being typed.
      if (key.length !== 1 || (key === ' ' && buffer === '')) return -1;

      const t = now();
      if (t - last > timeout) buffer = '';
      last = t;
      buffer += key.toLowerCase();

      const repeated = buffer.split('').every((c) => c === buffer[0]);
      if (buffer.length > 1 && !repeated) {
        // Multi-character: keep the current item if it still matches, else the first match.
        return findFrom(labels, Math.max(current, 0), buffer);
      }
      // Single (or the same) character: cycle onward from the item after the current one.
      return findFrom(labels, current + 1, buffer[0]);
    },
    reset() {
      buffer = '';
      last = 0;
    },
  };
}

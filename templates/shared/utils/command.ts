import type { ComboboxOption } from './combobox';

export interface CommandItem extends ComboboxOption {
  /** Heading the item is listed under; items without one come first, ungrouped */
  group?: string;
  /** Shown on the right, e.g. "⌘K" */
  shortcut?: string;
  /** Extra search terms that are not part of the label */
  keywords?: string[];
}

/** Decides whether an item matches what the user typed. Passing one turns ranking off. */
export type CommandFilter = (item: CommandItem, query: string) => boolean;

export interface CommandGroup {
  heading: string | null;
  items: { item: CommandItem; index: number }[];
}

/** How well `item` matches `query`: 0 = no match, higher is better. */
export function scoreItem(item: CommandItem, query: string): number {
  const q = query.trim().toLowerCase();
  if (q === '') return 1;
  const label = item.label.toLowerCase();
  if (label.startsWith(q)) return 100;
  if (new RegExp(`(^|[^a-z0-9])${q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`).test(label)) return 80;
  if (label.includes(q)) return 60;
  if (item.keywords?.some((keyword) => keyword.toLowerCase().includes(q))) return 40;
  return 0;
}

/**
 * Filters, ranks and groups `items` for display. `flat` is the keyboard order: it is the groups
 * read top to bottom, so an index into it is also the item's position on screen.
 */
export function arrangeItems(
  items: CommandItem[],
  query: string,
  filter?: CommandFilter,
): { groups: CommandGroup[]; flat: CommandItem[] } {
  let matches: CommandItem[];
  if (filter) {
    matches = items.filter((item) => filter(item, query));
  } else {
    matches = items
      .map((item, position) => ({ item, position, score: scoreItem(item, query) }))
      .filter((entry) => entry.score > 0)
      .sort((a, b) => b.score - a.score || a.position - b.position)
      .map((entry) => entry.item);
  }

  const order: (string | null)[] = [];
  const buckets = new Map<string | null, CommandItem[]>();
  for (const item of matches) {
    const key = item.group ?? null;
    if (!buckets.has(key)) {
      buckets.set(key, []);
      order.push(key);
    }
    buckets.get(key)!.push(item);
  }
  // Ungrouped items lead.
  order.sort((a, b) => (a === null ? -1 : b === null ? 1 : 0));

  const flat: CommandItem[] = [];
  const groups = order.map<CommandGroup>((heading) => ({
    heading,
    items: buckets.get(heading)!.map((item) => ({ item, index: flat.push(item) - 1 })),
  }));
  return { groups, flat };
}

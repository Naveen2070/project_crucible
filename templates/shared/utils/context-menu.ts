export interface MenuAction {
  type?: 'item';
  value: string;
  label: string;
  disabled?: boolean;
  /** Shown on the right, e.g. "⌘C" */
  shortcut?: string;
  /** Styles the item as a destructive action (delete, remove…) */
  destructive?: boolean;
}

export interface MenuSeparator {
  type: 'separator';
}

export type MenuEntry = MenuAction | MenuSeparator;

export const isSeparator = (entry: MenuEntry): entry is MenuSeparator => entry.type === 'separator';

/** The entries that can be navigated to, in order (separators dropped, disabled kept). */
export function menuActions(entries: MenuEntry[]): MenuAction[] {
  return entries.filter((entry): entry is MenuAction => !isSeparator(entry));
}

export interface Point {
  x: number;
  y: number;
}
export interface Size {
  width: number;
  height: number;
}

/**
 * Where to put a menu opened at `point` so it stays on screen: it opens to the right and below
 * the pointer, flips to the left / above when it would overflow, and is finally clamped so it
 * never leaves the viewport (or `margin` from its edge).
 */
export function placeMenu(point: Point, menu: Size, viewport: Size, margin = 8): Point {
  let { x, y } = point;
  if (x + menu.width + margin > viewport.width) x -= menu.width;
  if (y + menu.height + margin > viewport.height) y -= menu.height;
  x = Math.min(Math.max(x, margin), Math.max(margin, viewport.width - menu.width - margin));
  y = Math.min(Math.max(y, margin), Math.max(margin, viewport.height - menu.height - margin));
  return { x, y };
}

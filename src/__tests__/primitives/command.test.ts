import { describe, it, expect } from 'vitest';
import { arrangeItems, scoreItem, type CommandItem } from '../../../templates/shared/utils/command';

const i = (label: string, extra: Partial<CommandItem> = {}): CommandItem => ({ value: label.toLowerCase(), label, ...extra });

describe('scoreItem', () => {
  it('ranks prefix > word start > substring > keyword > none', () => {
    const q = 'set';
    expect(scoreItem(i('Settings'), q)).toBe(100);
    expect(scoreItem(i('Open settings'), q)).toBe(80);
    expect(scoreItem(i('Reset'), q)).toBe(60);
    expect(scoreItem(i('Preferences', { keywords: ['settings'] }), q)).toBe(40);
    expect(scoreItem(i('Logout'), q)).toBe(0);
  });
  it('matches everything for an empty query and ignores case and padding', () => {
    expect(scoreItem(i('Anything'), '')).toBeGreaterThan(0);
    expect(scoreItem(i('Settings'), '  SET ')).toBe(100);
  });
  it('treats regex characters literally', () => {
    expect(scoreItem(i('C++ docs'), 'c++')).toBe(100);
    expect(scoreItem(i('anything'), '(')).toBe(0);
  });
});

describe('arrangeItems', () => {
  const items = [
    i('Open settings', { group: 'General' }),
    i('Reset view', { group: 'View' }),
    i('Settings', { group: 'General' }),
    i('Logout'),
    i('Theme', { group: 'View', keywords: ['dark', 'light'] }),
  ];

  it('without a query keeps order, groups by first appearance and lists ungrouped first', () => {
    const { groups, flat } = arrangeItems(items, '');
    expect(groups.map((g) => g.heading)).toEqual([null, 'General', 'View']);
    expect(flat.map((x) => x.label)).toEqual(['Logout', 'Open settings', 'Settings', 'Reset view', 'Theme']);
  });

  it('flat order matches the on-screen order, with stored indexes', () => {
    const { groups, flat } = arrangeItems(items, '');
    for (const group of groups) for (const entry of group.items) expect(flat[entry.index]).toBe(entry.item);
  });

  it('ranks the best match first inside its group', () => {
    const { flat } = arrangeItems(items, 'set');
    expect(flat.map((x) => x.label)).toEqual(['Settings', 'Open settings', 'Reset view']);
  });

  it('finds items by keyword', () => {
    expect(arrangeItems(items, 'dark').flat.map((x) => x.label)).toEqual(['Theme']);
  });

  it('returns nothing when nothing matches', () => {
    const { groups, flat } = arrangeItems(items, 'zzz');
    expect(groups).toEqual([]);
    expect(flat).toEqual([]);
  });

  it('a custom filter replaces ranking', () => {
    const { flat } = arrangeItems(items, 'x', () => true);
    expect(flat).toHaveLength(5);
    const only = arrangeItems(items, 'view', (item, q) => (item.group ?? '').toLowerCase() === q);
    expect(only.flat.map((x) => x.label)).toEqual(['Reset view', 'Theme']);
  });
});

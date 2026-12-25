import { describe, it, expect } from 'vitest';
import {
  defaultFilter,
  filterOptions,
  firstEnabled,
  moveActive,
  type ComboboxOption,
} from '../../../templates/shared/utils/combobox';

const o = (label: string, disabled = false): ComboboxOption => ({ value: label.toLowerCase(), label, disabled });
const fruit = [o('Apple'), o('Apricot'), o('Banana'), o('Blueberry', true), o('Cherry')];

describe('filterOptions', () => {
  it('matches case-insensitively anywhere in the label', () => {
    expect(filterOptions(fruit, 'AP').map((x) => x.label)).toEqual(['Apple', 'Apricot']);
    expect(filterOptions(fruit, 'rry').map((x) => x.label)).toEqual(['Blueberry', 'Cherry']);
  });
  it('keeps everything for an empty or blank query', () => {
    expect(filterOptions(fruit, '')).toBe(fruit);
    expect(filterOptions(fruit, '   ')).toBe(fruit);
  });
  it('trims the query', () => {
    expect(defaultFilter(o('Apple'), ' app ')).toBe(true);
  });
  it('accepts a custom filter', () => {
    expect(filterOptions(fruit, 'x', () => true)).toHaveLength(5);
    expect(filterOptions(fruit, 'a', (opt, q) => opt.label.toLowerCase().startsWith(q)).map((x) => x.label)).toEqual([
      'Apple',
      'Apricot',
    ]);
  });
  it('returns nothing when nothing matches', () => {
    expect(filterOptions(fruit, 'zzz')).toEqual([]);
  });
});

describe('firstEnabled', () => {
  it('skips disabled options', () => {
    expect(firstEnabled([o('A', true), o('B')])).toBe(1);
    expect(firstEnabled([o('A', true)])).toBe(-1);
    expect(firstEnabled([])).toBe(-1);
  });
});

describe('moveActive', () => {
  it('starts at the first / last enabled option', () => {
    expect(moveActive(fruit, -1, 'next')).toBe(0);
    expect(moveActive(fruit, -1, 'prev')).toBe(4);
  });
  it('skips disabled options in both directions', () => {
    expect(moveActive(fruit, 2, 'next')).toBe(4);
    expect(moveActive(fruit, 4, 'prev')).toBe(2);
  });
  it('wraps by default and clamps without loop', () => {
    expect(moveActive(fruit, 4, 'next')).toBe(0);
    expect(moveActive(fruit, 0, 'prev')).toBe(4);
    expect(moveActive(fruit, 4, 'next', false)).toBe(4);
    expect(moveActive(fruit, 0, 'prev', false)).toBe(0);
  });
  it('returns -1 when nothing can be chosen', () => {
    expect(moveActive([], -1, 'next')).toBe(-1);
    expect(moveActive([o('A', true)], 0, 'next')).toBe(-1);
  });
  it('stays put when it is the only enabled option', () => {
    expect(moveActive([o('A', true), o('B')], 1, 'next')).toBe(1);
  });
});

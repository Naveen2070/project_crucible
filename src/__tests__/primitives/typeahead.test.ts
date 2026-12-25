import { describe, it, expect } from 'vitest';
import { createTypeahead } from '../../../templates/shared/utils/typeahead';

const labels = ['Apple', 'Apricot', 'Banana', 'Blueberry', 'Cherry'];
const make = () => {
  let t = 0;
  const ta = createTypeahead({ timeout: 500, now: () => t });
  return { ta, tick: (ms: number) => (t += ms) };
};

describe('typeahead', () => {
  it('jumps to the next item starting with the character', () => {
    const { ta } = make();
    expect(ta.match('b', labels, 0)).toBe(2);
  });

  it('cycles when the same key is repeated', () => {
    const { ta, tick } = make();
    expect(ta.match('b', labels, 0)).toBe(2);
    tick(100);
    expect(ta.match('b', labels, 2)).toBe(3);
    tick(100);
    expect(ta.match('b', labels, 3)).toBe(2);
  });

  it('narrows with several quick characters and keeps a matching current item', () => {
    const { ta, tick } = make();
    expect(ta.match('a', labels, 4)).toBe(0);
    tick(100);
    expect(ta.match('p', labels, 0)).toBe(0); // "ap" still matches Apple
    tick(100);
    expect(ta.match('r', labels, 0)).toBe(1); // "apr" → Apricot
  });

  it('forgets the buffer after the timeout', () => {
    const { ta, tick } = make();
    ta.match('a', labels, 4);
    tick(100);
    ta.match('p', labels, 0);
    tick(900);
    expect(ta.match('c', labels, 1)).toBe(4); // fresh "c", not "apc"
  });

  it('is case-insensitive and ignores leading space in labels', () => {
    const { ta } = make();
    expect(ta.match('C', ['  cat', 'dog'], 1)).toBe(0);
  });

  it('skips null (disabled) items', () => {
    const { ta } = make();
    expect(ta.match('b', ['Apple', null, 'Banana'], 0)).toBe(2);
    const { ta: ta2 } = make();
    expect(ta2.match('b', [null, null], 0)).toBe(-1);
  });

  it('ignores non-printable keys, a leading space and empty lists', () => {
    const { ta } = make();
    expect(ta.match('Enter', labels, 0)).toBe(-1);
    expect(ta.match(' ', labels, 0)).toBe(-1);
    expect(ta.match('a', [], 0)).toBe(-1);
  });

  it('lets a space continue a word', () => {
    const { ta, tick } = make();
    const l = ['New York', 'Newark', 'Nepal'];
    expect(ta.match('n', l, -1)).toBe(0);
    tick(50);
    ta.match('e', l, 0);
    tick(50);
    ta.match('w', l, 0);
    tick(50);
    expect(ta.match(' ', l, 0)).toBe(0); // "new " → New York
  });
});

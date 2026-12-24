import { describe, it, expect } from 'vitest';
import { withUtilDependencies } from '../../api/util-deps';

describe('withUtilDependencies', () => {
  it('pulls in the utils a util imports, transitively', () => {
    const all = withUtilDependencies(['modal']);
    expect(all[0]).toBe('modal');
    expect(all).toEqual(
      expect.arrayContaining(['dismiss', 'focus-trap', 'scroll-lock', 'focusable']),
    );
    expect(new Set(all).size).toBe(all.length);
  });

  it('leaves standalone utils alone and tolerates unknown names', () => {
    expect(withUtilDependencies(['roving-focus'])).toEqual(['roving-focus']);
    expect(withUtilDependencies(['nope'])).toEqual(['nope']);
  });
});

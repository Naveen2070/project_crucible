import { describe, it, expect } from 'vitest';
import { navIntent, stepIndex } from '../../../templates/shared/utils/nav-keys';

describe('navIntent', () => {
  it('vertical lists use up/down', () => {
    expect(navIntent('ArrowDown')).toBe('next');
    expect(navIntent('ArrowUp')).toBe('prev');
    expect(navIntent('ArrowRight')).toBeNull();
  });
  it('horizontal lists use left/right and flip in rtl', () => {
    expect(navIntent('ArrowRight', 'horizontal')).toBe('next');
    expect(navIntent('ArrowLeft', 'horizontal')).toBe('prev');
    expect(navIntent('ArrowLeft', 'horizontal', 'rtl')).toBe('next');
    expect(navIntent('ArrowDown', 'horizontal')).toBeNull();
  });
  it('both accepts all four', () => {
    expect(['ArrowDown', 'ArrowRight'].map((k) => navIntent(k, 'both'))).toEqual(['next', 'next']);
    expect(['ArrowUp', 'ArrowLeft'].map((k) => navIntent(k, 'both'))).toEqual(['prev', 'prev']);
  });
  it('Home/End always work; other keys do nothing', () => {
    expect(navIntent('Home', 'horizontal')).toBe('first');
    expect(navIntent('End')).toBe('last');
    expect(navIntent('a')).toBeNull();
  });
});

describe('stepIndex', () => {
  it('wraps by default', () => {
    expect(stepIndex('next', 2, 3)).toBe(0);
    expect(stepIndex('prev', 0, 3)).toBe(2);
  });
  it('clamps when loop is off', () => {
    expect(stepIndex('next', 2, 3, false)).toBe(2);
    expect(stepIndex('prev', 0, 3, false)).toBe(0);
  });
  it('first/last and empty lists', () => {
    expect(stepIndex('first', 2, 5)).toBe(0);
    expect(stepIndex('last', 0, 5)).toBe(4);
    expect(stepIndex('next', 0, 0)).toBe(-1);
  });
});

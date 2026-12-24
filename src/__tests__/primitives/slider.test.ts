import { describe, it, expect } from 'vitest';
import { clamp, snap, toPercent } from '../../../templates/shared/utils/slider';

describe('slider helpers', () => {
  it('clamps', () => {
    expect(clamp(5, 0, 3)).toBe(3);
    expect(clamp(-1, 0, 3)).toBe(0);
  });

  it('snaps to the step grid from min, not from zero', () => {
    expect(snap(13, 0, 100, 5)).toBe(15);
    expect(snap(12, 1, 100, 5)).toBe(11);
    expect(snap(99, 0, 100, 5)).toBe(100);
    expect(snap(500, 0, 100, 5)).toBe(100);
    expect(snap(-4, 0, 100, 5)).toBe(0);
  });

  it('avoids float noise for fractional steps', () => {
    expect(snap(0.30000000000000004, 0, 1, 0.1)).toBe(0.3);
    expect(snap(0.26, 0, 1, 0.05)).toBe(0.25);
  });

  it('falls back to min for NaN and to step 1 for a bad step', () => {
    expect(snap(NaN, 10, 20)).toBe(10);
    expect(snap(4.4, 0, 10, 0)).toBe(4);
  });

  it('computes the filled percentage', () => {
    expect(toPercent(50, 0, 100)).toBe(50);
    expect(toPercent(15, 10, 20)).toBe(50);
    expect(toPercent(200, 0, 100)).toBe(100);
    expect(toPercent(5, 5, 5)).toBe(0);
  });
});

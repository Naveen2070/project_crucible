import { describe, it, expect } from 'vitest';
import { canNavigate, clampStep, getStepStatus, type StepItem } from '../../../templates/shared/utils/stepper';

const steps: StepItem[] = [
  { value: 'a', label: 'A' },
  { value: 'b', label: 'B' },
  { value: 'c', label: 'C', disabled: true },
  { value: 'd', label: 'D' },
];

describe('getStepStatus', () => {
  it('is complete before, current at and upcoming after', () => {
    expect([0, 1, 2, 3].map((i) => getStepStatus(i, 2))).toEqual(['complete', 'complete', 'current', 'upcoming']);
  });
  it('treats every step as upcoming when current is before the first', () => {
    expect(getStepStatus(0, -1)).toBe('upcoming');
  });
});

describe('clampStep', () => {
  it('keeps the index in range', () => {
    expect(clampStep(-3, 4)).toBe(0);
    expect(clampStep(9, 4)).toBe(3);
    expect(clampStep(2, 4)).toBe(2);
  });
  it('handles empty lists and non-integers', () => {
    expect(clampStep(5, 0)).toBe(0);
    expect(clampStep(1.9, 4)).toBe(1);
    expect(clampStep(Number.NaN, 4)).toBe(0);
  });
});

describe('canNavigate', () => {
  it('allows completed steps and the current one by default', () => {
    expect(canNavigate(steps, 0, 1)).toBe(true);
    expect(canNavigate(steps, 1, 1)).toBe(true);
    expect(canNavigate(steps, 3, 1)).toBe(false);
  });
  it('allows any enabled step with free navigation', () => {
    expect(canNavigate(steps, 3, 0, { freeNavigation: true })).toBe(true);
  });
  it('never allows disabled or missing steps', () => {
    expect(canNavigate(steps, 2, 3)).toBe(false);
    expect(canNavigate(steps, 2, 0, { freeNavigation: true })).toBe(false);
    expect(canNavigate(steps, 9, 0, { freeNavigation: true })).toBe(false);
  });
});

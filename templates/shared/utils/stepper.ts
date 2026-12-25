export type StepStatus = 'complete' | 'current' | 'upcoming';

export interface StepItem {
  value: string;
  label: string;
  description?: string;
  /** Can't be navigated to when the stepper is interactive */
  disabled?: boolean;
}

/** Whether step `index` is behind, at or ahead of the `current` one. */
export function getStepStatus(index: number, current: number): StepStatus {
  if (index < current) return 'complete';
  if (index === current) return 'current';
  return 'upcoming';
}

/** Keeps a step index inside `0 … count - 1` (and at 0 for an empty list). */
export function clampStep(index: number, count: number): number {
  if (count <= 0) return 0;
  return Math.min(Math.max(Math.trunc(index) || 0, 0), count - 1);
}

export interface NavigateOptions {
  /** Any enabled step can be opened. By default only steps already completed (and the current one). */
  freeNavigation?: boolean;
}

/** Whether the user may jump to `index` from `current`. */
export function canNavigate(steps: StepItem[], index: number, current: number, options: NavigateOptions = {}): boolean {
  const step = steps[index];
  if (!step || step.disabled) return false;
  if (index === current) return true;
  return options.freeNavigation ? true : index < current;
}

/** Framework-agnostic number helpers for Slider. */

export const clamp = (value: number, min: number, max: number): number =>
  Math.min(Math.max(value, min), max);

/** Decimal places in `step`, so snapped values do not pick up float noise (0.1 + 0.2). */
const decimals = (step: number): number => {
  const text = String(step);
  const dot = text.indexOf('.');
  return dot === -1 ? 0 : text.length - dot - 1;
};

/** Nearest value on the `min + n * step` grid, clamped to [min, max]. */
export function snap(value: number, min: number, max: number, step = 1): number {
  if (!Number.isFinite(value)) return min;
  const size = step > 0 ? step : 1;
  const snapped = min + Math.round((value - min) / size) * size;
  return Number(clamp(snapped, min, max).toFixed(decimals(size)));
}

/** Position of `value` within [min, max] as 0–100, for the filled part of the track. */
export function toPercent(value: number, min: number, max: number): number {
  if (max <= min) return 0;
  return ((clamp(value, min, max) - min) / (max - min)) * 100;
}

import Color from 'colorjs.io';

export type ColorFormat = 'hex' | 'oklch';

const round = (n: number, dp: number) => {
  const f = 10 ** dp;
  return Math.round(n * f) / f;
};

/**
 * Convert a plain colour literal (hex, rgb(), hsl(), named…) to `oklch(L C H [/ A])`.
 * Anything colorjs can't parse as a colour (var(), calc(), keywords like `transparent`
 * with unusual forms…) is returned untouched so token overrides never break.
 */
export function toOklch(value: string): string {
  const trimmed = value.trim();
  if (!trimmed || trimmed.includes('var(') || trimmed.includes('calc(')) return value;
  if (trimmed.startsWith('oklch(')) return value;
  try {
    const c = new Color(trimmed).to('oklch');
    const [l, ch, h] = c.coords;
    const hue = h != null && Number.isFinite(h) ? h : 0;
    const body = `${round(l ?? 0, 3)} ${round(ch ?? 0, 3)} ${round(hue, 1)}`;
    const alpha = c.alpha == null || Number.isNaN(c.alpha) ? 1 : c.alpha;
    return alpha < 1 ? `oklch(${body} / ${round(alpha, 3)})` : `oklch(${body})`;
  } catch {
    return value;
  }
}

export function formatColor(value: string, format: ColorFormat | undefined): string {
  return format === 'oklch' ? toOklch(value) : value;
}

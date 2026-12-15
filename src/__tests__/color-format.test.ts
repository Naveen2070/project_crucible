import { describe, it, expect } from 'vitest';
import { toOklch, formatColor } from '../tokens/color-format';
import { resolveTokens } from '../tokens/resolver';

describe('toOklch', () => {
  it('converts hex colours', () => {
    expect(toOklch('#FFFFFF')).toBe('oklch(1 0 0)');
    expect(toOklch('#6C63FF')).toBe('oklch(0.597 0.224 279.8)');
  });

  it('keeps alpha', () => {
    expect(toOklch('rgba(108,99,255,0.15)')).toBe('oklch(0.597 0.224 279.8 / 0.15)');
  });

  it('leaves var(), calc() and existing oklch() values alone', () => {
    expect(toOklch('var(--color-primary)')).toBe('var(--color-primary)');
    expect(toOklch('calc(1px + 2px)')).toBe('calc(1px + 2px)');
    expect(toOklch('oklch(0.5 0.1 200)')).toBe('oklch(0.5 0.1 200)');
  });

  it('leaves unparseable values alone instead of throwing', () => {
    expect(toOklch('not-a-colour')).toBe('not-a-colour');
  });
});

describe('formatColor', () => {
  it('is a no-op for hex / undefined', () => {
    expect(formatColor('#6C63FF', undefined)).toBe('#6C63FF');
    expect(formatColor('#6C63FF', 'hex')).toBe('#6C63FF');
  });
});

const base = (extra: Record<string, unknown> = {}) =>
  ({
    version: '1',
    framework: 'react',
    theme: 'minimal',
    styleSystem: 'css',
    features: { hover: true, focusRing: true, motionSafe: true },
    ...extra,
  }) as any;

describe('resolveTokens colorFormat', () => {
  it('writes oklch colours for light and dark vars', () => {
    const t = resolveTokens(base({ colorFormat: 'oklch', darkMode: true }));
    expect(t.cssVars['--color-primary']).toMatch(/^oklch\(/);
    expect(t.cssVars['--color-primary-foreground']).toMatch(/^oklch\(/);
    expect(t.cssVars['--foreground']).toMatch(/^oklch\(/);
    expect(t.darkCssVars!['--color-primary']).toMatch(/^oklch\(/);
    expect(t.darkCssVars!['--foreground']).toMatch(/^oklch\(/);
  });

  it('keeps hex by default', () => {
    const t = resolveTokens(base());
    expect(t.cssVars['--color-primary']).toBe('#6C63FF');
  });

  it('never emits oklch for React Native', () => {
    const t = resolveTokens(base({ framework: 'react-native', styleSystem: 'stylesheet', colorFormat: 'oklch' }));
    expect(t.cssVars['--color-primary']).toBe('#6C63FF');
  });

  it('does not touch the js token map', () => {
    const t = resolveTokens(base({ colorFormat: 'oklch' }));
    expect(t.js.colorPrimary).toBe('#6C63FF');
  });
});


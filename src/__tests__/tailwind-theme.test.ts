import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFile, writeFile, mkdir, rm, access } from 'node:fs/promises';
import path from 'path';
import { runTokens } from '../cli/commands/tokens';
import { runTheme } from '../cli/commands/theme';
import { wantsTailwindTheme } from '../tokens/tailwind-theme';
import { resolveTokens } from '../tokens/resolver';

vi.spyOn(console, 'log').mockImplementation(() => {});
vi.spyOn(console, 'error').mockImplementation(() => {});

const DIR = path.resolve(__dirname, '../../.tailwind-theme-test-temp');
const CONFIG = path.join(DIR, 'crucible.config.json');
const THEME = path.join(DIR, 'src/components/theme.css');
const exists = (p: string) => access(p).then(() => true, () => false);

const cfg = (extra: Record<string, unknown> = {}) => ({
  version: '1',
  framework: 'react',
  styleSystem: 'tailwind',
  theme: 'minimal',
  features: { hover: true, focusRing: true, motionSafe: true },
  ...extra,
});

describe('wantsTailwindTheme', () => {
  it('needs the flag, tailwind and a web framework', () => {
    expect(wantsTailwindTheme(cfg({ tailwindTheme: true }) as any)).toBe(true);
    expect(wantsTailwindTheme(cfg() as any)).toBe(false);
    expect(wantsTailwindTheme(cfg({ tailwindTheme: true, styleSystem: 'css' }) as any)).toBe(false);
    expect(wantsTailwindTheme(cfg({ tailwindTheme: true, framework: 'react-native' }) as any)).toBe(false);
  });
});

describe('resolveTokens partition', () => {
  it('splits colour/radius vars from the rest', () => {
    const t = resolveTokens(cfg() as any);
    expect(Object.keys(t.themeVars).every((k) => /^--(color|radius)-/.test(k))).toBe(true);
    expect(t.rootVars['--spacing-unit']).toBeDefined();
    expect(t.themeVars['--color-primary']).toBeDefined();
    expect(Object.keys(t.themeVars).length + Object.keys(t.rootVars).length).toBe(
      Object.keys(t.cssVars).length,
    );
  });
});

describe('tailwind @theme output', () => {
  beforeEach(async () => {
    await mkdir(DIR, { recursive: true });
  });
  afterEach(async () => {
    await rm(DIR, { recursive: true, force: true });
  });

  it('crucible tokens writes theme.css with @theme static', async () => {
    await writeFile(CONFIG, JSON.stringify(cfg({ tailwindTheme: true })));
    await runTokens({ cwd: DIR, force: true, quiet: true });
    const css = await readFile(THEME, 'utf-8');
    expect(css).toContain('@theme static {');
    expect(css).toMatch(/@theme static \{[^}]*--color-primary: #6C63FF;/s);
    expect(css).toMatch(/:root \{[^}]*--spacing-unit/s);
    expect(css).not.toMatch(/@theme static \{[^}]*--spacing-unit/s);
  });

  it('does nothing extra without the flag', async () => {
    await writeFile(CONFIG, JSON.stringify(cfg()));
    await runTokens({ cwd: DIR, force: true, quiet: true });
    expect(await exists(THEME)).toBe(false);
  });

  it('emits dark overrides outside @theme (auto → media query)', async () => {
    await writeFile(CONFIG, JSON.stringify(cfg({ tailwindTheme: true, darkMode: true })));
    await runTokens({ cwd: DIR, force: true, quiet: true });
    const css = await readFile(THEME, 'utf-8');
    expect(css).toContain('@media (prefers-color-scheme: dark)');
    expect(css.indexOf('@media')).toBeGreaterThan(css.indexOf(':root'));
  });

  it('manual dark mode uses .dark', async () => {
    await writeFile(
      CONFIG,
      JSON.stringify(cfg({ tailwindTheme: true, darkMode: { strategy: 'manual' } })),
    );
    await runTokens({ cwd: DIR, force: true, quiet: true });
    expect(await readFile(THEME, 'utf-8')).toContain('.dark {');
  });

  it('honours oklch colours', async () => {
    await writeFile(CONFIG, JSON.stringify(cfg({ tailwindTheme: true, colorFormat: 'oklch' })));
    await runTokens({ cwd: DIR, force: true, quiet: true });
    expect(await readFile(THEME, 'utf-8')).toMatch(/--color-primary: oklch\(/);
  });

  it('crucible theme --tailwind-theme toggles the flag and writes the file', async () => {
    await writeFile(CONFIG, JSON.stringify(cfg()));
    await runTheme(undefined, { cwd: DIR, quiet: true, tailwindTheme: true });
    expect(JSON.parse(await readFile(CONFIG, 'utf-8')).tailwindTheme).toBe(true);
    expect(await exists(THEME)).toBe(true);
    await runTheme(undefined, { cwd: DIR, quiet: true, tailwindTheme: false });
    expect(JSON.parse(await readFile(CONFIG, 'utf-8')).tailwindTheme).toBe(false);
  });
});

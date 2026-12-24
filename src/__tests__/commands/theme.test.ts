import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import path from 'path';
import { runTheme } from '../../cli/commands/theme';
import { runInit } from '../../cli/commands/init';

const log = vi.spyOn(console, 'log').mockImplementation(() => {});
vi.spyOn(console, 'error').mockImplementation(() => {});

const DIR = path.resolve(__dirname, '../../../.theme-test-temp');
const CONFIG = path.join(DIR, 'crucible.config.json');
const readCfg = async () => JSON.parse(await readFile(CONFIG, 'utf-8'));

const baseConfig = {
  version: '1',
  framework: 'react',
  styleSystem: 'css',
  theme: 'minimal',
  darkMode: false,
  features: { hover: true, focusRing: true, motionSafe: true },
};

describe('runTheme', () => {
  beforeEach(async () => {
    await mkdir(DIR, { recursive: true });
    await writeFile(CONFIG, JSON.stringify(baseConfig, null, 2));
    log.mockClear();
  });
  afterEach(async () => {
    await rm(DIR, { recursive: true, force: true });
  });

  it('switches preset and regenerates tokens.css', async () => {
    await runTheme('soft', { cwd: DIR, quiet: true });
    expect((await readCfg()).theme).toBe('soft');
    const css = await readFile(path.join(DIR, 'public/__generated__/tokens.css'), 'utf-8').catch(() => '');
    expect(css).toContain('#7C3AED');
  });

  it('enables dark mode and oklch output', async () => {
    await runTheme(undefined, { cwd: DIR, quiet: true, dark: 'auto', colorFormat: 'oklch' });
    const cfg = await readCfg();
    expect(cfg.darkMode).toBe(true);
    expect(cfg.colorFormat).toBe('oklch');
  });

  it('manual dark mode keeps existing token overrides', async () => {
    await writeFile(
      CONFIG,
      JSON.stringify({ ...baseConfig, darkMode: { strategy: 'auto', tokens: { text: '#fff' } } }),
    );
    await runTheme(undefined, { cwd: DIR, quiet: true, dark: 'manual' });
    expect((await readCfg()).darkMode).toEqual({ strategy: 'manual', tokens: { text: '#fff' } });
  });

  it('turns dark mode off', async () => {
    await writeFile(CONFIG, JSON.stringify({ ...baseConfig, darkMode: true }));
    await runTheme(undefined, { cwd: DIR, quiet: true, dark: 'off' });
    expect((await readCfg()).darkMode).toBe(false);
  });

  it('--dry-run does not write', async () => {
    await runTheme('soft', { cwd: DIR, dryRun: true });
    expect((await readCfg()).theme).toBe('minimal');
  });

  it('--list marks the current preset', async () => {
    await runTheme(undefined, { cwd: DIR, list: true });
    const out = log.mock.calls.map((c) => String(c[0])).join('\n');
    expect(out).toContain('minimal');
    expect(out).toContain('soft');
  });

  it('rejects unknown presets and bad flag values', async () => {
    await expect(runTheme('neon', { cwd: DIR })).rejects.toThrow(/Unknown theme/);
    await expect(runTheme(undefined, { cwd: DIR, dark: 'sometimes' })).rejects.toThrow(/--dark/);
    await expect(runTheme(undefined, { cwd: DIR, colorFormat: 'lab' })).rejects.toThrow(/--color-format/);
  });

  it('fails clearly without a config', async () => {
    await rm(CONFIG);
    await expect(runTheme('soft', { cwd: DIR })).rejects.toThrow(/Config not found/);
  });
});

describe('runInit dark / colour flags', () => {
  beforeEach(async () => {
    await mkdir(DIR, { recursive: true });
  });
  afterEach(async () => {
    await rm(DIR, { recursive: true, force: true });
  });

  it('writes darkMode and colorFormat from flags', async () => {
    await runInit({ yes: true, quiet: true, cwd: DIR, dark: 'auto', colorFormat: 'oklch' });
    const cfg = await readCfg();
    expect(cfg.darkMode).toBe(true);
    expect(cfg.colorFormat).toBe('oklch');
  });

  it('manual dark writes the strategy object', async () => {
    await runInit({ yes: true, quiet: true, cwd: DIR, dark: 'manual' });
    expect((await readCfg()).darkMode).toEqual({ strategy: 'manual' });
  });

  it('defaults stay as before', async () => {
    await runInit({ yes: true, quiet: true, cwd: DIR });
    const cfg = await readCfg();
    expect(cfg.darkMode).toBe(false);
    expect(cfg.colorFormat).toBeUndefined();
  });

  it('rejects invalid flags', async () => {
    await expect(runInit({ yes: true, quiet: true, cwd: DIR, dark: 'x' })).rejects.toThrow(/--dark/);
  });

  it('applies the preset over the values init copied into tokens, keeping real customisations', async () => {
    await runInit({ yes: true, quiet: true, cwd: DIR });
    const cfg = await readCfg();
    cfg.tokens.color.success = '#00AA00';
    await writeFile(CONFIG, JSON.stringify(cfg, null, 2));

    await runTheme('soft', { cwd: DIR, quiet: true });

    const css = await readFile(path.join(DIR, 'public/__generated__/tokens.css'), 'utf-8');
    expect(css).toContain('--color-primary: #7C3AED');
    expect(css).toContain('--color-success: #00AA00');
    const next = await readCfg();
    expect(next.tokens.color).toEqual({ success: '#00AA00' });
    expect(next.tokens.components).toEqual(cfg.tokens.components);
  });
});

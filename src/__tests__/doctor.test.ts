import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { mkdir, rm, writeFile } from 'node:fs/promises';
import path from 'path';
import { extractVarRefs, detectCircularRefs, checkTheme } from '../cli/commands/doctor';

describe('extractVarRefs', () => {
  it('extracts single var reference', () => {
    const result = extractVarRefs('var(--color-primary)');
    expect(result).toEqual(['color-primary']);
  });

  it('extracts multiple var references', () => {
    const result = extractVarRefs('var(--color-primary) and var(--color-secondary)');
    expect(result).toEqual(['color-primary', 'color-secondary']);
  });

  it('returns empty array for no references', () => {
    const result = extractVarRefs('#FF0000');
    expect(result).toEqual([]);
  });

  it('extracts var references with kebab-case names', () => {
    const result = extractVarRefs('var(--color-text-muted)');
    expect(result).toEqual(['color-text-muted']);
  });

  it('handles duplicate references', () => {
    const result = extractVarRefs('var(--color-a) var(--color-a)');
    expect(result).toEqual(['color-a', 'color-a']);
  });
});

describe('detectCircularRefs', () => {
  it('returns empty array for no circular references', () => {
    const tokens = {
      primary: '#6C63FF',
      secondary: 'var(--color-primary)',
      text: '#000000',
    };
    const result = detectCircularRefs(tokens);
    expect(result).toEqual([]);
  });

  it('detects direct self-reference', () => {
    const tokens = {
      primary: 'var(--color-primary)',
    };
    const result = detectCircularRefs(tokens);
    expect(result.length).toBeGreaterThan(0);
  });

  it('detects two-way circular reference', () => {
    const tokens = {
      primary: 'var(--color-secondary)',
      secondary: 'var(--color-primary)',
    };
    const result = detectCircularRefs(tokens);
    expect(result.length).toBeGreaterThan(0);
  });

  it('detects three-way circular reference', () => {
    const tokens = {
      a: 'var(--color-b)',
      b: 'var(--color-c)',
      c: 'var(--color-a)',
    };
    const result = detectCircularRefs(tokens);
    expect(result.length).toBeGreaterThan(0);
  });

  it('includes path in circular reference result', () => {
    const tokens = {
      primary: 'var(--color-secondary)',
      secondary: 'var(--color-primary)',
    };
    const result = detectCircularRefs(tokens);
    expect(result[0].path).toBeDefined();
    expect(result[0].path.length).toBeGreaterThanOrEqual(2);
  });
});

describe('checkTheme', () => {
  const DIR = path.resolve(__dirname, '../../.doctor-theme-test-temp');
  const cfg = (extra: Record<string, unknown> = {}) =>
    ({ framework: 'react', styleSystem: 'tailwind', flags: { outputDir: 'src/components' }, ...extra }) as any;

  beforeEach(async () => {
    await mkdir(path.join(DIR, 'src/components'), { recursive: true });
  });
  afterEach(async () => {
    await rm(DIR, { recursive: true, force: true });
  });

  it('is quiet when no theme options are used', async () => {
    expect(await checkTheme(cfg(), DIR)).toEqual([]);
  });

  it('warns that oklch is ignored on React Native', async () => {
    const out = await checkTheme(cfg({ framework: 'react-native', styleSystem: 'stylesheet', colorFormat: 'oklch' }), DIR);
    expect(out[0]).toMatch(/React Native/);
  });

  it('warns when tailwindTheme cannot apply', async () => {
    const out = await checkTheme(cfg({ styleSystem: 'css', tailwindTheme: true }), DIR);
    expect(out[0]).toMatch(/ignored here/);
  });

  it('warns when theme.css was never generated', async () => {
    const out = await checkTheme(cfg({ tailwindTheme: true }), DIR);
    expect(out[0]).toMatch(/theme\.css is missing/);
  });

  it('warns when theme.css is generated but not imported, and passes once it is', async () => {
    await writeFile(path.join(DIR, 'src/components/theme.css'), '@theme static {}');
    await writeFile(path.join(DIR, 'src/index.css'), '@import "tailwindcss";\n');
    const out = await checkTheme(cfg({ tailwindTheme: true }), DIR);
    expect(out[0]).toContain('@import "./components/theme.css";');

    await writeFile(path.join(DIR, 'src/index.css'), '@import "tailwindcss";\n@import "./components/theme.css";\n');
    expect(await checkTheme(cfg({ tailwindTheme: true }), DIR)).toEqual([]);
  });

  it('ignores @import lines that are only in comments', async () => {
    await writeFile(
      path.join(DIR, 'src/components/theme.css'),
      '/* Import it:\n *   @import "./components/theme.css";\n */\n@theme static {}',
    );
    await writeFile(path.join(DIR, 'src/index.scss'), '// @import "./components/theme.css";\n');
    const out = await checkTheme(cfg({ tailwindTheme: true }), DIR);
    expect(out[0]).toMatch(/never imported/);
  });
});

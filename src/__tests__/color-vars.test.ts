import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import path from 'path';
import { resolveTokens } from '../tokens/resolver';
import type { CrucibleConfig } from '../config/reader';

const TEMPLATES = path.join(__dirname, '../../templates');

describe('template colour variables', () => {
  it('generates every --color-* that a template uses without a fallback', () => {
    const config = {
      version: '1',
      framework: 'react',
      styleSystem: 'css',
      theme: 'minimal',
      darkMode: true,
      features: {},
      a11y: {},
      flags: {},
    } as unknown as CrucibleConfig;
    const { cssVars, darkCssVars } = resolveTokens(config);

    const missing = new Set<string>();
    for (const file of readdirSync(TEMPLATES, { recursive: true, encoding: 'utf-8' })) {
      if (!file.endsWith('.hbs')) continue;
      const source = readFileSync(path.join(TEMPLATES, file), 'utf-8');
      for (const [, name] of source.matchAll(/var\((--color-[a-z-]+)\s*\)/g)) {
        const local = source.includes(`${name}:`);
        if (!local && !(name in cssVars && name in darkCssVars!)) missing.add(name);
      }
    }
    expect([...missing]).toEqual([]);
  });
});

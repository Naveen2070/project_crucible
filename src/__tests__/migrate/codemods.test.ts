import { describe, it, expect, afterEach, beforeEach } from 'vitest';
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import path from 'path';
import { CODEMODS, Codemod, compareVersions, runCodemods } from '../../migrate/codemods';
import { listBackups } from '../../migrate/backups';

const DIR = path.resolve(__dirname, '../../../.codemod-test-temp');
const OUT = path.join(DIR, 'src/components');

const ANGULAR_BUTTON = `import { Component, Input } from '@angular/core';

@Component({
  selector: 'app-button',
  standalone: true,
  templateUrl: './button.component.html',
})
export class ButtonComponent {
  @Input() variant = 'default';
}
`;

describe('compareVersions', () => {
  it('orders dotted versions numerically', () => {
    expect(compareVersions('1.10.0', '1.9.9')).toBeGreaterThan(0);
    expect(compareVersions('1.2.2', '1.3.0')).toBeLessThan(0);
    expect(compareVersions('v1.3', '1.3.0')).toBe(0);
    expect(compareVersions('1.3.0-beta.1', '1.3.0')).toBe(0);
  });
});

describe('runCodemods', () => {
  beforeEach(async () => {
    await mkdir(path.join(OUT, 'Button'), { recursive: true });
    await writeFile(path.join(OUT, 'Button/button.component.ts'), ANGULAR_BUTTON);
  });
  afterEach(() => rm(DIR, { recursive: true, force: true }));

  const run = (extra: Partial<Parameters<typeof runCodemods>[0]> = {}) =>
    runCodemods({
      cwd: DIR,
      outDir: OUT,
      hashKeys: ['Button/button.component.ts', 'Button/button.component.html'],
      from: '1.2.2',
      ...extra,
    });

  it('applies OnPush once, keeps user code, and is idempotent', async () => {
    const first = await run({ backupTimestamp: 'ts1' });
    expect(first).toEqual([
      { codemod: 'angular-onpush-presentational', hashKey: 'Button/button.component.ts' },
    ]);

    const out = await readFile(path.join(OUT, 'Button/button.component.ts'), 'utf-8');
    expect(out).toContain(
      "import { ChangeDetectionStrategy, Component, Input } from '@angular/core';",
    );
    expect(out).toContain('changeDetection: ChangeDetectionStrategy.OnPush,');
    expect(out).toContain("@Input() variant = 'default';");

    expect(await run()).toEqual([]);
  });

  it('backs up the original before rewriting', async () => {
    await run({ backupTimestamp: 'ts1' });
    const runs = await listBackups(DIR);
    expect(runs[0].timestamp).toBe('ts1');
    expect(runs[0].files).toEqual(['Button/button.component.ts']);
  });

  it('skips codemods at or below --from, or above --to', async () => {
    expect(await run({ from: '1.3.0' })).toEqual([]);
    expect(await run({ to: '1.2.9' })).toEqual([]);
  });

  it('--dry-run reports but does not write', async () => {
    const changes = await run({ dryRun: true });
    expect(changes).toHaveLength(1);
    expect(await readFile(path.join(OUT, 'Button/button.component.ts'), 'utf-8')).toBe(
      ANGULAR_BUTTON,
    );
  });

  it('runs custom codemods in order on matching files only', async () => {
    const custom: Codemod = {
      id: 'x',
      since: '1.3.0',
      description: 'x',
      files: /\.html$/,
      apply: (c) => c + '<!-- x -->',
    };
    await writeFile(path.join(OUT, 'Button/button.component.html'), '<button></button>');
    const changes = await run({ codemods: [custom] });
    expect(changes).toEqual([{ codemod: 'x', hashKey: 'Button/button.component.html' }]);
  });

  it('registry ids are unique', () => {
    expect(new Set(CODEMODS.map((c) => c.id)).size).toBe(CODEMODS.length);
  });
});

import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import path from 'path';
import { runRestore } from '../../cli/commands/restore';
import { backupFile, listBackups, pruneBackups } from '../../migrate/backups';

vi.spyOn(console, 'log').mockImplementation(() => {});
vi.spyOn(console, 'error').mockImplementation(() => {});

const DIR = path.resolve(__dirname, '../../../.restore-test-temp');
const OUT = path.join(DIR, 'src/components');

describe('runRestore', () => {
  beforeEach(async () => {
    await mkdir(OUT, { recursive: true });
    process.exitCode = undefined;
  });
  afterEach(async () => {
    await rm(DIR, { recursive: true, force: true });
    process.exitCode = undefined;
  });

  it('lists backups newest first', async () => {
    await backupFile(DIR, '2026-12-01T00-00-00-000Z', 'Button/Button.tsx', 'old');
    await backupFile(DIR, '2026-12-02T00-00-00-000Z', 'Card/Card.tsx', 'newer');
    const runs = await listBackups(DIR);
    expect(runs.map((r) => r.timestamp)).toEqual([
      '2026-12-02T00-00-00-000Z',
      '2026-12-01T00-00-00-000Z',
    ]);
    expect(runs[1].files).toEqual(['Button/Button.tsx']);
  });

  it('restores the newest run by default', async () => {
    await backupFile(DIR, '2026-12-01T00-00-00-000Z', 'Button/Button.tsx', 'v1');
    await backupFile(DIR, '2026-12-02T00-00-00-000Z', 'Button/Button.tsx', 'v2');
    await writeFile(
      path.join(DIR, 'crucible.config.json'),
      JSON.stringify({ flags: { outputDir: 'src/components' } }),
    );
    await runRestore([], { cwd: DIR, quiet: true });
    expect(await readFile(path.join(OUT, 'Button/Button.tsx'), 'utf-8')).toBe('v2');
  });

  it('--from picks an older run and component filter limits files', async () => {
    await backupFile(DIR, '2026-12-01T00-00-00-000Z', 'Button/Button.tsx', 'b1');
    await backupFile(DIR, '2026-12-01T00-00-00-000Z', 'Card/Card.tsx', 'c1');
    await runRestore(['card'], { cwd: DIR, from: '2026-12-01T00-00-00-000Z', quiet: true });
    expect(await readFile(path.join(OUT, 'Card/Card.tsx'), 'utf-8')).toBe('c1');
    await expect(readFile(path.join(OUT, 'Button/Button.tsx'), 'utf-8')).rejects.toThrow();
  });

  it('--dry-run writes nothing; unknown backup sets exit code 1', async () => {
    await backupFile(DIR, '2026-12-01T00-00-00-000Z', 'Button/Button.tsx', 'b1');
    await runRestore([], { cwd: DIR, dryRun: true, quiet: true });
    await expect(readFile(path.join(OUT, 'Button/Button.tsx'), 'utf-8')).rejects.toThrow();
    await runRestore([], { cwd: DIR, from: 'nope', quiet: true });
    expect(process.exitCode).toBe(1);
  });

  it('prune keeps only the newest N runs', async () => {
    for (let i = 1; i <= 4; i++)
      await backupFile(DIR, `2026-12-0${i}T00-00-00-000Z`, 'A/a.ts', String(i));
    await pruneBackups(DIR, 2);
    expect((await listBackups(DIR)).map((r) => r.timestamp)).toEqual([
      '2026-12-04T00-00-00-000Z',
      '2026-12-03T00-00-00-000Z',
    ]);
  });
});

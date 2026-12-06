import path from 'path';
import { readFile, writeFile } from 'node:fs/promises';
import { backupFile } from './backups';
import { pathExists } from '../utils/fs';

/**
 * A codemod rewrites a user's (possibly edited) generated file so it follows conventions that a
 * newer template introduced — before the 3-way merge runs, so the merge sees fewer, smaller
 * differences. Codemods must be idempotent: return `undefined` when there is nothing to do.
 */
export interface Codemod {
  id: string;
  /** Crucible version that introduced the template change this codemod mirrors. */
  since: string;
  description: string;
  /** Matches manifest hashKeys, e.g. `Button/button.component.ts`. */
  files: RegExp;
  apply(content: string): string | undefined;
}

/** Compare dotted numeric versions (ignores pre-release tags). Returns <0, 0, >0. */
export function compareVersions(a: string, b: string): number {
  const parse = (v: string) =>
    v
      .replace(/^v/, '')
      .split('-')[0]
      .split('.')
      .map((n) => parseInt(n, 10) || 0);
  const [x, y] = [parse(a), parse(b)];
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    const d = (x[i] ?? 0) - (y[i] ?? 0);
    if (d !== 0) return d;
  }
  return 0;
}

const ONPUSH_COMPONENTS = [
  'alert',
  'avatar',
  'badge',
  'breadcrumb',
  'button',
  'card',
  'label',
  'progress',
  'separator',
  'skeleton',
];

export const CODEMODS: Codemod[] = [
  {
    id: 'angular-onpush-presentational',
    since: '1.3.0',
    description: 'Presentational Angular components use ChangeDetectionStrategy.OnPush',
    files: new RegExp(`^[A-Za-z]+/(${ONPUSH_COMPONENTS.join('|')})\\.component\\.ts$`),
    apply(content) {
      if (content.includes('changeDetection:') || !content.includes('standalone: true,')) {
        return undefined;
      }
      let out = content.replace(
        'standalone: true,',
        'standalone: true,\n  changeDetection: ChangeDetectionStrategy.OnPush,',
      );
      if (!/ChangeDetectionStrategy[,\s}]/.test(content.split('@Component')[0])) {
        out = out.replace(/import \{ ?/, 'import { ChangeDetectionStrategy, ');
      }
      return out;
    },
  },
];

export interface CodemodChange {
  codemod: string;
  hashKey: string;
}

export interface RunCodemodsOptions {
  cwd: string;
  outDir: string;
  hashKeys: string[];
  /** Run codemods introduced after this version. */
  from: string;
  /** Optional upper bound (inclusive). */
  to?: string;
  dryRun?: boolean;
  backupTimestamp?: string;
  codemods?: Codemod[];
}

export async function runCodemods(opts: RunCodemodsOptions): Promise<CodemodChange[]> {
  const pending = (opts.codemods ?? CODEMODS).filter(
    (c) =>
      compareVersions(c.since, opts.from) > 0 &&
      (!opts.to || compareVersions(c.since, opts.to) <= 0),
  );
  const changes: CodemodChange[] = [];

  for (const hashKey of opts.hashKeys) {
    const file = path.join(opts.outDir, hashKey);
    if (!(await pathExists(file))) continue;
    let content = await readFile(file, 'utf-8');
    const original = content;
    const applied: string[] = [];

    for (const codemod of pending) {
      if (!codemod.files.test(hashKey)) continue;
      const next = codemod.apply(content);
      if (next !== undefined && next !== content) {
        content = next;
        applied.push(codemod.id);
      }
    }

    if (applied.length === 0) continue;
    if (!opts.dryRun) {
      if (opts.backupTimestamp) await backupFile(opts.cwd, opts.backupTimestamp, hashKey, original);
      await writeFile(file, content, 'utf-8');
    }
    for (const id of applied) changes.push({ codemod: id, hashKey });
  }

  return changes;
}

import { readFileSync, existsSync } from 'node:fs';
import path from 'path';
import { toLF } from '../migrate/merge';

const UTILS_DIR = path.join(__dirname, '../../templates/shared/utils');

/**
 * Expands a list of shared-util names with the utils they import from each other
 * (`import … from './focus-trap'`), so a component can list only the entry util (e.g. `modal`)
 * and still ship every file it needs. Order: requested utils first, then their dependencies.
 */
export function withUtilDependencies(utils: string[], utilsDir: string = UTILS_DIR): string[] {
  const result: string[] = [];
  const queue = [...utils];

  while (queue.length > 0) {
    const name = queue.shift()!;
    if (result.includes(name)) continue;
    result.push(name);

    const file = path.join(utilsDir, `${name}.ts`);
    if (!existsSync(file)) continue;
    const source = readFileSync(file, 'utf-8');
    for (const match of source.matchAll(/from\s+'\.\/([\w-]+)'/g)) queue.push(match[1]);
  }

  return result;
}

/** Shared helpers as component files: `utils/<name>.ts` → source, to be written verbatim. */
export function readUtilFiles(utils: string[]): Record<string, string> {
  const files: Record<string, string> = {};
  for (const util of utils) {
    const src = path.join(UTILS_DIR, `${util}.ts`);
    if (existsSync(src)) files[`utils/${util}.ts`] = toLF(readFileSync(src, 'utf-8'));
  }
  return files;
}

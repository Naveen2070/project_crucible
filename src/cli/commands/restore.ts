import path from 'path';
import { writeFile, mkdir } from 'node:fs/promises';
import ansis from 'ansis';
import { resolveOutputDir } from '../utils/output-dir';
import { listBackups, readBackup, PROJECT_PREFIX } from '../../migrate/backups';

export interface RestoreOptions {
  /** Backup run to restore from (ISO-ish timestamp as printed by `--list`). Default: newest. */
  from?: string;
  list?: boolean;
  dryRun?: boolean;
  json?: boolean;
  cwd?: string;
  quiet?: boolean;
}

/**
 * Puts files saved by `crucible upgrade` (under .crucible/backups/<timestamp>/) back on disk.
 * Only file contents are restored — the manifest is left alone, so a restored file shows up as
 * user-edited / diverged on the next `audit`, which is what it is.
 */
export async function runRestore(components: string[], opts: RestoreOptions = {}) {
  const cwd = path.resolve(process.cwd(), opts.cwd || '.');
  const runs = await listBackups(cwd);

  if (opts.list) {
    if (opts.json) {
      console.log(JSON.stringify(runs, null, 2));
      return;
    }
    if (runs.length === 0) return console.log(ansis.gray('No backups found.'));
    for (const run of runs) {
      console.log(`${ansis.cyan(run.timestamp)}  ${ansis.gray(`${run.files.length} file(s)`)}`);
      for (const f of run.files) console.log(`  ${f}`);
    }
    return;
  }

  const run = opts.from ? runs.find((r) => r.timestamp === opts.from) : runs[0];
  if (!run) {
    console.error(
      ansis.red(opts.from ? `No backup named "${opts.from}".` : 'No backups to restore from.'),
    );
    process.exitCode = 1;
    return;
  }

  const wanted = components.map((c) => c.charAt(0).toUpperCase() + c.slice(1));
  const files = run.files.filter((f) => wanted.length === 0 || wanted.includes(f.split('/')[0]));
  if (files.length === 0) {
    console.error(ansis.red(`Backup ${run.timestamp} has no files for ${wanted.join(', ')}.`));
    process.exitCode = 1;
    return;
  }

  const outDir = path.join(cwd, await resolveOutputDir(cwd));
  for (const hashKey of files) {
    if (opts.dryRun) {
      if (!opts.quiet) console.log(`  ~ ${hashKey}`);
      continue;
    }
    const dest = hashKey.startsWith(PROJECT_PREFIX)
      ? path.join(cwd, hashKey.slice(PROJECT_PREFIX.length))
      : path.join(outDir, hashKey);
    await mkdir(path.dirname(dest), { recursive: true });
    await writeFile(dest, await readBackup(cwd, run.timestamp, hashKey), 'utf-8');
    if (!opts.quiet) console.log(ansis.green(`✓  ${hashKey}`));
  }
  if (!opts.quiet) {
    console.log(
      ansis.gray(
        `\n${files.length} file(s) ${opts.dryRun ? 'would be ' : ''}restored from ${run.timestamp}.`,
      ),
    );
  }
}

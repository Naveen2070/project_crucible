import path from 'path';
import { readFile } from 'node:fs/promises';
import ansis from 'ansis';
import { select } from '@inquirer/prompts';
import { readConfig } from '../../config/reader';
import { hashContent, loadHashes, saveHashes, writeFiles } from '../../scaffold/writer';
import { backupFile, pruneBackups } from '../../migrate/backups';
import { runCodemods } from '../../migrate/codemods';
import { knownBase } from '../../migrate/classify';
import { resolveOutputDir } from '../utils/output-dir';
import { classifyTree, syncEngineVersion, ReportFileState } from '../../migrate/report';
import { mergeThreeWay, mergeThreeWayByHunk, toLF, ConflictHunk } from '../../migrate/merge';
import { pathExists } from '../../utils/fs';
import { getEngineVersion } from '../../components/model';
import { hasConfigChanged, syncTokenFiles } from '../../tokens/sync';
import { Framework, StyleSystem } from '../../core/enums';

export type UpgradeStrategy = 'ours' | 'theirs' | 'merge';

export interface UpgradeOptions {
  framework?: string;
  style?: string;
  stories?: boolean;
  strategy?: UpgradeStrategy;
  yes?: boolean;
  /** Resolve each conflicting hunk one by one instead of a whole-file choice. */
  interactive?: boolean;
  /** Run codemods introduced after this Crucible version. */
  from?: string;
  /** Upper bound for codemods (inclusive). */
  to?: string;
  dryRun?: boolean;
  /** Pre-write backups under `.crucible/backups/<timestamp>/`. Default on; commander's --no-backup sets false. */
  backup?: boolean;
  cwd?: string;
  config?: string;
  quiet?: boolean;
}

function capitalizeFirst(str: string): string {
  return str.charAt(0).toUpperCase() + str.slice(1);
}

function previewHunk(hunk: ConflictHunk): string {
  const fmt = (lines: string[], sign: string, color: (s: string) => string) =>
    (lines.length > 0 ? lines : ['']).map((l) => color(`${sign} ${l}`)).join('\n');
  return [
    ansis.gray(`  @@ line ${hunk.oursLine + 1} (conflict ${hunk.index}/${hunk.total}) @@`),
    fmt(hunk.ours, '-', ansis.red) + ansis.gray('   (yours)'),
    fmt(hunk.theirs, '+', ansis.green) + ansis.gray('   (template)'),
  ].join('\n');
}

async function askHunk(file: string, hunk: ConflictHunk) {
  console.log(`\n${ansis.bold(file)}\n${previewHunk(hunk)}`);
  const choice = await select({
    message: 'Keep which version?',
    choices: [
      { name: 'Yours', value: 'ours' as const },
      { name: 'Template', value: 'theirs' as const },
      { name: 'Both (yours, then template)', value: 'both' as const },
      { name: 'Original generated (base)', value: 'base' as const },
      { name: 'Skip this file', value: 'skip' as const },
    ],
  });
  return choice === 'skip' ? undefined : choice;
}

const LABEL: Record<ReportFileState, string> = {
  clean: 'clean',
  'upstream-updated': 'upstream updated',
  'user-edited': 'user edited',
  diverged: 'diverged',
  orphaned: 'orphaned',
  new: 'new',
};

export async function runUpgrade(components: string[], opts: UpgradeOptions = {}) {
  const cwd = path.resolve(process.cwd(), opts.cwd || '.');
  const configRel = path.relative(
    process.cwd(),
    path.join(cwd, opts.config || 'crucible.config.json'),
  );
  const config = await readConfig(configRel);
  if (opts.style) config.styleSystem = opts.style as StyleSystem;
  const framework = (opts.framework as Framework) || (config.framework as Framework);
  const generateStories = opts.stories ?? config.flags?.stories ?? false;

  const manifest = await loadHashes(cwd);
  const outputDir = await resolveOutputDir(cwd);
  const outDir = path.join(cwd, outputDir);

  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');

  // Codemods first: they rewrite OURS on disk so the classifier/merge below sees their result.
  const fromVersion = opts.from;
  if (fromVersion) {
    const targets =
      components && components.length > 0 ? components.map(capitalizeFirst) : undefined;
    const hashKeys: string[] = [];
    for (const [key, meta] of Object.entries(manifest.files)) {
      if (targets && !targets.includes(key.split('/')[0])) continue;
      const file = path.join(outDir, key);
      if (!(await pathExists(file))) continue;
      // Untouched files get the new template as is; a codemod would only make them look edited.
      const ours = await readFile(file, 'utf-8');
      const base = knownBase(meta, ours);
      if (base === undefined || toLF(base) !== toLF(ours)) hashKeys.push(key);
    }
    const changes = await runCodemods({
      cwd,
      outDir,
      hashKeys,
      from: fromVersion,
      to: opts.to,
      dryRun: opts.dryRun,
      backupTimestamp: opts.backup !== false ? timestamp : undefined,
    });
    if (!opts.quiet) {
      for (const c of changes) {
        console.log(ansis.magenta(`⟳  ${c.hashKey}`) + ansis.gray(` (${c.codemod})`));
      }
      if (changes.length === 0)
        console.log(ansis.gray(`  No codemods to run after ${fromVersion}.`));
    }
  }

  const tree = { cwd, outDir, config, framework, generateStories, manifest };
  const report = await classifyTree({
    ...tree,
    components: components && components.length > 0 ? components.map(capitalizeFirst) : undefined,
  });

  if (!opts.quiet) {
    console.log(ansis.cyan(`\n⚗  Crucible Upgrade — ${outputDir}\n`));
    const parts = (Object.keys(LABEL) as ReportFileState[])
      .map((s) => ({ s, n: report.counts[s] ?? 0 }))
      .filter(({ n }) => n > 0)
      .map(({ s, n }) => `${n} ${LABEL[s]}`);
    console.log(`  ${parts.length > 0 ? parts.join(', ') : 'nothing tracked'}\n`);
  }

  await syncTokenFiles({
    cwd,
    outDir,
    config: { ...config, framework },
    manifest,
    configChanged: await hasConfigChanged(cwd, manifest),
    backupTimestamp: opts.backup !== false ? timestamp : undefined,
    dryRun: opts.dryRun,
    quiet: opts.quiet,
  });

  if (opts.dryRun) {
    for (const f of report.files) {
      if (f.state === 'clean' || f.state === 'orphaned') continue;
      console.log(`  ~ ${f.hashKey} (${LABEL[f.state]})`);
    }
    if ((report.counts.diverged ?? 0) > 0) process.exitCode = 1;
    return;
  }

  let wrote = 0;
  let unresolvedConflicts = 0;

  for (const f of report.files) {
    // orphaned: no template to render against — never touched, never deleted (D6).
    if (f.state === 'orphaned') continue;
    // clean: nothing to write, but record the base if a legacy project had none, so the next
    // template change can be merged (and an untouched helper recognised as such).
    if (f.state === 'clean') {
      const meta = manifest.files[f.hashKey];
      if (meta?.baseContent === undefined && f.base !== undefined) {
        manifest.files[f.hashKey] = {
          ...meta,
          generatedAt: meta?.generatedAt ?? new Date().toISOString(),
          contentHash: hashContent(f.base),
          baseContent: f.base,
        };
        manifest.version = 2;
      }
      continue;
    }

    let finalText: string | undefined;

    if (f.state === 'upstream-updated' || f.state === 'new') {
      finalText = f.theirs;
    } else if (f.state === 'user-edited') {
      // keep OURS — no write, no manifest change
      if (f.base === undefined && !opts.quiet) {
        console.log(
          ansis.yellow(`⚠  ${f.hashKey} kept: it differs from the new template, and there is`) +
            ansis.yellow(` no recorded original to merge from. Compare with \`crucible diff\`.`),
        );
      }
      continue;
    } else {
      // diverged
      if (opts.strategy === 'ours') {
        continue;
      } else if (opts.strategy === 'theirs') {
        finalText = f.theirs;
      } else {
        const merged = mergeThreeWay(f.base ?? '', f.theirs ?? '', f.ours ?? '');
        if (!merged.clean && opts.interactive && !opts.yes && process.stdout.isTTY) {
          const byHunk = await mergeThreeWayByHunk(
            f.base ?? '',
            f.theirs ?? '',
            f.ours ?? '',
            (h) => askHunk(f.hashKey, h),
          );
          if (byHunk.skipped) continue;
          finalText = byHunk.text;
        } else if (merged.clean) {
          finalText = merged.text;
        } else if (opts.yes || !process.stdout.isTTY) {
          finalText = merged.text; // written with <<<<<<< markers; caller must resolve by hand
          unresolvedConflicts++;
        } else {
          const choice = await select({
            message: `Conflict in ${f.hashKey} — how should it be resolved?`,
            choices: [
              { name: 'Keep yours (skip this file)', value: 'ours' as const },
              { name: 'Take theirs (discard your edits)', value: 'theirs' as const },
              { name: 'Write with conflict markers', value: 'markers' as const },
              { name: 'Skip', value: 'skip' as const },
            ],
          });
          if (choice === 'ours' || choice === 'skip') continue;
          if (choice === 'theirs') finalText = f.theirs;
          else {
            finalText = merged.text;
            unresolvedConflicts++;
          }
        }
      }
    }

    if (finalText === undefined) continue;

    if (opts.backup !== false && f.state !== 'new' && f.ours !== undefined) {
      await backupFile(cwd, timestamp, f.hashKey, f.ours);
    }

    const comp = f.hashKey.split('/')[0];
    const filename = f.hashKey.slice(comp.length + 1);
    await writeFiles({ [filename]: finalText }, outDir, comp, {
      cwd,
      force: true,
      quiet: true,
      hashes: manifest,
      baseContent: { [filename]: f.theirs ?? '' }, // BASE is always the pristine upstream render
    });
    wrote++;
    if (!opts.quiet) console.log(ansis.green(`✓  ${f.hashKey}`));
  }

  const behind = await syncEngineVersion(tree);
  await saveHashes(manifest, cwd);
  if (opts.backup !== false) await pruneBackups(cwd);

  if (!opts.quiet) {
    console.log(ansis.gray(`\n${wrote} file(s) written.`));
    if (unresolvedConflicts > 0) {
      console.log(
        ansis.red(`${unresolvedConflicts} file(s) written with unresolved conflict markers.`),
      );
    }
    if (behind.length > 0) {
      const more = behind.length > 5 ? `, … (${behind.length} files)` : '';
      console.log(
        ansis.gray(
          `Engine version stays at v${manifest.engineVersion}, not on v${getEngineVersion()} templates yet: ` +
            behind.slice(0, 5).join(', ') + more,
        ),
      );
    }
    console.log('');
  }

  if (unresolvedConflicts > 0) process.exitCode = 1;
}

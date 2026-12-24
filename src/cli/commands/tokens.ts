import path from 'path';
import ansis from 'ansis';
import { readConfig } from '../../config/reader';
import { syncTokenFiles } from '../../tokens/sync';
import { wantsTailwindTheme } from '../../tokens/tailwind-theme';
import { loadHashes, saveHashes } from '../../scaffold/writer';
import { pruneBackups } from '../../migrate/backups';

export interface TokensOptions {
  /** Regenerate from the config, discarding hand edits (the old file is backed up). */
  force?: boolean;
  /** Apply the config but keep hand edits (used by `crucible theme`). */
  merge?: boolean;
  dryRun?: boolean;
  quiet?: boolean;
  cwd?: string;
}

export async function runTokens(opts: TokensOptions = {}) {
  const cwd = opts.cwd || process.cwd();

  if (!opts.quiet) console.log(ansis.cyan(`\n⚗  Crucible Tokens\n`));

  const config = await readConfig(path.join(cwd, 'crucible.config.json'));
  const manifest = await loadHashes(cwd);

  await syncTokenFiles({
    cwd,
    outDir: path.join(cwd, config.flags?.outputDir ?? 'src/components'),
    config,
    manifest,
    configChanged: !!opts.merge,
    overwrite: opts.force,
    createOnly: !opts.force && !opts.merge,
    create: true,
    backupTimestamp: new Date().toISOString().replace(/[:.]/g, '-'),
    dryRun: opts.dryRun,
    quiet: opts.quiet,
  });

  if (!opts.dryRun) {
    await saveHashes(manifest, cwd);
    await pruneBackups(cwd);
  }
  if (!opts.quiet) {
    if (wantsTailwindTheme(config)) {
      console.log(ansis.gray(`   Import theme.css after Tailwind: @import "tailwindcss"; @import "./components/theme.css";`));
    }
    console.log(ansis.gray(`   Theme: ${config.theme} | Dark mode: ${!!config.darkMode}`));
  }
}

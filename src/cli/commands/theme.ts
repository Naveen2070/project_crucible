import { writeFile } from 'node:fs/promises';
import path from 'path';
import ansis from 'ansis';
import { PRESETS } from '../../themes';
import { ThemePreset, DarkModeStrategy } from '../../core/enums';
import { pathExists, readJson } from '../../utils/fs';
import { runTokens } from './tokens';

export interface ThemeOptions {
  list?: boolean;
  dark?: string;
  colorFormat?: string;
  tailwindTheme?: boolean;
  dryRun?: boolean;
  quiet?: boolean;
  cwd?: string;
}

const DARK_CHOICES = ['auto', 'manual', 'off'];
const FORMATS = ['hex', 'oklch'];

const PRESET_GROUPS = ['color', 'radius', 'spacing', 'typography'] as const;

/**
 * Overrides in `tokens` beat the preset, and `init` writes a full copy of the minimal one. Values
 * still equal to another preset are such copies, not customisations: drop them so the chosen preset
 * shows. Anything edited by hand is kept and reported.
 */
function dropPresetCopies(tokens: Record<string, any>, target: string) {
  const next = { ...tokens };
  const others = Object.entries(PRESETS)
    .filter(([preset]) => preset !== target)
    .map(([, values]) => values as Record<string, Record<string, string>>);
  const same = (a: unknown, b: unknown) => String(a).toLowerCase() === String(b).toLowerCase();
  const kept: string[] = [];
  let dropped = 0;

  for (const group of PRESET_GROUPS) {
    if (!next[group]) continue;
    const entries = Object.entries(next[group]).filter(([key, value]) => {
      const isCopy = others.some((p) => p[group][key] !== undefined && same(p[group][key], value));
      if (isCopy) dropped++;
      else kept.push(`${group}.${key}`);
      return !isCopy;
    });
    if (entries.length) next[group] = Object.fromEntries(entries);
    else delete next[group];
  }
  return { tokens: next, dropped, kept };
}

/**
 * Switch the theme preset, dark mode and colour format in crucible.config.json, then
 * update tokens.css (keeping hand edits) so the change shows up without a second command.
 */
export async function runTheme(name: string | undefined, opts: ThemeOptions = {}) {
  const cwd = path.resolve(process.cwd(), opts.cwd || '.');
  const configPath = path.join(cwd, 'crucible.config.json');
  const log = (msg: string) => {
    if (!opts.quiet) console.log(msg);
  };

  if (!(await pathExists(configPath))) {
    throw new Error(`Config not found: ${configPath}\nRun: crucible init`);
  }
  const raw = (await readJson(configPath)) as Record<string, any>;

  if (opts.list) {
    const current = raw.theme ?? ThemePreset.Minimal;
    for (const [preset, tokens] of Object.entries(PRESETS)) {
      const marker = preset === current ? ansis.green('●') : ' ';
      log(`${marker} ${ansis.cyan(preset.padEnd(10))} primary ${tokens.color.primary}`);
    }
    return;
  }

  if (opts.dark !== undefined && !DARK_CHOICES.includes(opts.dark)) {
    throw new Error(`Invalid --dark "${opts.dark}". Use one of: ${DARK_CHOICES.join(', ')}`);
  }
  if (opts.colorFormat !== undefined && !FORMATS.includes(opts.colorFormat)) {
    throw new Error(`Invalid --color-format "${opts.colorFormat}". Use one of: ${FORMATS.join(', ')}`);
  }
  if (name !== undefined && !(name in PRESETS) && name !== ThemePreset.Custom) {
    throw new Error(`Unknown theme "${name}". Available: ${Object.keys(PRESETS).join(', ')}`);
  }

  const changes: string[] = [];
  const next = { ...raw };

  if (name !== undefined && name !== raw.theme) {
    next.theme = name;
    changes.push(`theme → ${name}`);
  }
  if (name !== undefined && name in PRESETS && raw.tokens) {
    const { tokens, dropped, kept } = dropPresetCopies(raw.tokens, name);
    if (dropped) {
      next.tokens = tokens;
      changes.push(`removed ${dropped} copied preset value(s) from tokens`);
      if (kept.length) changes.push(`kept your own: ${kept.join(', ')}`);
    }
  }
  if (opts.dark !== undefined) {
    if (opts.dark === 'off') {
      next.darkMode = false;
    } else if (opts.dark === DarkModeStrategy.Auto) {
      next.darkMode = true;
    } else {
      // Keep hand-written manual overrides when they already exist.
      const existing = typeof raw.darkMode === 'object' ? raw.darkMode : {};
      next.darkMode = { ...existing, strategy: DarkModeStrategy.Manual };
    }
    changes.push(`darkMode → ${opts.dark}`);
  }
  if (opts.colorFormat !== undefined && opts.colorFormat !== (raw.colorFormat ?? 'hex')) {
    next.colorFormat = opts.colorFormat;
    changes.push(`colorFormat → ${opts.colorFormat}`);
  }
  if (opts.tailwindTheme !== undefined && opts.tailwindTheme !== !!raw.tailwindTheme) {
    next.tailwindTheme = opts.tailwindTheme;
    changes.push(`tailwindTheme → ${opts.tailwindTheme}`);
  }

  if (changes.length === 0) {
    const dark = raw.darkMode ? (typeof raw.darkMode === 'object' ? raw.darkMode.strategy : 'auto') : 'off';
    log(
      ansis.gray(
        `Theme: ${raw.theme ?? 'minimal'} | dark mode: ${dark} | colours: ${raw.colorFormat ?? 'hex'}`,
      ),
    );
    return;
  }

  if (opts.dryRun) {
    log(ansis.green('~ crucible.config.json (would change)'));
    for (const c of changes) log(`   ${c}`);
    return;
  }

  await writeFile(configPath, JSON.stringify(next, null, 2) + '\n', 'utf-8');
  for (const c of changes) log(ansis.green(`✔ ${c}`));
  await runTokens({ merge: true, quiet: opts.quiet, cwd });
}

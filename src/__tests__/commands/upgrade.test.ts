import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFile, writeFile, mkdir, rm, readdir } from 'node:fs/promises';
import path from 'path';

const readJson = (p: string) => readFile(p, 'utf-8').then(JSON.parse);
const writeJson = (p: string, data: unknown) => writeFile(p, JSON.stringify(data, null, 2));
const ensureDir = (p: string) => mkdir(p, { recursive: true });
const remove = (p: string) => rm(p, { recursive: true, force: true });

import { runAdd } from '../../cli/commands/add';
import { runUpgrade } from '../../cli/commands/upgrade';
import { runAudit } from '../../cli/commands/audit';
import { runRestore } from '../../cli/commands/restore';
import { hashContent } from '../../scaffold/writer';
import { getEngineVersion } from '../../components/model';

vi.spyOn(process, 'exit').mockImplementation((code?: string | number | null | undefined) => {
  throw new Error(`Process exited with code ${code}`);
});
vi.spyOn(console, 'log').mockImplementation(() => {});
vi.spyOn(console, 'error').mockImplementation(() => {});
vi.spyOn(console, 'warn').mockImplementation(() => {});

const TEST_DIR = path.resolve(__dirname, '../../../.upgrade-test-temp');
const OUT = 'src/components';

const fullTokens = {
  color: {
    primary: '#000',
    secondary: '#fff',
    surface: '#fff',
    background: '#fff',
    border: '#fff',
    text: '#000',
    textMuted: '#666',
    destructive: '#f00',
    success: '#0f0',
  },
  radius: { sm: '0', md: '0', lg: '0' },
  spacing: { unit: '1px' },
  typography: { fontFamily: 'serif', scaleBase: '1px' },
};

const writeConfig = (extra: Record<string, unknown> = {}) =>
  writeJson(path.join(TEST_DIR, 'crucible.config.json'), {
    version: '1',
    framework: 'react',
    styleSystem: 'css',
    theme: 'minimal',
    tokens: fullTokens,
    features: { hover: true, focusRing: true, motionSafe: true },
    a11y: {
      focusRingStyle: 'solid',
      focusRingColor: '#000',
      focusRingWidth: '1px',
      focusRingOffset: '0px',
      reduceMotion: true,
    },
    flags: { outputDir: OUT, stories: false },
    ...extra,
  });

const add = (components: string[], opts: Record<string, unknown> = {}) =>
  runAdd(components, {
    cwd: TEST_DIR,
    config: 'crucible.config.json',
    quiet: true,
    yes: true,
    ...opts,
  });

const upgrade = (components: string[], opts: Record<string, unknown> = {}) =>
  runUpgrade(components, {
    cwd: TEST_DIR,
    config: 'crucible.config.json',
    yes: true,
    quiet: true,
    ...opts,
  });

const manifestPath = () => path.join(TEST_DIR, '.crucible', 'manifest.json');
const buttonMain = () => path.join(TEST_DIR, OUT, 'Button', 'Button.tsx');

/** Appends `marker` to one line of `content`, leaving every other line (the merge anchors) intact. */
function withLineChanged(content: string, lineIndex: number, marker: string): string {
  const lines = content.split('\n');
  lines[lineIndex] = lines[lineIndex] + marker;
  return lines.join('\n');
}

async function seedDiverged(mode: 'non-overlapping' | 'conflicting') {
  await writeConfig();
  await add(['Button']);
  const real = await readFile(buttonMain(), 'utf-8');
  const lines = real.split('\n');
  expect(lines.length).toBeGreaterThan(5); // needs anchor lines between the two edits

  const idxA = 1;
  const idxB = lines.length - 2;

  const key = 'Button/Button.tsx';
  const manifest = await readJson(manifestPath());

  if (mode === 'non-overlapping') {
    // BASE differs from THEIRS(=real) only at idxA; OURS differs from BASE only at idxB.
    const staleBase = withLineChanged(real, idxA, ' /* was */');
    manifest.files[key].baseContent = staleBase;
    await writeJson(manifestPath(), manifest);
    await writeFile(buttonMain(), withLineChanged(staleBase, idxB, ' /* mine */'));
  } else {
    // BASE and OURS both differ from THEIRS(=real) at the SAME line idxA, with different edits.
    const staleBase = withLineChanged(real, idxA, ' /* was */');
    manifest.files[key].baseContent = staleBase;
    await writeJson(manifestPath(), manifest);
    await writeFile(buttonMain(), withLineChanged(real, idxA, ' /* mine, different */'));
  }
  return { real, idxA, idxB };
}

describe('runUpgrade', () => {
  beforeEach(async () => {
    await ensureDir(TEST_DIR);
    vi.clearAllMocks();
    process.exitCode = undefined;
  });

  afterEach(async () => {
    await remove(TEST_DIR);
    process.exitCode = undefined;
  });

  it('clean: leaves the file untouched, exit 0', async () => {
    await writeConfig();
    await add(['Button']);
    const before = await readFile(buttonMain(), 'utf-8');
    await upgrade(['Button']);
    expect(await readFile(buttonMain(), 'utf-8')).toBe(before);
    expect(process.exitCode).toBeUndefined();
  });

  it('user-edited: keeps OURS, does not touch disk or manifest baseContent', async () => {
    await writeConfig();
    await add(['Button']);
    const edited = (await readFile(buttonMain(), 'utf-8')) + '\n// my edit\n';
    await writeFile(buttonMain(), edited);
    const manifestBefore = await readJson(manifestPath());

    await upgrade(['Button']);

    expect(await readFile(buttonMain(), 'utf-8')).toBe(edited);
    const manifestAfter = await readJson(manifestPath());
    expect(manifestAfter.files['Button/Button.tsx'].baseContent).toBe(
      manifestBefore.files['Button/Button.tsx'].baseContent,
    );
  });

  it('upstream-updated: writes THEIRS and refreshes baseContent', async () => {
    await writeConfig();
    await add(['Button']);
    const real = await readFile(buttonMain(), 'utf-8');
    const key = 'Button/Button.tsx';
    const manifest = await readJson(manifestPath());
    const staleBase = '// stale\n' + manifest.files[key].baseContent;
    manifest.files[key].baseContent = staleBase;
    await writeJson(manifestPath(), manifest);
    await writeFile(buttonMain(), staleBase); // disk matches the (stale) base — untouched by user

    await upgrade(['Button']);

    expect(await readFile(buttonMain(), 'utf-8')).toBe(real);
    const after = await readJson(manifestPath());
    expect(after.files[key].baseContent).toBe(real);
  });

  it('diverged, non-overlapping edits: auto-merges cleanly, exit 0', async () => {
    const { real, idxB } = await seedDiverged('non-overlapping');
    await upgrade(['Button']);

    const merged = await readFile(buttonMain(), 'utf-8');
    expect(merged).not.toContain('<<<<<<<');
    // idxA reverted to THEIRS, idxB's user edit preserved
    const mergedLines = merged.split('\n');
    const realLines = real.split('\n');
    expect(mergedLines[idxB]).toBe(realLines[idxB] + ' /* mine */');
    expect(process.exitCode).toBeUndefined();
  });

  it('after a clean merge, baseContent is THEIRS (not the merged text) and a re-run keeps user edits', async () => {
    const { real, idxB } = await seedDiverged('non-overlapping');
    await upgrade(['Button']);

    const key = 'Button/Button.tsx';
    const manifest = await readJson(manifestPath());
    expect(manifest.files[key].baseContent).toBe(real);

    const merged = await readFile(buttonMain(), 'utf-8');
    expect(merged.split('\n')[idxB]).toContain('/* mine */');

    // Second run: disk is user-edited relative to the new base, so it must be left alone.
    await upgrade(['Button']);
    expect(await readFile(buttonMain(), 'utf-8')).toBe(merged);
  });

  it('after a conflict-marker write, baseContent is THEIRS and a re-run does not clobber the file', async () => {
    const { real } = await seedDiverged('conflicting');
    await upgrade(['Button'], { yes: true });

    const key = 'Button/Button.tsx';
    const manifest = await readJson(manifestPath());
    expect(manifest.files[key].baseContent).toBe(real);

    const written = await readFile(buttonMain(), 'utf-8');
    process.exitCode = undefined;
    await upgrade(['Button'], { yes: true });
    expect(await readFile(buttonMain(), 'utf-8')).toBe(written);
  });

  it('diverged, conflicting edits with --yes: writes markers, exit 1', async () => {
    await seedDiverged('conflicting');
    await upgrade(['Button'], { yes: true });

    const written = await readFile(buttonMain(), 'utf-8');
    expect(written).toContain('<<<<<<<');
    expect(written).toContain('|||||||');
    expect(written).toContain('=======');
    expect(written).toContain('>>>>>>>');
    expect(process.exitCode).toBe(1);
  });

  it('--strategy ours on a conflict: leaves disk untouched', async () => {
    await seedDiverged('conflicting');
    const before = await readFile(buttonMain(), 'utf-8');
    await upgrade(['Button'], { strategy: 'ours' });
    expect(await readFile(buttonMain(), 'utf-8')).toBe(before);
  });

  it('--strategy theirs on a conflict: overwrites with THEIRS, discarding the user edit', async () => {
    const { real } = await seedDiverged('conflicting');
    await upgrade(['Button'], { strategy: 'theirs' });
    expect(await readFile(buttonMain(), 'utf-8')).toBe(real);
  });

  it('--dry-run makes no changes to disk or manifest', async () => {
    await seedDiverged('non-overlapping');
    const diskBefore = await readFile(buttonMain(), 'utf-8');
    const manifestBefore = await readFile(manifestPath(), 'utf-8');

    await upgrade(['Button'], { dryRun: true });

    expect(await readFile(buttonMain(), 'utf-8')).toBe(diskBefore);
    expect(await readFile(manifestPath(), 'utf-8')).toBe(manifestBefore);
  });

  it('backs up the pre-write disk content before an overwrite', async () => {
    await writeConfig();
    await add(['Button']);
    const key = 'Button/Button.tsx';
    const manifest = await readJson(manifestPath());
    manifest.files[key].baseContent = '// stale\n' + manifest.files[key].baseContent;
    await writeJson(manifestPath(), manifest);
    const staleDisk = '// stale\n' + (await readFile(buttonMain(), 'utf-8'));
    await writeFile(buttonMain(), staleDisk);

    await upgrade(['Button']);

    const backupsDir = path.join(TEST_DIR, '.crucible', 'backups');
    const runs = await readdir(backupsDir);
    expect(runs.length).toBeGreaterThanOrEqual(1);
    const backedUp = await readFile(
      path.join(backupsDir, runs[0], 'Button', 'Button.tsx'),
      'utf-8',
    );
    expect(backedUp).toBe(staleDisk);
  });

  it('never touches or deletes an orphaned manifest entry', async () => {
    await writeConfig();
    await add(['Button']);
    const manifest = await readJson(manifestPath());
    manifest.files['GhostComp/Ghost.tsx'] = {
      contentHash: 'x',
      generatedAt: 'now',
      baseContent: 'x',
    };
    await writeJson(manifestPath(), manifest);

    await upgrade([]);

    const after = await readJson(manifestPath());
    expect(after.files['GhostComp/Ghost.tsx']).toEqual(manifest.files['GhostComp/Ghost.tsx']);
  });
});

describe('add --upgrade-safe', () => {
  beforeEach(async () => {
    await ensureDir(TEST_DIR);
    vi.clearAllMocks();
    process.exitCode = undefined;
  });
  afterEach(async () => {
    await remove(TEST_DIR);
    process.exitCode = undefined;
  });

  it('scaffolds components that are not installed yet', async () => {
    await writeConfig();
    await add(['Button'], { upgradeSafe: true });
    expect(await readFile(buttonMain(), 'utf-8')).toContain('Button');
  });

  it('merges an installed component and keeps the user edit', async () => {
    await seedDiverged('non-overlapping');
    await add(['Button'], { upgradeSafe: true });
    const after = await readFile(buttonMain(), 'utf-8');
    expect(after).toContain('/* mine */');
    expect(after).not.toContain('/* was */');
  });

  it('--dry-run previews without touching the file', async () => {
    await seedDiverged('non-overlapping');
    const before = await readFile(buttonMain(), 'utf-8');
    await add(['Button'], { upgradeSafe: true, dryRun: true });
    expect(await readFile(buttonMain(), 'utf-8')).toBe(before);
  });

  it('backs the file up before merging', async () => {
    await seedDiverged('non-overlapping');
    await add(['Button'], { upgradeSafe: true });
    const runs = await readdir(path.join(TEST_DIR, '.crucible', 'backups'));
    expect(runs.length).toBeGreaterThan(0);
  });

  it('cannot be combined with --force', async () => {
    await writeConfig();
    await expect(add(['Button'], { upgradeSafe: true, force: true })).rejects.toThrow(/exited/);
  });
});

describe('upgrade: legacy (1.2.2) projects and shared helpers', () => {
  beforeEach(async () => {
    await ensureDir(TEST_DIR);
    vi.clearAllMocks();
    process.exitCode = undefined;
  });
  afterEach(async () => {
    await remove(TEST_DIR);
    process.exitCode = undefined;
  });

  const file = (key: string) => path.join(TEST_DIR, OUT, key);
  const read = (key: string) => readFile(file(key), 'utf-8');
  const MODAL_UTILS = ['dismiss', 'focus-trap', 'focusable', 'modal', 'scroll-lock'];

  /** 1.2.2 manifest shape: no version, only contentHash/generatedAt, and no entry for utils. */
  async function makeLegacy() {
    const manifest = await readJson(manifestPath());
    delete manifest.version;
    for (const [key, meta] of Object.entries<any>(manifest.files)) {
      if (key.includes('/utils/')) delete manifest.files[key];
      else manifest.files[key] = { contentHash: meta.contentHash, generatedAt: meta.generatedAt };
    }
    await writeJson(manifestPath(), manifest);
  }

  /** Pretend `key` was generated by an older template. */
  async function makeStale(key: string, stale: string, onDisk = stale) {
    const manifest = await readJson(manifestPath());
    manifest.files[key].contentHash = hashContent(stale);
    if (manifest.files[key].baseContent) manifest.files[key].baseContent = stale;
    await writeJson(manifestPath(), manifest);
    await writeFile(file(key), onDisk);
  }

  it.each([
    ['LF', (s: string) => s],
    ['CRLF checkout', (s: string) => s.replace(/\n/g, '\r\n')],
  ])('updates an untouched legacy file (%s), backs it up and records its base', async (_n, eol) => {
    await writeConfig();
    await add(['Button']);
    const real = await read('Button/Button.tsx');
    await makeLegacy();
    const onDisk = eol('// old template\n' + real);
    await makeStale('Button/Button.tsx', '// old template\n' + real, onDisk);

    await upgrade([]);

    expect(await read('Button/Button.tsx')).toBe(real);
    const manifest = await readJson(manifestPath());
    expect(manifest.files['Button/Button.tsx'].baseContent).toBe(real);
    await runRestore([], { cwd: TEST_DIR, quiet: true });
    expect(await read('Button/Button.tsx')).toBe(onDisk);
  });

  it('never overwrites an edited legacy file, but still updates its siblings and says so', async () => {
    await writeConfig();
    await add(['Dialog']);
    const css = await read('Dialog/Dialog.module.css');
    await makeLegacy();
    await makeStale('Dialog/Dialog.module.css', '/* old */\n' + css);
    const edited = '// my edit\n' + (await read('Dialog/Dialog.tsx'));
    await writeFile(file('Dialog/Dialog.tsx'), edited);

    await upgrade([], { quiet: false });

    expect(await read('Dialog/Dialog.tsx')).toBe(edited);
    expect(await read('Dialog/Dialog.module.css')).toBe(css);
    const out = vi.mocked(console.log).mock.calls.map((c) => c[0]).join('\n');
    expect(out).toMatch(/kept.*Dialog\/Dialog\.tsx|Dialog\/Dialog\.tsx.*kept/);
  });

  it('records the base of legacy files that are already current, without touching them', async () => {
    await writeConfig();
    await add(['Table']);
    await makeLegacy();
    await upgrade([]);
    const { files, version } = await readJson(manifestPath());
    expect(version).toBe(2);
    for (const key of ['Table/Table.tsx', 'Table/utils/virtualizer.ts']) {
      expect(files[key].baseContent).toBe(await read(key));
      expect(files[key].contentHash).toBe(hashContent(await read(key)));
    }
  });

  it.each(['react', 'vue', 'angular'])('%s: delivers and tracks missing helpers', async (framework) => {
    await writeConfig({ framework });
    await add(['Dialog'], { framework });
    await makeLegacy();
    await remove(file('Dialog/utils'));

    await upgrade([], { dryRun: true });
    expect(await readdir(file('Dialog'))).not.toContain('utils');

    await upgrade([]);
    expect((await readdir(file('Dialog/utils'))).sort()).toEqual(MODAL_UTILS.map((u) => u + '.ts'));

    vi.mocked(console.log).mockClear();
    await runAudit([], { cwd: TEST_DIR, config: 'crucible.config.json', json: true });
    const { counts } = JSON.parse(vi.mocked(console.log).mock.calls.at(-1)![0]);
    expect(Object.keys(counts)).toEqual(['clean']);
  });

  it('react-native: updates untouched legacy files and adds no helpers', async () => {
    await writeConfig({ framework: 'react-native', styleSystem: 'stylesheet' });
    await add(['Dialog'], { framework: 'react-native' });
    const real = await read('Dialog/Dialog.tsx');
    await makeLegacy();
    await makeStale('Dialog/Dialog.tsx', '// old\n' + real);
    await upgrade([]);
    expect(await read('Dialog/Dialog.tsx')).toBe(real);
    expect(await readdir(file('Dialog'))).not.toContain('utils');
  });

  it('keeps an edited legacy helper (no hash recorded) on upgrade and on a plain update', async () => {
    await writeConfig();
    await add(['Table']);
    await makeLegacy();
    const key = 'Table/utils/virtualizer.ts';
    const edited = (await read(key)) + '// my tweak\n';
    await writeFile(file(key), edited);
    await remove(file('Table/utils/table-sorter.ts'));

    await upgrade([]);
    expect(await read(key)).toBe(edited);
    expect(await read('Table/utils/table-sorter.ts')).toContain('export');

    await add(['Table']);
    expect(await read(key)).toBe(edited);
    await add(['Table'], { force: true });
    expect(await read(key)).not.toBe(edited);
  });

  it('tracked helper: updated when untouched, merged when edited', async () => {
    await writeConfig();
    await add(['Dialog']);
    const dismiss = await read('Dialog/utils/dismiss.ts');
    const modal = await read('Dialog/utils/modal.ts');
    await makeStale('Dialog/utils/dismiss.ts', '// old\n' + dismiss);
    await makeStale('Dialog/utils/modal.ts', '// old\n' + modal, '// old\n' + modal + '// mine\n');

    await upgrade([]);

    expect(await read('Dialog/utils/dismiss.ts')).toBe(dismiss);
    expect(await read('Dialog/utils/modal.ts')).toBe(modal + '// mine\n');
    await add(['Dialog']); // plain add/update must not drop the edit either
    expect(await read('Dialog/utils/modal.ts')).toBe(modal + '// mine\n');
  });

  it.each(['ours', 'merge'] as const)(
    'delivers helpers when the component itself conflicts (--strategy %s)',
    async (strategy) => {
      await writeConfig();
      await add(['Dialog']);
      const real = await read('Dialog/Dialog.tsx');
      const mine = withLineChanged(real, 1, ' /* mine */');
      await makeStale('Dialog/Dialog.tsx', withLineChanged(real, 1, ' /* was */'), mine);
      await remove(file('Dialog/utils'));

      await upgrade([], { strategy });

      const after = await read('Dialog/Dialog.tsx');
      if (strategy === 'ours') expect(after).toBe(mine);
      else expect(after).toContain('<<<<<<<');
      expect(await readdir(file('Dialog/utils'))).toHaveLength(MODAL_UTILS.length);
    },
  );

  it('add --dry-run does not write helpers', async () => {
    await writeConfig();
    await add(['Dialog'], { dryRun: true });
    await expect(readdir(file('Dialog'))).rejects.toThrow();
  });

  it('--from: codemods leave untouched files to the upgrade itself', async () => {
    await writeConfig({ framework: 'angular' });
    await add(['Button'], { framework: 'angular' });
    const key = 'Button/button.component.ts';
    const real = await read(key);
    await makeLegacy();
    const old = real
      .replace(/\n *changeDetection:.*/, '')
      .replace(/ChangeDetectionStrategy,\s*/, '')
      .replace('export class', '// old template\nexport class');
    expect(old).not.toContain('ChangeDetectionStrategy');
    await makeStale(key, old);

    await upgrade([], { from: '1.2.2' });
    expect(await read(key)).toBe(real);
  });

  it('Vue < 3.5: upgrade does not switch files to useId()', async () => {
    await writeJson(path.join(TEST_DIR, 'package.json'), { dependencies: { vue: '^3.4.0' } });
    await writeConfig({ framework: 'vue' });
    await add(['Input'], { framework: 'vue' });
    const before = await read('Input/Input.vue');
    expect(before).not.toContain('useId()');
    await makeLegacy();
    await upgrade([]);
    expect(await read('Input/Input.vue')).toBe(before);
  });

  describe('engineVersion', () => {
    const OLD = '0.0.1';
    const engine = async () => (await readJson(manifestPath())).engineVersion;
    const setOld = async () => {
      const manifest = await readJson(manifestPath());
      await writeJson(manifestPath(), { ...manifest, engineVersion: OLD });
    };

    it('advances once every component is on the current templates, not after a partial upgrade', async () => {
      await writeConfig();
      await add(['Button', 'Card']);
      await makeStale('Button/Button.tsx', '// old\n' + (await read('Button/Button.tsx')));
      await makeStale('Card/Card.tsx', '// old\n' + (await read('Card/Card.tsx')));
      await setOld();

      await upgrade([], { dryRun: true });
      expect(await engine()).toBe(OLD);
      await upgrade(['Button']);
      expect(await engine()).toBe(OLD);
      await upgrade(['Card']);
      expect(await engine()).toBe(getEngineVersion());
    });

    it('stays while an edited legacy file cannot be compared with the template', async () => {
      await writeConfig();
      await add(['Button']);
      await makeLegacy();
      await setOld();
      await writeFile(file('Button/Button.tsx'), '// mine\n' + (await read('Button/Button.tsx')));
      await upgrade([], { quiet: false });
      expect(await engine()).toBe(OLD);
      const out = vi.mocked(console.log).mock.calls.map((c) => c[0]).join('\n');
      expect(out).toMatch(/stays at v0\.0\.1[\s\S]*Button\/Button\.tsx/);

      await add(['Button'], { force: true });
      expect(await engine()).toBe(getEngineVersion());
    });

    it('stays while conflict markers are unresolved, advances after they are resolved', async () => {
      await seedDiverged('conflicting');
      await setOld();
      await upgrade([]);
      expect(await engine()).toBe(OLD);
      await upgrade([]);
      expect(await engine()).toBe(OLD);
      await writeFile(buttonMain(), '// resolved by hand\n');
      await upgrade([]);
      expect(await engine()).toBe(getEngineVersion());
    });

    it('stays when a diverged file is kept, advances when it is merged', async () => {
      await seedDiverged('non-overlapping');
      await setOld();
      await upgrade([], { strategy: 'ours' });
      expect(await engine()).toBe(OLD);
      await upgrade([]);
      expect(await engine()).toBe(getEngineVersion());
    });

    it('adding a component does not claim the older ones were upgraded', async () => {
      await writeConfig();
      await add(['Button']);
      await makeStale('Button/Button.tsx', '// old\n' + (await read('Button/Button.tsx')));
      await setOld();
      await add(['Card']);
      expect(await engine()).toBe(OLD);
      await add(['Button']); // untouched, so a plain add/update brings it up to date
      expect(await engine()).toBe(getEngineVersion());
    });
  });

  describe('token files generated by an older version', () => {
    const tokens = () => path.join(TEST_DIR, 'public/__generated__/tokens.css');
    const withoutSlider = (css: string) => css.replace(/^ *--slider-.*\r?\n/gm, '');
    /** Drop every --slider-* variable, as in a 1.2.2 file, and hand-edit another one. */
    async function ageTokens(p: string) {
      const old = withoutSlider(await readFile(p, 'utf-8')).replace(/--button-font-weight: [^;]*;/, '--button-font-weight: 900; /* mine */');
      expect(old).not.toContain('--slider-');
      await writeFile(p, old);
      return old;
    }
    const names = (css: string) => [...css.matchAll(/(--[\w-]+)\s*:/g)].map((m) => m[1]);

    it.each(['add', 'upgrade'])('%s adds only the missing variables and keeps edits', async (cmd) => {
      await writeConfig({ darkMode: { strategy: 'manual' } });
      await add(['Button']);
      const fresh = await readFile(tokens(), 'utf-8');
      const old = await ageTokens(tokens());
      const run = (o = {}) => (cmd === 'add' ? add(['Slider'], o) : upgrade([], o));

      await run({ dryRun: true });
      expect(await readFile(tokens(), 'utf-8')).toBe(old);

      await run();
      const after = await readFile(tokens(), 'utf-8');
      expect(withoutSlider(after)).toBe(old);
      expect(names(after).sort()).toEqual(names(fresh).sort());

      await run();
      expect(await readFile(tokens(), 'utf-8')).toBe(after);
    });

    it('tops up the Tailwind theme.css too', async () => {
      await writeConfig({ styleSystem: 'tailwind', tailwindTheme: true });
      await add(['Button']);
      const theme = path.join(TEST_DIR, OUT, 'theme.css');
      const old = await ageTokens(theme);
      await upgrade([]);
      const after = await readFile(theme, 'utf-8');
      expect(withoutSlider(after)).toBe(old);
      expect(after).toContain('--slider-gap:');
    });

    it('a CRLF checkout of the config is not a config change that resets tokens.css', async () => {
      await writeConfig();
      await add(['Button']);
      const old = await ageTokens(tokens());
      const config = path.join(TEST_DIR, 'crucible.config.json');
      await writeFile(config, (await readFile(config, 'utf-8')).replace(/\n/g, '\r\n'));
      await add(['Slider']);
      expect(withoutSlider(await readFile(tokens(), 'utf-8'))).toBe(old);
    });

    it('react-native: never touches a tokens.css of the user in the project root', async () => {
      await writeConfig({ framework: 'react-native', styleSystem: 'stylesheet' });
      await add(['Button'], { framework: 'react-native' });
      await writeFile(path.join(TEST_DIR, 'tokens.css'), 'mine');
      await upgrade([]);
      expect(await readFile(path.join(TEST_DIR, 'tokens.css'), 'utf-8')).toBe('mine');
    });
  });
});

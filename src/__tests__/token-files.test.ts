import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import path from 'path';
import postcss from 'postcss';
import * as sass from 'sass';
import { runAdd } from '../cli/commands/add';
import { runUpgrade } from '../cli/commands/upgrade';
import { runTokens } from '../cli/commands/tokens';
import { runTheme } from '../cli/commands/theme';
import { runRestore } from '../cli/commands/restore';
import { listBackups } from '../migrate/backups';
import { resolveTokens } from '../tokens/resolver';
import { buildComponentModel } from '../components/model';
import { renderComponent } from '../templates/engine';
import { minimalTokens } from '../themes/minimal';
import { FRAMEWORK_STYLE_SYSTEMS } from '../registry/frameworks';
import { registry } from '../registry/components';

const log = vi.spyOn(console, 'log').mockImplementation(() => {});
vi.spyOn(console, 'warn').mockImplementation(() => {});
vi.spyOn(console, 'error').mockImplementation(() => {});

const DIR = path.resolve(__dirname, '../../.token-files-test-temp');
const TOKENS = path.join(DIR, 'public/__generated__/tokens.css');
const MANIFEST = path.join(DIR, '.crucible/manifest.json');
const read = (p = TOKENS) => readFile(p, 'utf-8');
const readJson = async (p: string) => JSON.parse(await read(p));

const cfg = (extra: Record<string, any> = {}) => ({
  version: '1',
  framework: 'react',
  styleSystem: 'css',
  theme: 'minimal',
  darkMode: false,
  tokens: structuredClone(minimalTokens) as any,
  features: { hover: true, focusRing: true, motionSafe: true },
  a11y: {},
  flags: { outputDir: 'src/components', stories: false },
  ...extra,
});
const setConfig = (c: any) =>
  writeFile(path.join(DIR, 'crucible.config.json'), JSON.stringify(c, null, 2));
const withColors = (color: Record<string, string>, extra = {}) => {
  const c = cfg(extra);
  Object.assign(c.tokens.color, color);
  return c;
};
const add = (opts: Record<string, any> = {}, names = ['Button']) =>
  runAdd(names, { cwd: DIR, config: 'crucible.config.json', yes: true, quiet: true, ...opts });
const upgrade = (opts: Record<string, any> = {}) =>
  runUpgrade([], { cwd: DIR, config: 'crucible.config.json', yes: true, quiet: true, ...opts });
const edit = async (from: string | RegExp, to: string, p = TOKENS) => {
  const css = await read(p);
  const next = css.replace(from, to);
  expect(next).not.toBe(css);
  await writeFile(p, next);
};
/** As written by 1.2.2: nothing about the token files in the manifest. */
const forgetOriginal = async () => {
  const { tokens: _tokens, ...rest } = await readJson(MANIFEST);
  await writeFile(MANIFEST, JSON.stringify(rest));
};
/** selector path → variables, e.g. ':root' or '@media (prefers-color-scheme: dark) :root'. */
function scopes(css: string) {
  const out: Record<string, Record<string, string>> = {};
  postcss.parse(css).walkDecls((d) => {
    const names: string[] = [];
    for (let n: any = d.parent; n && n.type !== 'root'; n = n.parent)
      names.unshift(n.type === 'atrule' ? `@${n.name} ${n.params}` : n.selector);
    (out[names.join(' ')] ??= {})[d.prop] = d.value;
  });
  return out;
}
const AUTO = '@media (prefers-color-scheme: dark) :root';

beforeEach(async () => {
  await rm(DIR, { recursive: true, force: true });
  await mkdir(DIR, { recursive: true });
  log.mockClear();
});
afterEach(() => rm(DIR, { recursive: true, force: true }));

describe('dark mode output', () => {
  it('tokens.css puts automatic dark values under :root', async () => {
    await setConfig(cfg({ darkMode: true }));
    await add();
    const css = scopes(await read());
    expect(Object.keys(css)).toEqual([':root', AUTO]);
    expect(css[AUTO]).toEqual(resolveTokens(cfg({ darkMode: true }) as any).darkCssVars);
  });

  // Component styles are scoped (CSS modules, Vue scoped, Angular), so global tokens there were
  // dead code at best; in React they overrode .dark from tokens.css.
  it('component styles compile and never redeclare global tokens', async () => {
    for (const framework of ['react', 'vue', 'angular'])
      for (const styleSystem of FRAMEWORK_STYLE_SYSTEMS[framework])
        for (const darkMode of [true, { strategy: 'manual' }])
          for (const name of Object.keys(registry)) {
            const config = cfg({ framework, styleSystem, darkMode }) as any;
            const files = await renderComponent(
              buildComponentModel(name, resolveTokens(config), config, false),
            );
            for (const [file, content] of Object.entries(files)) {
              if (file.endsWith('.md')) continue;
              expect(content, `${framework}/${styleSystem}/${file}`).not.toMatch(/--color-text:/);
              const scss = file.endsWith('.scss')
                ? content
                : content.match(/<style[^>]*lang="scss"[^>]*>([\s\S]*)<\/style>/)?.[1];
              if (scss) expect(() => sass.compileString(scss), file).not.toThrow();
            }
          }
  }, 60_000);

  it.each(['add', 'upgrade'])('%s repairs the broken block of 1.2.2 and keeps edits in it', async (cmd) => {
    await setConfig(cfg({ darkMode: true }));
    await add();
    const fresh = await read();
    const broken = fresh.replace(
      /(@media[^{]*\{\n) *:root \{\n([\s\S]*?)\n *\}\n\}/,
      (_m, head, body) => head + body.replace(/^ {4}/gm, '  ') + '\n}',
    );
    expect(Object.keys(scopes(broken))).toEqual([':root', '@media (prefers-color-scheme: dark)']);
    await forgetOriginal();
    await writeFile(TOKENS, broken);
    const run = () => (cmd === 'add' ? add({}, ['Badge']) : upgrade());
    await run();
    expect(scopes(await read())).toEqual(scopes(fresh));

    await forgetOriginal();
    await writeFile(TOKENS, broken.replace('--color-text: #f1f5f9;', '--color-text: #eee; /* mine */'));
    await run();
    const css = scopes(await read());
    expect(css[AUTO]).toEqual({ ...scopes(fresh)[AUTO], '--color-text': '#eee' });
    expect(await read()).toContain('/* mine */');
  });

  it('does not put back a dark block the user replaced with their own selector', async () => {
    await setConfig(cfg({ darkMode: true }));
    await add();
    await forgetOriginal();
    await edit(/@media[\s\S]*$/, '[data-theme=dark] {\n  --color-text: #eee;\n}\n');
    const before = await read();
    await upgrade();
    expect(await read()).toBe(before);
  });
});

describe('config change with hand edits', () => {
  // 1.2.2 left no original; the previous values were the preset's, so they are still recognised.
  it.each([
    ['recorded original', false],
    ['legacy project', true],
  ])('%s: edits stay, everything else follows the config', async (_n, legacy) => {
    await setConfig(cfg());
    await add();
    if (legacy) await forgetOriginal();
    await edit(/--color-secondary: [^;]+;/, '--color-secondary: #123456; /* mine */');
    await edit(/--button-font-weight: [^;]+;/, '--button-font-weight: 900;');
    await edit('--spacing-unit: 4px;', '--spacing-unit: 4px;\n  --my-own: 1px;');
    const own = '\n:root {\n  --color-primary: #6C63FF;\n  --extra: 2px;\n}\n[data-x] {\n  --color-text: red;\n}\n';
    await writeFile(TOKENS, (await read()).trimEnd() + '\n' + own);

    // Changes the lines on both sides of an edited one, and turns dark mode on.
    const next = withColors({ primary: '#111111', surface: '#222222' }, { darkMode: true });
    await setConfig(next);
    await add();

    const text = await read();
    const css = scopes(text);
    const want = resolveTokens(next as any);
    expect(css[':root']).toEqual({
      ...want.cssVars,
      '--color-secondary': '#123456',
      '--button-font-weight': '900',
      '--my-own': '1px',
      // the user's own second :root block, untouched
      '--color-primary': '#6C63FF',
      '--extra': '2px',
    });
    expect(text).toContain('--color-primary: #111111;');
    expect(text).toContain('/* mine */');
    expect(text).toContain(own.trim());
    expect(css[AUTO]).toEqual(want.darkCssVars);

    await add();
    expect(await read()).toBe(text);
  });

  it('CRLF file: merged the same way, line endings kept', async () => {
    await setConfig(cfg());
    await add();
    await edit('--button-font-weight: 500;', '--button-font-weight: 900;');
    await writeFile(TOKENS, (await read()).replace(/\n/g, '\r\n'));
    await setConfig(withColors({ primary: '#111111' }));
    await add();
    const text = await read();
    expect(text.replace(/\r\n/g, '')).not.toContain('\n');
    expect(scopes(text)[':root']).toMatchObject({ '--button-font-weight': '900', '--color-primary': '#111111' });
  });

  it('an edit the config also changed is kept and reported', async () => {
    await setConfig(cfg());
    await add();
    await edit(/--color-primary: [^;]+;/, '--color-primary: #abcdef;');
    await setConfig(withColors({ primary: '#111111' }));
    await add({ quiet: false });
    expect(await read()).toContain('--color-primary: #abcdef;');
    const out = log.mock.calls.map((c) => c[0]).join('\n');
    expect(out).toMatch(/kept 1 value\(s\).*--color-primary/);
  });

  it('switching dark strategy or turning it off keeps edited dark values visible', async () => {
    await setConfig(cfg({ darkMode: true }));
    await add();
    await edit('--color-text: #f1f5f9;', '--color-text: #eee;');
    await setConfig(cfg({ darkMode: { strategy: 'manual' } }));
    await add();
    let css = scopes(await read());
    expect(Object.keys(css)).toEqual([':root', '.dark']);
    expect(css['.dark']['--color-text']).toBe('#eee');

    await setConfig(cfg());
    await add();
    css = scopes(await read());
    expect(Object.keys(css)).toEqual([':root']);
    expect(await read()).toMatch(/\/\*[^*]*--color-text: #eee;[^*]*\*\//);
  });

  it('legacy: a value it cannot attribute is kept and reported, and the old file is backed up', async () => {
    await setConfig(withColors({ primary: '#aa0000' }));
    await add();
    await forgetOriginal();
    const before = await read();
    await setConfig(withColors({ primary: '#00aa00', success: '#0000aa' }));
    await add({ quiet: false });
    const css = scopes(await read())[':root'];
    expect(css['--color-primary']).toBe('#aa0000');
    expect(css['--color-success']).toBe('#0000aa');
    expect(log.mock.calls.map((c) => c[0]).join('\n')).toContain('--color-primary');
    await runRestore([], { cwd: DIR, quiet: true });
    expect(await read()).toBe(before);
  });

  it('a one-off --theme does not restyle an existing file; --dry-run writes nothing', async () => {
    await setConfig(cfg({ tokens: undefined }));
    await add();
    const before = await read();
    await add({ theme: 'soft' }, ['Badge']);
    expect(await read()).toBe(before);
    await setConfig(cfg({ theme: 'soft', tokens: undefined }));
    await add({ dryRun: true });
    expect(await read()).toBe(before);
  });

  it('leaves files alone that are minified or not from Crucible', async () => {
    await setConfig(cfg());
    await add();
    await setConfig(withColors({ primary: '#111111' }));
    for (const css of [(await read()).replace(/\n\s*/g, ''), ':root { --mine: 1; }\n']) {
      await forgetOriginal();
      await writeFile(TOKENS, css);
      await upgrade();
      expect(await read()).toBe(css);
    }
  });

  it('theme.css and the React Native files merge too', async () => {
    const cases = [
      [{ styleSystem: 'tailwind', tailwindTheme: true }, 'src/components/theme.css', '--color-secondary: #F3F2FF', '--color-secondary: #123456'],
      [{ framework: 'react-native', styleSystem: 'stylesheet' }, 'theme.ts', '"colorSecondary": "#F3F2FF"', '"colorSecondary": "#123456"'],
      [{ framework: 'react-native', styleSystem: 'nativewind' }, 'tailwind.preset.js', '"foreground": "#1A1A2E"', '"foreground": "#123456"'],
    ] as const;
    for (const [extra, name, from, to] of cases) {
      await rm(DIR, { recursive: true, force: true });
      await mkdir(DIR, { recursive: true });
      const file = path.join(DIR, name);
      await setConfig(cfg(extra));
      const framework = (extra as any).framework;
      await add({ framework });
      await edit(from, to, file);
      await setConfig(withColors({ primary: '#111111', surface: '#222222' }, extra));
      await add({ framework });
      const text = await read(file);
      expect(text, name).toContain(to);
      expect(text, name).toContain('#111111');
      expect(text, name).not.toContain('#6C63FF');
    }
  });
});

describe('explicit commands', () => {
  it('crucible theme keeps edits; crucible tokens --force resets them, with a backup', async () => {
    await setConfig(cfg());
    await add();
    await edit('--button-font-weight: 500;', '--button-font-weight: 900;');
    await runTheme('soft', { cwd: DIR, quiet: true });
    const themed = await read();
    expect(scopes(themed)[':root']).toMatchObject({ '--button-font-weight': '900', '--color-primary': '#7C3AED' });

    await runTokens({ cwd: DIR, quiet: true });
    expect(await read()).toBe(themed);
    await runTokens({ cwd: DIR, quiet: true, force: true });
    expect(await read()).toContain('--button-font-weight: 500;');
    expect((await listBackups(DIR))[0].files).toEqual(['@project/public/__generated__/tokens.css']);
    await runRestore([], { cwd: DIR, quiet: true });
    expect(await read()).toBe(themed);
  });
});

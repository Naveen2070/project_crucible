/**
 * Compatibility check: generate EVERY component into a throwaway project pinned to each supported
 * host-framework version, then compile it (and, where cheap, run it).
 *
 *   npm run check:compat                  # whole matrix (slow: installs real dependencies)
 *   npm run check:compat -- react         # one framework
 *   npm run check:compat -- react@18      # one version line
 *   npm run check:compat -- angular --keep
 *
 * The support window comes from `src/utils/framework-support.ts`, so this script and the CLI's
 * "unsupported version" warning cannot drift apart. When a new release ships, bump that table and
 * the matching `LINES` entry below, then run this.
 *
 * Needs network access (npm registry) and a built CLI (`npm run build`).
 */
import { execSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import ansis from 'ansis';
import { FRAMEWORK_SUPPORT } from '../src/utils/framework-support';

const ROOT = process.cwd();
const CLI = path.join(ROOT, 'dist/cli/index.js');
// Outside the repo on purpose: npm's installer crashes ("reading 'edgesOut'") when a fresh project
// is nested inside another project that has its own node_modules.
const WORK = process.env.COMPAT_DIR ?? path.join(os.tmpdir(), 'crucible-compat');

type Line = 'previous' | 'current';

interface Target {
  /** e.g. `react@18` */
  id: string;
  framework: 'react' | 'vue' | 'angular' | 'react-native';
  line: Line;
  styles: string[];
  run: (dir: string, style: string, log: (m: string) => void) => void;
}

const sh = (cmd: string, cwd: string, timeout = 600_000) =>
  execSync(cmd, { cwd, stdio: 'pipe', timeout, env: { ...process.env, CI: '1', STORYBOOK_DISABLE_TELEMETRY: '1' } }).toString();

/** Last N non-empty lines of a failed command, so a failure explains itself. */
const tail = (e: unknown, n = 12) => {
  const err = e as { stdout?: Buffer; stderr?: Buffer; message?: string };
  const out = `${err.stdout?.toString() ?? ''}\n${err.stderr?.toString() ?? ''}`.replace(/\x1b\[[0-9;]*m/g, '');
  const lines = out.split('\n').filter((l) => l.trim());
  return (lines.length ? lines : [err.message ?? String(e)]).slice(-n).join('\n');
};

const major = (v: string) => v.split('.')[0];
const minor = (v: string) => v.split('.').slice(0, 2).join('.');

const write = (file: string, data: unknown) => {
  mkdirSync(path.dirname(file), { recursive: true });
  writeFileSync(file, typeof data === 'string' ? data : JSON.stringify(data, null, 2));
};

function config(dir: string, framework: string, styleSystem: string) {
  write(path.join(dir, 'crucible.config.json'), {
    version: '1.0.0',
    framework,
    styleSystem,
    theme: 'minimal',
    features: { hover: true, focusRing: true, motionSafe: true, compoundComponents: true },
    a11y: { focusRingStyle: 'outline', focusRingColor: 'var(--color-primary)', focusRingWidth: '2px', focusRingOffset: '3px', reduceMotion: true },
    flags: { outputDir: 'src/components', stories: false },
  });
}

/** Wipe the previous style's output, then generate every component for this style. */
function generate(dir: string, framework: string, style: string, outDir = 'src/components') {
  rmSync(path.join(dir, outDir), { recursive: true, force: true });
  rmSync(path.join(dir, 'src/__generated__'), { recursive: true, force: true });
  config(dir, framework, style);
  sh(`node ${CLI} add --all -y -f --no-stories -s ${style} --config crucible.config.json`, dir, 300_000);
  // The CLI writes to outputDir, or to src/__generated__ in dev mode — find whichever has components.
  for (const candidate of [outDir, 'src/__generated__']) {
    const abs = path.join(dir, candidate);
    if (existsSync(abs) && readdirSync(abs).length > 0) return candidate;
  }
  throw new Error('generation produced no components');
}

const exportsOf = (dir: string, root: string, match: (f: string) => boolean) =>
  readdirSync(path.join(dir, root), { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .flatMap((d) => readdirSync(path.join(dir, root, d.name)).filter(match).map((f) => `${root}/${d.name}/${f}`));

// ───────────────────────────── React ─────────────────────────────

function reactTarget(line: Line): Target {
  const s = FRAMEWORK_SUPPORT.react;
  const v = major(line === 'previous' ? s.min : s.current);
  return {
    id: `react@${v}`,
    framework: 'react',
    line,
    styles: ['css', 'scss', 'tailwind'],
    run(dir, style, log) {
      write(path.join(dir, 'package.json'), {
        name: `compat-react-${v}`,
        private: true,
        type: 'module',
        dependencies: { react: `^${v}`, 'react-dom': `^${v}` },
        devDependencies: {
          '@types/react': `^${v}`,
          '@types/react-dom': `^${v}`,
          typescript: '~5.9.0',
          tailwindcss: '^4.0.0',
          vitest: '^5',
          jsdom: '^31',
          '@testing-library/react': '^16',
          '@testing-library/dom': '^10',
          '@testing-library/user-event': '^14',
          '@testing-library/jest-dom': '^8',
          'vitest-axe': '^0.1',
          'axe-core': '^4',
        },
      });
      write(path.join(dir, 'tsconfig.json'), {
        compilerOptions: { target: 'ES2022', lib: ['ES2022', 'DOM', 'DOM.Iterable'], module: 'ESNext', moduleResolution: 'bundler', jsx: 'react-jsx', strict: true, noEmit: true, skipLibCheck: true, types: [] },
        include: ['src/components', 'src/global.d.ts'],
      });
      write(path.join(dir, 'src/global.d.ts'), 'declare module "*.css"; declare module "*.scss";\n');
      sh('npm install --no-audit --no-fund --silent', dir);
      generate(dir, 'react', style);
      sh('npx tsc --noEmit', dir, 300_000);
      log('type-check ok');

      // Run the real a11y/behaviour suite against this React (once, on the plain-CSS output).
      if (style !== 'css') return;
      const src = path.join(ROOT, 'src/__tests__/a11y');
      const dest = path.join(dir, 'src/__tests__/a11y');
      mkdirSync(dest, { recursive: true });
      for (const f of readdirSync(src).filter((n) => /\.(a11y|interaction)\.test\.tsx$/.test(n))) {
        write(
          path.join(dest, f),
          readFileSync(path.join(src, f), 'utf-8').replace(/\.\.\/\.\.\/\.\.\/playground\/react\/src\/__generated__\//g, '../../components/'),
        );
      }
      write(
        path.join(dest, 'setup.ts'),
        "import '@testing-library/jest-dom';\nimport * as matchers from 'vitest-axe/matchers';\nimport { expect } from 'vitest';\nexpect.extend(matchers);\nHTMLCanvasElement.prototype.getContext = () => null;\n",
      );
      write(
        path.join(dir, 'vitest.config.mjs'),
        "import { defineConfig } from 'vitest/config';\nexport default defineConfig({ test: { globals: true, environment: 'jsdom', setupFiles: ['src/__tests__/a11y/setup.ts'], include: ['src/__tests__/a11y/**/*.test.tsx'] } });\n",
      );
      // tsconfig only covers components; tests are run by vitest directly.
      sh('npx vitest run', dir, 600_000);
      log('a11y + behaviour tests ok');
    },
  };
}

// ───────────────────────────── Vue ─────────────────────────────

function vueTarget(line: Line): Target {
  const s = FRAMEWORK_SUPPORT.vue;
  const v = minor(line === 'previous' ? s.min : s.current);
  return {
    id: `vue@${v}`,
    framework: 'vue',
    line,
    styles: ['css', 'scss', 'tailwind'],
    run(dir, style, log) {
      write(path.join(dir, 'package.json'), {
        name: `compat-vue-${v}`,
        private: true,
        type: 'module',
        dependencies: { vue: `~${v}.0` },
        devDependencies: {
          typescript: '~5.9.0',
          'vue-tsc': '^2.2.0',
          '@vue/tsconfig': '^0.7.0',
          vite: '^6',
          '@vitejs/plugin-vue': '^5',
          sass: '^1.80.0',
          tailwindcss: '^4.0.0',
        },
      });
      write(path.join(dir, 'tsconfig.json'), {
        extends: '@vue/tsconfig/tsconfig.dom.json',
        compilerOptions: { noEmit: true, skipLibCheck: true, strict: true, types: [] },
        include: ['src/**/*.ts', 'src/**/*.vue'],
      });
      write(path.join(dir, 'src/env.d.ts'), 'declare module "*.css"; declare module "*.scss";\n');
      write(
        path.join(dir, 'vite.config.mjs'),
        "import { defineConfig } from 'vite';\nimport vue from '@vitejs/plugin-vue';\nexport default defineConfig({ plugins: [vue()], build: { outDir: 'dist', minify: false, lib: { entry: 'src/all.ts', formats: ['es'], fileName: 'all' }, rollupOptions: { external: ['vue'] } } });\n",
      );
      sh('npm install --no-audit --no-fund --silent', dir);
      const root = generate(dir, 'vue', style);
      const entries = exportsOf(dir, root, (f) => f.endsWith('.vue'));
      write(path.join(dir, 'src/all.ts'), entries.map((f, i) => `export { default as C${i} } from './${f.replace(/^src\//, '')}';`).join('\n') + '\n');
      sh('npx vue-tsc --noEmit', dir, 300_000);
      log('vue-tsc ok');
      sh('npx vite build', dir, 300_000);
      log('SFC build ok');
    },
  };
}

// ───────────────────────────── Angular ─────────────────────────────

function angularTarget(line: Line): Target {
  const s = FRAMEWORK_SUPPORT.angular;
  const v = major(line === 'previous' ? s.min : s.current);
  return {
    id: `angular@${v}`,
    framework: 'angular',
    line,
    styles: ['css', 'scss', 'tailwind'],
    run(dir, style, log) {
      if (!existsSync(path.join(dir, 'angular.json'))) {
        const parent = path.dirname(dir);
        rmSync(dir, { recursive: true, force: true });
        sh(
          `npx -y @angular/cli@${v} new ${path.basename(dir)} --skip-git --style=css --routing=false --ssr=false --defaults --skip-install`,
          parent,
          300_000,
        );
        // `--legacy-peer-deps`: a fresh `ng new` tree can hit a peer-range conflict that makes npm's
        // resolver crash ("reading 'edgesOut'"); the Angular CLI's own pins are what we want anyway.
        try {
          sh('npm install --no-audit --no-fund --legacy-peer-deps', dir);
        } catch (e) {
          throw new Error(`install failed:\n${tail(e, 10)}`);
        }
      }
      const root = generate(dir, 'angular', style);
      const comps = exportsOf(dir, root, (f) => f.endsWith('.component.ts'));
      write(path.join(dir, 'src/all.ts'), comps.map((f) => `export * from './${f.replace(/^src\//, '').replace(/\.ts$/, '')}';`).join('\n') + '\n');
      const main = path.join(dir, 'src/main.ts');
      if (!readFileSync(main, 'utf-8').includes("./all'")) writeFileSync(main, readFileSync(main, 'utf-8') + "\nimport './all';\n");
      try {
        sh('npx ng build', dir, 400_000);
      } catch (e) {
        throw new Error(tail(e, 20));
      }
      log(`AOT build ok (${comps.length} components)`);
    },
  };
}

// ───────────────────────────── React Native ─────────────────────────────

/**
 * RN needs an Expo harness (jest-expo) around the version under test. Expo pins its own
 * react-native, so each line lists the exact set that works together.
 */
const RN_LINES: Record<string, { expo: string; jestExpo: string; jestPreset: string; assets: string }> = {
  '0.88': { expo: '~58.1.5', jestExpo: '~58.0.18', jestPreset: '0.88.2', assets: '0.88.2' },
  '0.89': { expo: '~58.1.5', jestExpo: '~58.0.18', jestPreset: '0.89.1', assets: '0.88.2' },
};

function rnTarget(line: Line): Target {
  const s = FRAMEWORK_SUPPORT['react-native'];
  const v = minor(line === 'previous' ? s.min : s.current);
  const pins = RN_LINES[v];
  return {
    id: `react-native@${v}`,
    framework: 'react-native',
    line,
    styles: ['stylesheet', 'nativewind'],
    run(dir, style, log) {
      if (!pins) throw new Error(`no Expo harness pinned for React Native ${v}; add it to RN_LINES in scripts/check-compat.ts`);
      const pg = path.join(ROOT, 'playground/rn-expo');
      const base = JSON.parse(readFileSync(path.join(pg, 'package.json'), 'utf-8'));
      if (!existsSync(path.join(dir, 'package.json'))) {
        for (const f of ['babel.config.js', 'metro.config.js', 'jest.config.js', 'tsconfig.json', 'tailwind.config.js', 'nativewind-env.d.ts', 'global.css']) {
          if (existsSync(path.join(pg, f))) cpSync(path.join(pg, f), path.join(dir, f));
        }
        cpSync(path.join(pg, '__tests__'), path.join(dir, '__tests__'), { recursive: true });
        const pkg = { ...base, name: `compat-rn-${v}` };
        pkg.dependencies = {
          ...base.dependencies,
          expo: pins.expo,
          'react-native': `~${v}.0`,
          '@react-native/jest-preset': pins.jestPreset,
        };
        pkg.devDependencies = { ...base.devDependencies, 'jest-expo': pins.jestExpo, '@react-native/assets-registry': pins.assets, jest: '^30' };
        write(path.join(dir, 'package.json'), pkg);
        // `--legacy-peer-deps`: Expo's peer ranges lag the newest React Native by design.
        sh('npm install --no-audit --no-fund --silent --legacy-peer-deps', dir);
      }
      // The harness's tests read components/<style>/<Name>/<Name>.tsx; generate both styles.
      const seen = style === 'stylesheet' ? 'nativewind' : 'stylesheet';
      for (const st of [style, seen]) {
        const out = `components/${st}`;
        rmSync(path.join(dir, out), { recursive: true, force: true });
        write(path.join(dir, `.${st}.config.json`), {
          version: '1.0.0',
          framework: 'react-native',
          styleSystem: st,
          theme: 'minimal',
          tokens: JSON.parse(readFileSync(path.join(pg, 'crucible.config.json'), 'utf-8')).tokens,
          features: { hover: true, focusRing: true, motionSafe: true, compoundComponents: true },
          a11y: { focusRingColor: 'var(--color-primary)', focusRingWidth: '2px', focusRingOffset: '3px', reduceMotion: true },
          flags: { outputDir: out, stories: false },
        });
        sh(`node ${CLI} add --all -y -f --no-stories --framework react-native -s ${st} --config .${st}.config.json`, dir, 300_000);
      }
      cpSync(path.join(pg, 'theme.ts'), path.join(dir, 'theme.ts'));
      cpSync(path.join(pg, 'tailwind.preset.js'), path.join(dir, 'tailwind.preset.js'));
      sh('npx tsc --noEmit', dir, 300_000);
      log('type-check ok');
      // Both styles are exercised by one Jest run, so do it once.
      if (style === 'stylesheet') {
        sh('npx jest', dir, 400_000);
        log('Jest behaviour tests ok');
      }
    },
  };
}

// ───────────────────────────── runner ─────────────────────────────

function allTargets(): Target[] {
  const lines: Line[] = ['previous', 'current'];
  return lines.flatMap((l) => [reactTarget(l), vueTarget(l), angularTarget(l), rnTarget(l)]);
}

async function main() {
  const args = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  const keep = process.argv.includes('--keep');
  if (!existsSync(CLI)) {
    console.error(ansis.red('dist/cli/index.js is missing — run `npm run build` first.'));
    process.exit(1);
  }

  const targets = allTargets().filter((t) => args.length === 0 || args.some((a) => t.id === a || t.framework === a || t.id.startsWith(`${a}@`)));
  if (targets.length === 0) {
    console.error(ansis.red(`No target matches ${args.join(', ')}. Try: ${allTargets().map((t) => t.id).join(', ')}`));
    process.exit(1);
  }

  const results: Array<{ id: string; style: string; ok: boolean; error?: string }> = [];
  for (const t of targets) {
    console.log(ansis.cyan(`\n▶ ${t.id}`));
    const dir = path.join(WORK, t.id.replace('@', '-'));
    mkdirSync(dir, { recursive: true });
    for (const style of t.styles) {
      const started = Date.now();
      try {
        t.run(dir, style, (m) => console.log(ansis.gray(`    ${m}`)));
        console.log(ansis.green(`  ✓ ${t.id} + ${style}`) + ansis.gray(` (${Math.round((Date.now() - started) / 1000)}s)`));
        results.push({ id: t.id, style, ok: true });
      } catch (e) {
        const message = e instanceof Error && e.message.includes('\n') ? e.message : tail(e);
        console.log(ansis.red(`  ✗ ${t.id} + ${style}`));
        console.log(ansis.gray(message.split('\n').map((l) => `      ${l}`).join('\n')));
        results.push({ id: t.id, style, ok: false, error: message });
      }
    }
  }

  if (!keep) rmSync(WORK, { recursive: true, force: true });

  const failed = results.filter((r) => !r.ok);
  console.log(`\nCompat: ${results.length - failed.length} passed, ${failed.length} failed`);
  if (failed.length) {
    for (const f of failed) console.log(ansis.red(`  ✗ ${f.id} + ${f.style}`));
    process.exit(1);
  }
  console.log(ansis.green('All supported framework versions compile with the generated components.'));
}

main();

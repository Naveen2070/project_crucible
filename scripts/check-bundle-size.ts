/**
 * Size budget for generated components.
 *
 * Renders every component for every framework / style system through the same pure core the CLI
 * uses, gzips what a user would actually get in their tree (component files + the utils those
 * files import, no stories) and compares it with `size-budget.json`.
 *
 *   npm run check:size              # fail when a component is over budget (CI)
 *   npm run check:size -- --update  # rewrite the budget from the current sizes (+10% headroom)
 *   npm run check:size -- --report  # print the table, never fail
 */
import { readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { gzipSync } from 'node:zlib';
import { initRegistry } from '../src/plugins/loader';
import { generate } from '../src/api/generate';
import { Framework, StyleSystem, ThemePreset, ComponentName } from '../src/core/enums';
import { FRAMEWORK_STYLE_SYSTEMS } from '../src/registry/frameworks';
import { readConfigDefaults } from './lib/size-config';

const BUDGET_FILE = path.resolve(__dirname, '../size-budget.json');
const HEADROOM = 1.1;

type Budget = Record<string, number>; // "<framework>/<style>/<Component>" → gzip bytes

const args = new Set(process.argv.slice(2));
const update = args.has('--update');
const reportOnly = args.has('--report');

async function measure(): Promise<Budget> {
  const cwd = process.cwd();
  await initRegistry(cwd);
  const sizes: Budget = {};

  for (const framework of [Framework.React, Framework.Vue, Framework.Angular]) {
    for (const styleSystem of FRAMEWORK_STYLE_SYSTEMS[framework] as StyleSystem[]) {
      const config = readConfigDefaults(framework, styleSystem, ThemePreset.Minimal);
      for (const name of Object.values(ComponentName)) {
        const result = await generate({
          components: [name],
          cwd,
          outDir: path.join(cwd, '.size-check-nonexistent'),
          config,
          framework,
          generateStories: false,
        });
        const own = result.components.find((c) => c.name === name);
        if (!own) continue;
        let bytes = 0;
        for (const [file, content] of Object.entries(own.files)) {
          if (/\.stories\.|\.test\.|\.spec\.|README/i.test(file)) continue;
          bytes += gzipSync(content).length;
        }
        for (const util of own.usedUtils) {
          const src = await readFile(path.resolve(__dirname, `../templates/shared/utils/${util}.ts`), 'utf-8').catch(
            () => '',
          );
          bytes += gzipSync(src).length;
        }
        sizes[`${framework}/${styleSystem}/${name}`] = bytes;
      }
    }
  }
  return sizes;
}

async function main() {
  const sizes = await measure();

  if (update) {
    const budget: Budget = {};
    for (const [key, bytes] of Object.entries(sizes).sort(([a], [b]) => a.localeCompare(b))) {
      budget[key] = Math.ceil((bytes * HEADROOM) / 50) * 50;
    }
    await writeFile(BUDGET_FILE, JSON.stringify(budget, null, 2) + '\n');
    console.log(`Wrote ${path.basename(BUDGET_FILE)} (${Object.keys(budget).length} entries, +10% headroom)`);
    return;
  }

  let budget: Budget = {};
  try {
    budget = JSON.parse(await readFile(BUDGET_FILE, 'utf-8'));
  } catch {
    console.error('size-budget.json missing — run `npm run check:size -- --update`');
    if (!reportOnly) process.exit(1);
  }

  const over: string[] = [];
  const missing: string[] = [];
  for (const [key, bytes] of Object.entries(sizes)) {
    const limit = budget[key];
    if (limit === undefined) missing.push(key);
    else if (bytes > limit) over.push(`${key}: ${bytes} B gzip > budget ${limit} B`);
  }

  const total = Object.values(sizes).reduce((a, b) => a + b, 0);
  console.log(`Checked ${Object.keys(sizes).length} component builds, ${(total / 1024).toFixed(1)} KiB gzip in total.`);

  if (reportOnly) {
    for (const [k, v] of Object.entries(sizes).sort(([, a], [, b]) => b - a).slice(0, 15)) {
      console.log(`  ${String(v).padStart(6)} B  ${k}`);
    }
    return;
  }
  if (missing.length) {
    console.error(`\nNo budget for:\n  ${missing.join('\n  ')}\nRun \`npm run check:size -- --update\` and commit size-budget.json.`);
  }
  if (over.length) {
    console.error(`\nOver budget:\n  ${over.join('\n  ')}\nShrink the template or raise the budget on purpose with --update.`);
  }
  if (over.length || missing.length) process.exit(1);
  console.log('✅ All components within budget.');
}

// Template watchers keep the event loop alive, so exit explicitly.
main()
  .then(() => process.exit(process.exitCode ?? 0))
  .catch((err) => {
    console.error(err);
    process.exit(1);
  });

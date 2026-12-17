import { describe, it, expect, beforeAll, afterAll, vi } from 'vitest';
import { writeFile, mkdir, rm } from 'node:fs/promises';
import path from 'path';
import { loadPlugins } from '../plugins/loader';

const DIR = path.resolve(__dirname, '../../.registries-test-temp');
const writeJson = (p: string, data: unknown) => writeFile(p, JSON.stringify(data, null, 2));

async function makePlugin(root: string, id: string, component: string) {
  await mkdir(path.join(root, 'components'), { recursive: true });
  await writeJson(path.join(root, 'plugin.json'), {
    id,
    name: id,
    version: '1.0.0',
    engineVersion: '>=1.0.0',
    components: [`components/${component.toLowerCase()}.json`],
    templatesDir: './templates',
  });
  await writeJson(path.join(root, `components/${component.toLowerCase()}.json`), {
    id: component,
    name: component,
    frameworks: ['react'],
    styleSystems: ['css'],
    variants: ['default'],
    sizes: [],
    states: [],
    props: [],
    prefix: component.toLowerCase(),
  });
}

beforeAll(async () => {
  await rm(DIR, { recursive: true, force: true });
  await mkdir(DIR, { recursive: true });
  // a registry that IS a plugin
  await makePlugin(path.join(DIR, 'single'), 'single-kit', 'Chip');
  // a registry that is a folder of plugins
  await makePlugin(path.join(DIR, 'many/a'), 'kit-a', 'Rating');
  await makePlugin(path.join(DIR, 'many/b'), 'kit-b', 'Timeline');
});
afterAll(async () => {
  await rm(DIR, { recursive: true, force: true });
});

const ids = (plugins: Awaited<ReturnType<typeof loadPlugins>>) =>
  plugins.flatMap((p) => p.components.map((c) => c.id));

describe('loadPlugins registries', () => {
  it('loads a registry that points straight at one plugin', async () => {
    const plugins = await loadPlugins(DIR, { registries: ['single'] });
    expect(ids(plugins)).toContain('Chip');
    expect(ids(plugins)).toContain('Button'); // core still there
  });

  it('loads every plugin in a registry folder', async () => {
    const plugins = await loadPlugins(DIR, { registries: ['many'] });
    expect(ids(plugins)).toEqual(expect.arrayContaining(['Rating', 'Timeline']));
  });

  it('accepts several registries and absolute paths', async () => {
    const plugins = await loadPlugins(DIR, { registries: [path.join(DIR, 'single'), 'many/a'] });
    expect(ids(plugins)).toEqual(expect.arrayContaining(['Chip', 'Rating']));
    expect(ids(plugins)).not.toContain('Timeline');
  });

  it('warns for a missing registry and keeps going', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const plugins = await loadPlugins(DIR, { registries: ['nope'] });
    expect(ids(plugins)).toContain('Button');
    expect(warn.mock.calls.join(' ')).toMatch(/not found/);
    warn.mockRestore();
  });

  it('refuses remote registries (local paths only) and errors in strict mode', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    await expect(
      loadPlugins(DIR, { registries: ['https://example.com/kit'], strict: true }),
    ).rejects.toThrow(/only local folders/);
    warn.mockRestore();
  });
});

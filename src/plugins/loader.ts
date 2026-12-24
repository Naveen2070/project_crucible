import path from 'path';
import { readdir } from 'node:fs/promises';
import ansis from 'ansis';
import { pathExists, readJson } from '../utils/fs';
import { compareVersions } from '../utils/semver';
import { PluginManifest, ComponentManifest, LoadedPlugin } from './types';
import { pluginRegistry } from './registry';
import '../registry/frameworks'; // Ensure built-in frameworks are registered

export interface RegistryOptions {
  /** When true, incompatible plugins and collisions error instead of warning. */
  strict?: boolean;
  /**
   * Extra plugin locations (`--registry <path>` / `plugins.registries` in the config). Each is either
   * a single plugin folder (has `plugin.json`) or a folder of plugin folders. Local paths only.
   */
  registries?: string[];
}

export async function initRegistry(cwd: string, opts: RegistryOptions = {}) {
  pluginRegistry.setStrict(!!opts.strict);
  const plugins = await loadPlugins(cwd, opts);
  for (const plugin of plugins) {
    pluginRegistry.registerPlugin(plugin);
  }
}

export async function loadPlugins(cwd: string, opts: RegistryOptions = {}): Promise<LoadedPlugin[]> {
  const plugins: LoadedPlugin[] = [];
  
  let engineVersion = '1.0.0';
  try {
    const pkg = await readJson(path.join(__dirname, '../../package.json'));
    engineVersion = pkg.version || '1.0.0';
  } catch {}

  // 1. Built-in "core" plugin
  const coreManifestPath = path.join(__dirname, '../registry/manifests/plugin.json');
  if (await pathExists(coreManifestPath)) {
    const manifest = await readJson(coreManifestPath);
    if (isCompatible(manifest.engineVersion, engineVersion)) {
      const components = await loadPluginComponents(path.dirname(coreManifestPath), manifest.components);
      const frameworks = manifest.frameworks ? await loadPluginFrameworks(path.dirname(coreManifestPath), manifest.frameworks) : undefined;
      plugins.push({
        manifest,
        components,
        frameworks,
        root: path.dirname(coreManifestPath),
      });
    } else {
      const detail = `core plugin: incompatible engine version (needs ${manifest.engineVersion}, engine is ${engineVersion})`;
      if (opts.strict) throw new Error(detail);
      console.warn(ansis.yellow(`⚠ Skipping ${detail}`));
    }
  }

  // 2. Local project plugins: .crucible/plugins/*, then any --registry / plugins.registries paths
  const sources = [path.join(cwd, '.crucible/plugins'), ...(opts.registries ?? []).map((r) => path.resolve(cwd, r))];
  for (const source of sources) {
    if (/^[a-z][a-z0-9+.-]*:\/\//i.test(source) || !(await pathExists(source))) {
      if (source !== sources[0]) {
        const detail = `registry "${source}" not found (only local folders are supported)`;
        if (opts.strict) throw new Error(detail);
        console.warn(ansis.yellow(`⚠ Skipping ${detail}`));
      }
      continue;
    }
    // A registry may point straight at one plugin, or at a folder of plugins.
    const roots = (await pathExists(path.join(source, 'plugin.json')))
      ? [source]
      : (await readdir(source, { withFileTypes: true }))
          .filter((e) => e.isDirectory())
          .map((e) => path.join(source, e.name));

    for (const pluginRoot of roots) {
      const manifestPath = path.join(pluginRoot, 'plugin.json');
      if (!(await pathExists(manifestPath))) continue;
      try {
        const manifest = await readJson(manifestPath);

        if (!isCompatible(manifest.engineVersion, engineVersion)) {
          const detail = `plugin "${manifest.id}": incompatible engine version (needs ${manifest.engineVersion}, engine is ${engineVersion})`;
          if (opts.strict) throw new Error(detail);
          console.warn(ansis.yellow(`⚠ Skipping ${detail}`));
          continue;
        }

        const components = await loadPluginComponents(pluginRoot, manifest.components);
        const frameworks = manifest.frameworks
          ? await loadPluginFrameworks(pluginRoot, manifest.frameworks)
          : undefined;
        plugins.push({ manifest, components, frameworks, root: pluginRoot });
      } catch (err) {
        console.error(`Failed to load plugin from ${pluginRoot}:`, err);
      }
    }
  }

  return plugins;
}

function isCompatible(required: string | undefined, current: string): boolean {
  if (!required) return true;
  
  // Basic semver check for >= versions
  if (required.startsWith('>=')) {
    const reqVersion = required.replace('>=', '').trim();
    return compareVersions(current, reqVersion) >= 0;
  }
  
  // Exact match
  return current === required;
}

async function loadPluginComponents(pluginRoot: string, componentPaths: string[]): Promise<ComponentManifest[]> {
  const components: ComponentManifest[] = [];
  for (const compPath of componentPaths) {
    const fullPath = path.resolve(pluginRoot, compPath);
    if (await pathExists(fullPath)) {
      const component = await readJson(fullPath);
      components.push(component);
    }
  }
  return components;
}

async function loadPluginFrameworks(pluginRoot: string, frameworkPaths: string[]): Promise<any[]> {
  const frameworks: any[] = [];
  for (const fwPath of frameworkPaths) {
    const fullPath = path.resolve(pluginRoot, fwPath);
    if (await pathExists(fullPath)) {
      const framework = await readJson(fullPath);
      frameworks.push(framework);
    }
  }
  return frameworks;
}

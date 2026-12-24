import { withUtilDependencies } from './util-deps';
import { CrucibleConfig } from '../config/reader';
import { resolveTokens } from '../tokens/resolver';
import { getTokensOutDir, getThemeImportPath } from '../tokens/output-path';
import { buildComponentModel } from '../components/model';
import { renderComponent, renderGlobalTokens, renderTailwindTheme } from '../templates/engine';
import { wantsTailwindTheme } from '../tokens/tailwind-theme';
import { Framework, StyleSystem } from '../core/enums';
import {
  checkComponentDependencies,
  checkComponentExists,
  getComponentDefinition,
} from '../cli/utils/deps';
import { pluginRegistry } from '../plugins/registry';

/**
 * Pure component-generation core.
 *
 * `generate()` resolves dependencies and renders component + token sources entirely in memory.
 * It performs NO console output, NO `process.exit`, and NO interactive prompts — callers
 * (the `add` command, `update`, `diff`, the TUI wizard) own all I/O and reporting. It throws
 * on error so callers can decide how to surface it.
 */
export interface GenerateRequest {
  /** Components the user explicitly asked for (already normalized/capitalized). */
  components: string[];
  /** Project root — used for relative dependency-existence checks. */
  cwd: string;
  /** Where components are (or will be) written — used to detect already-generated deps. */
  outDir: string;
  config: CrucibleConfig;
  /**
   * Framework used for dependency/peer-dependency existence checks (honours the CLI
   * `--framework` override). Note: the rendered output itself follows `config.framework`
   * via `buildComponentModel`, matching the existing `add` behaviour.
   */
  framework: Framework;
  generateStories: boolean;
  /** Vue only: emit native `useId()` (Vue 3.5+) vs the deprecated fallback. */
  vueUseId?: boolean;
}

export interface GeneratedComponent {
  name: string;
  pluginId: string;
  /** filename → rendered (un-formatted) source. */
  files: Record<string, string>;
  /** Manifest `utils` the rendered files actually import (`./utils/<name>`). */
  usedUtils: string[];
}

export interface GenerateResult {
  components: GeneratedComponent[];
  /** Input components plus any auto-added dependencies. */
  resolvedComponents: string[];
  /** Missing peer dependencies across the resolved set (deduped, in first-seen order). */
  peerDependencies: string[];
  /** Rendered global tokens source — callers decide whether/when to write it. */
  tokens: { content: string; filename: string };
  /** Tailwind v4 `@theme` file, only when `tailwindTheme` is enabled in the config. */
  tailwindTheme?: { content: string; filename: string };
}

export async function generate(req: GenerateRequest): Promise<GenerateResult> {
  const { components, cwd, outDir, framework, generateStories } = req;
  // The model and tokens read config.framework, so an explicit request has to win over it.
  const config = { ...req.config, framework };
  const vueUseId = req.vueUseId ?? true;

  const tokens = resolveTokens(config);
  const themeImportPath =
    framework === Framework.ReactNative && config.styleSystem === StyleSystem.StyleSheet
      ? getThemeImportPath(outDir, getTokensOutDir(cwd, framework))
      : undefined;

  // Resolve component dependencies (e.g. Dialog needs Button) + collect missing peer
  // dependencies. A dependency is auto-added only when it isn't already generated on disk.
  const resolvedComponents = new Set<string>(components);
  const peerDependencies: string[] = [];

  for (const comp of components) {
    const def = getComponentDefinition(comp);
    if (def?.dependencies) {
      for (const dep of def.dependencies) {
        if (resolvedComponents.has(dep)) continue;
        const depExists = await checkComponentExists(dep, outDir, framework);
        if (!depExists) {
          resolvedComponents.add(dep);
        }
      }
    }

    const check = await checkComponentDependencies(comp, outDir, framework);
    for (const peerDep of check.missingPeerDeps) {
      if (!peerDependencies.includes(peerDep)) {
        peerDependencies.push(peerDep);
      }
    }
  }

  const generatedComponents: GeneratedComponent[] = await Promise.all(
    Array.from(resolvedComponents).map(async (comp) => {
      const model = buildComponentModel(comp, tokens, config, generateStories, vueUseId);
      if (themeImportPath) model.themeImportPath = themeImportPath;
      const files = await renderComponent(model);

      // Only ship utils the generated files actually import — a manifest util may be used by
      // some frameworks but not others (e.g. roving-focus: React DropdownMenu uses floating-ui).
      const usedUtils = withUtilDependencies(
        (model.utils ?? []).filter((u) =>
          Object.values(files).some((content) => content.includes(`./utils/${u}`)),
        ),
      );

      const pluginId = pluginRegistry.getComponentPluginId(comp) || 'core';
      return { name: comp, pluginId, files, usedUtils };
    }),
  );

  const tokenModel = buildComponentModel('Button', tokens, config, generateStories);
  const renderedTokens = await renderGlobalTokens(tokenModel);

  const tailwindTheme = wantsTailwindTheme(config) ? await renderTailwindTheme(tokenModel) : undefined;

  return {
    components: generatedComponents,
    resolvedComponents: Array.from(resolvedComponents),
    peerDependencies,
    tokens: renderedTokens,
    ...(tailwindTheme ? { tailwindTheme } : {}),
  };
}

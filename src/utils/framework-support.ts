import path from 'path';
import { Framework } from '../core/enums';
import { pathExists, readJson } from './fs';
import { coerceVersion, compareVersions } from './semver';

/**
 * Which host-framework versions generated components are written and tested for.
 *
 * Policy: the current release and the one before it. When a new major (minor for React Native)
 * ships, bump `current` and `min` together. Anything older may still work, but nothing checks it,
 * so the CLI says so instead of staying quiet.
 */
export interface FrameworkSupport {
  /** npm package whose version decides it */
  pkg: string;
  /** Display name */
  label: string;
  /** Oldest supported version (the previous release line) */
  min: string;
  /** Newest line we test against */
  current: string;
}

export const FRAMEWORK_SUPPORT: Record<string, FrameworkSupport> = {
  [Framework.React]: { pkg: 'react', label: 'React', min: '18.0.0', current: '19.0.0' },
  [Framework.Vue]: { pkg: 'vue', label: 'Vue', min: '3.4.0', current: '3.5.0' },
  [Framework.Angular]: { pkg: '@angular/core', label: 'Angular', min: '21.0.0', current: '22.0.0' },
  [Framework.ReactNative]: { pkg: 'react-native', label: 'React Native', min: '0.88.0', current: '0.89.0' },
};

export type SupportStatus = 'supported' | 'too-old' | 'unknown';

export interface SupportReport {
  framework: string;
  label: string;
  version: string | null;
  status: SupportStatus;
  /** Human range, e.g. "18 – 19" */
  range: string;
}

const major = (v: string) => v.split('.')[0];

/** "18 – 19" for whole-major lines, "0.87 – 0.88" for React Native's minor-based releases. */
function describeRange(s: FrameworkSupport): string {
  const [lo, hi] = [s.min, s.current].map((v) => v.split('.'));
  return lo[0] === '0'
    ? `${lo[0]}.${lo[1]} – ${hi[0]}.${hi[1]}`
    : `${major(s.min)} – ${major(s.current)}`;
}

/** Pure check: where does `version` sit against the support window? */
export function checkFrameworkVersion(framework: string, version: string | null): SupportReport | null {
  const s = FRAMEWORK_SUPPORT[framework];
  if (!s) return null;
  const base = { framework, label: s.label, version, range: describeRange(s) };
  if (!version) return { ...base, status: 'unknown' };
  return { ...base, status: compareVersions(version, s.min) >= 0 ? 'supported' : 'too-old' };
}

/** Installed version (node_modules) first, then the declared range in package.json. */
export async function detectFrameworkVersion(framework: string, cwd: string): Promise<string | null> {
  const s = FRAMEWORK_SUPPORT[framework];
  if (!s) return null;

  const installed = path.join(cwd, 'node_modules', s.pkg, 'package.json');
  if (await pathExists(installed)) {
    try {
      const v = coerceVersion((await readJson(installed)).version);
      if (v) return v;
    } catch {}
  }

  const projectPkg = path.join(cwd, 'package.json');
  if (await pathExists(projectPkg)) {
    try {
      const pkg = await readJson(projectPkg);
      const range = pkg.dependencies?.[s.pkg] ?? pkg.devDependencies?.[s.pkg] ?? pkg.peerDependencies?.[s.pkg];
      const v = coerceVersion(range);
      if (v) return v;
    } catch {}
  }
  return null;
}

export async function checkFrameworkSupport(framework: string, cwd: string): Promise<SupportReport | null> {
  return checkFrameworkVersion(framework, await detectFrameworkVersion(framework, cwd));
}

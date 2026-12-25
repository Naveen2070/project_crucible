import { describe, it, expect } from 'vitest';
import { mkdtemp, writeFile, mkdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'path';
import { checkFrameworkVersion, detectFrameworkVersion, FRAMEWORK_SUPPORT } from '../utils/framework-support';
import { Framework } from '../core/enums';

describe('support window', () => {
  it('covers the current release and the one before it for all four frameworks', () => {
    expect(Object.keys(FRAMEWORK_SUPPORT).sort()).toEqual(
      [Framework.Angular, Framework.React, Framework.ReactNative, Framework.Vue].sort(),
    );
  });

  it.each([
    [Framework.React, '19.3.1', 'supported'],
    [Framework.React, '18.3.1', 'supported'],
    [Framework.React, '17.0.2', 'too-old'],
    [Framework.Vue, '3.5.47', 'supported'],
    [Framework.Vue, '3.4.0', 'supported'],
    [Framework.Vue, '3.3.9', 'too-old'],
    [Framework.Angular, '22.3.3', 'supported'],
    [Framework.Angular, '21.0.0', 'supported'],
    [Framework.Angular, '20.3.0', 'too-old'],
    [Framework.ReactNative, '0.89.1', 'supported'],
    [Framework.ReactNative, '0.88.2', 'supported'],
    [Framework.ReactNative, '0.87.1', 'too-old'],
  ])('%s %s is %s', (fw, version, status) => {
    expect(checkFrameworkVersion(fw, version)?.status).toBe(status);
  });

  it('reports unknown when the version cannot be found, and ignores unrelated frameworks', () => {
    expect(checkFrameworkVersion(Framework.React, null)?.status).toBe('unknown');
    expect(checkFrameworkVersion('svelte', '5.0.0')).toBeNull();
  });

  it('describes the range', () => {
    expect(checkFrameworkVersion(Framework.React, '19.0.0')?.range).toBe('18 – 19');
    expect(checkFrameworkVersion(Framework.ReactNative, '0.89.0')?.range).toBe('0.88 – 0.89');
  });
});

describe('detectFrameworkVersion', () => {
  it('prefers the installed package over the declared range', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'fw-'));
    try {
      await writeFile(path.join(dir, 'package.json'), JSON.stringify({ dependencies: { '@angular/core': '^20.0.0' } }));
      expect(await detectFrameworkVersion(Framework.Angular, dir)).toBe('20.0.0');
      await mkdir(path.join(dir, 'node_modules/@angular/core'), { recursive: true });
      await writeFile(path.join(dir, 'node_modules/@angular/core/package.json'), JSON.stringify({ version: '21.2.4' }));
      expect(await detectFrameworkVersion(Framework.Angular, dir)).toBe('21.2.4');
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });

  it('is null in an empty project', async () => {
    const dir = await mkdtemp(path.join(tmpdir(), 'fw-'));
    try {
      expect(await detectFrameworkVersion(Framework.React, dir)).toBeNull();
    } finally {
      await rm(dir, { recursive: true, force: true });
    }
  });
});

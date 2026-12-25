import { describe, it, expect } from 'vitest';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import path from 'path';

const ROOT = path.join(__dirname, '../../templates/angular');

describe('Angular scss output', () => {
  // A component without its own scss .ts reuses the css one; a hardcoded './x.component.css'
  // would point at a file the scss run never writes and break the Angular build.
  const comps = readdirSync(path.join(ROOT, 'css'), { withFileTypes: true }).filter((d) => d.isDirectory());

  it.each(comps.map((d) => d.name))('%s css .ts does not hardcode .css when scss reuses it', (name) => {
    const dir = path.join(ROOT, 'css', name);
    const ts = readdirSync(dir).find((f) => f.endsWith('.component.ts.hbs'));
    if (!ts) return;
    if (existsSync(path.join(ROOT, 'scss', name, ts))) return;
    const src = readFileSync(path.join(dir, ts), 'utf-8');
    const match = src.match(/styleUrls:\s*\[\s*'([^']+)'/);
    if (!match) return;
    expect(match[1]).not.toMatch(/\.css$/);
  });
});

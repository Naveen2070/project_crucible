import { describe, it, expect } from 'vitest';
import path from 'node:path';
import { generate } from '../../api/generate';
import { Framework, StyleSystem, ThemePreset, ComponentName } from '../../core/enums';
import { readConfigDefaults } from '../../../scripts/lib/size-config';

/**
 * Template-level accessibility lint for the frameworks we have no real axe suite for (Vue, Angular)
 * — and as a cheap second net for React. It reads the *rendered* source, so it can only check what is
 * statically visible: it is not a replacement for axe on a live DOM, it just stops regressions that
 * are obvious from the markup alone.
 */

const outDir = path.join(process.cwd(), '.tmp-a11y-lint-nonexistent');

const tagsOf = (source: string, tag: string): string[] =>
  [...source.matchAll(new RegExp(`<${tag}(?=[\\s>/])([^>]*?)/?>`, 'gs'))].map((m) => m[1]);

const hasAttr = (attrs: string, name: string) =>
  new RegExp(`(^|[\\s\\[:(@])(?:attr\\.)?${name}(?=[\\s=\\]})/]|$)`).test(attrs) ||
  attrs.includes(`{...`);

type Offence = { rule: string; where: string };

export function lint(file: string, source: string): Offence[] {
  const out: Offence[] = [];
  const add = (rule: string) => out.push({ rule, where: file });

  for (const attrs of tagsOf(source, 'img')) {
    if (!hasAttr(attrs, 'alt')) add('img without alt');
  }

  for (const m of source.matchAll(/tab[iI]ndex(?:=|\]=)?[{"']*\s*([1-9]\d*)/g)) {
    // tabindex bound to an expression is allowed; a literal positive number is not
    if (/tab[iI]ndex=\{?"?'?\d/.test(m[0]) || /tabindex="[1-9]/i.test(m[0])) add('positive tabindex');
  }

  for (const attrs of [...tagsOf(source, 'div'), ...tagsOf(source, 'section'), ...tagsOf(source, 'aside')]) {
    if (/role=["{']+\s*dialog/.test(attrs) || /role=["']dialog["']/.test(attrs)) {
      if (!hasAttr(attrs, 'aria-label') && !hasAttr(attrs, 'aria-labelledby')) {
        add('dialog without accessible name');
      }
    }
  }

  for (const tag of ['button', 'input', 'a', 'select', 'textarea']) {
    for (const attrs of tagsOf(source, tag)) {
      if (/aria-hidden=["{']+\s*true/.test(attrs)) add(`aria-hidden on focusable <${tag}>`);
    }
  }

  // icon-only buttons: content is just a glyph / entity, so the name has to come from aria-label.
  for (const m of source.matchAll(/<button(?=[\s>])([^>]*)>\s*(&times;|&lsaquo;|&rsaquo;|&laquo;|&raquo;|×|✕|✖|‹|›|«|»)\s*<\/button>/g)) {
    if (!hasAttr(m[1], 'aria-label') && !hasAttr(m[1], 'aria-labelledby')) add('icon-only button without aria-label');
  }

  return out;
}

describe('lint() self-test', () => {
  it('flags the obvious problems', () => {
    expect(lint('a', '<img src="x">')).toHaveLength(1);
    expect(lint('a', '<img src="x" alt="">')).toHaveLength(0);
    expect(lint('a', '<img :src="x" :alt="y">')).toHaveLength(0);
    expect(lint('a', '<img [src]="x" [alt]="y">')).toHaveLength(0);
    expect(lint('a', '<div tabindex="2"></div>')).toHaveLength(1);
    expect(lint('a', '<div tabindex="-1"></div>')).toHaveLength(0);
    expect(lint('a', '<div role="dialog"></div>')).toHaveLength(1);
    expect(lint('a', '<div role="dialog" aria-label="x"></div>')).toHaveLength(0);
    expect(lint('a', '<div role="dialog" [attr.aria-labelledby]="id"></div>')).toHaveLength(0);
    expect(lint('a', '<button aria-hidden="true">x</button>')).toHaveLength(1);
    expect(lint('a', '<button>&times;</button>')).toHaveLength(1);
    expect(lint('a', '<button aria-label="Close">&times;</button>')).toHaveLength(0);
  });
});

const FRAMEWORKS = [Framework.React, Framework.Vue, Framework.Angular];

describe.each(FRAMEWORKS)('rendered %s templates', (framework) => {
  it('have no statically detectable a11y problems', async () => {
    const config = readConfigDefaults(framework, StyleSystem.CSS, ThemePreset.Minimal);
    const offences: string[] = [];
    for (const name of Object.values(ComponentName)) {
      const result = await generate({
        components: [name],
        cwd: process.cwd(),
        outDir,
        config,
        framework,
        generateStories: false,
      });
      for (const c of result.components) {
        for (const [file, content] of Object.entries(c.files)) {
          if (!/\.(tsx|vue|html)$/.test(file)) continue;
          for (const o of lint(`${framework}/${c.name}/${file}`, content)) offences.push(`${o.where}: ${o.rule}`);
        }
      }
    }
    expect([...new Set(offences)]).toEqual([]);
  }, 120_000);
});

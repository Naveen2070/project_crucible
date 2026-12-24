import { describe, it, expect } from 'vitest';
import { buildComponentModel } from '../../components/model';
import { resolveTokens } from '../../tokens/resolver';
import { renderComponent } from '../../templates/engine';
import { Framework, ThemePreset, StyleSystem, ComponentName } from '../../core/enums';

const mockConfig = {
  framework: Framework.React,
  theme: ThemePreset.Minimal,
  styleSystem: StyleSystem.CSS,
  tokens: {
    color: {
      primary: '#6C63FF',
      secondary: '#F3F2FF',
      surface: '#FFFFFF',
      background: '#F8F9FA',
      border: '#E2E1F0',
      text: '#1A1A2E',
      textMuted: '#6B6B8A',
      destructive: '#E24B4A',
      success: '#1D9E75',
    },
    radius: { sm: '4px', md: '8px', lg: '12px' },
    spacing: { unit: '4px' },
    typography: { fontFamily: 'system-ui, sans-serif', scaleBase: '16px' },
  },
  features: { hover: true, focusRing: true, motionSafe: true },
  a11y: {
    focusRingColor: 'var(--color-primary)',
    focusRingWidth: '2px',
    focusRingOffset: '3px',
    reduceMotion: true,
  },
} as any;

const render = async (framework: Framework, styleSystem: StyleSystem) => {
  const config = { ...mockConfig, framework, styleSystem };
  const tokens = resolveTokens(config);
  const model = buildComponentModel(ComponentName.Pagination, tokens, config, true);
  return renderComponent(model);
};

describe('Pagination templates', () => {
  it('react css/scss/tailwind', async () => {
    const css = await render(Framework.React, StyleSystem.CSS);
    expect(css['Pagination.tsx']).toContain('aria-label="Pagination"');
    expect(css['Pagination.tsx']).toContain("from './utils/pagination-range'");
    expect(css['Pagination.tsx']).toContain("import styles from './Pagination.module.css'");
    expect(css['Pagination.module.css']).toContain("[aria-current='page']");

    const scss = await render(Framework.React, StyleSystem.SCSS);
    expect(scss['Pagination.tsx']).toContain('./Pagination.module.scss');
    expect(scss['Pagination.module.scss']).toContain('.pagination-button');

    const tw = await render(Framework.React, StyleSystem.Tailwind);
    expect(tw['Pagination.tsx']).not.toContain('module.css');
    expect(tw['Pagination.tsx']).toContain('aria-[current=page]');
    expect(tw['Pagination.module.css']).toBeUndefined();
  });

  it('vue css/scss/tailwind', async () => {
    const css = await render(Framework.Vue, StyleSystem.CSS);
    expect(css['Pagination.vue']).toContain('<style scoped>');
    expect(css['Pagination.vue']).toContain("defineModel<number>('page'");
    const scss = await render(Framework.Vue, StyleSystem.SCSS);
    expect(scss['Pagination.vue']).toContain('lang="scss"');
    const tw = await render(Framework.Vue, StyleSystem.Tailwind);
    expect(tw['Pagination.vue']).not.toContain('<style');
    expect(tw['Pagination.vue']).toContain(':class="BUTTON"');
  });

  it('angular css/scss/tailwind', async () => {
    const css = await render(Framework.Angular, StyleSystem.CSS);
    expect(css['pagination.component.ts']).toContain('ChangeDetectionStrategy.OnPush');
    expect(css['pagination.component.ts']).toContain("styleUrls: ['./pagination.component.css']");
    expect(css['pagination.component.html']).toContain('(click)="go(page() + 1)"');
    const scss = await render(Framework.Angular, StyleSystem.SCSS);
    expect(scss['pagination.component.ts']).toContain("pagination.component.scss'");
    expect(scss['pagination.component.scss']).toContain('.pagination-list');
    const tw = await render(Framework.Angular, StyleSystem.Tailwind);
    expect(tw['pagination.component.ts']).toContain('buttonClasses');
    expect(tw['pagination.component.css']).toBeUndefined();
  });

  it('every output escapes interpolation (no leftover handlebars)', async () => {
    for (const fw of [Framework.React, Framework.Vue, Framework.Angular]) {
      for (const style of [StyleSystem.CSS, StyleSystem.SCSS, StyleSystem.Tailwind]) {
        const files = await render(fw, style);
        for (const [name, content] of Object.entries(files)) {
          expect(content, `${fw}/${style}/${name}`).not.toMatch(/\{\{[#>/]/);
        }
      }
    }
  });
});

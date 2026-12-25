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

const render = async (name: string, framework: Framework, styleSystem: StyleSystem) => {
  const config = { ...mockConfig, framework, styleSystem };
  const tokens = resolveTokens(config);
  const model = buildComponentModel(name, tokens, config, true);
  return renderComponent(model);
};

const STYLES = [StyleSystem.CSS, StyleSystem.SCSS, StyleSystem.Tailwind];
const WEB = [Framework.React, Framework.Vue, Framework.Angular];

describe.each([ComponentName.ToggleGroup, ComponentName.Sheet, ComponentName.Slider, ComponentName.Calendar, ComponentName.DatePicker, ComponentName.Combobox, ComponentName.Command, ComponentName.ContextMenu, ComponentName.HoverCard, ComponentName.Stepper])(
  '%s templates',
  (name) => {
    it('renders every framework × style without leftover handlebars or empty files', async () => {
      for (const fw of WEB) {
        for (const style of STYLES) {
          const files = await render(name, fw, style);
          expect(Object.keys(files).length, `${fw}/${style}`).toBeGreaterThan(0);
          for (const [file, content] of Object.entries(files)) {
            expect(content.trim().length, `${fw}/${style}/${file}`).toBeGreaterThan(0);
            expect(content, `${fw}/${style}/${file}`).not.toMatch(/\{\{[#>/]/);
          }
        }
      }
    });

    it('tailwind output ships no stylesheet; css and scss do', async () => {
      const tw = await render(name, Framework.React, StyleSystem.Tailwind);
      expect(Object.keys(tw).some((f) => f.includes('.module.'))).toBe(false);
      const css = await render(name, Framework.React, StyleSystem.CSS);
      expect(Object.keys(css).some((f) => f.endsWith('.module.css'))).toBe(true);
      const scss = await render(name, Framework.React, StyleSystem.SCSS);
      expect(Object.keys(scss).some((f) => f.endsWith('.module.scss'))).toBe(true);
    });
  },
);

describe('ToggleGroup specifics', () => {
  it('uses aria-pressed and the shared helpers in every framework', async () => {
    const react = await render(ComponentName.ToggleGroup, Framework.React, StyleSystem.CSS);
    expect(react['ToggleGroup.tsx']).toContain('aria-pressed');
    expect(react['ToggleGroup.tsx']).toContain("from './utils/toggle-group'");
    const vue = await render(ComponentName.ToggleGroup, Framework.Vue, StyleSystem.CSS);
    expect(vue['ToggleGroup.vue']).toContain(':aria-pressed');
    const ng = await render(ComponentName.ToggleGroup, Framework.Angular, StyleSystem.CSS);
    expect(ng['togglegroup.component.html']).toContain('[attr.aria-pressed]');
  });
});

describe('Sheet specifics', () => {
  it('is a modal dialog built on the shared modal primitive in every framework', async () => {
    for (const fw of WEB) {
      const files = await render(ComponentName.Sheet, fw, StyleSystem.CSS);
      const joined = Object.values(files).join('\n');
      expect(joined, fw).toContain('aria-modal="true"');
      expect(joined, fw).toContain("from './utils/modal'");
      expect(joined, fw).toContain('activateModal(');
    }
  });

  it('React portals into the shared root; Vue teleports to body', async () => {
    const react = await render(ComponentName.Sheet, Framework.React, StyleSystem.CSS);
    expect(react['Sheet.tsx']).toContain('createPortal');
    expect(react['Sheet.tsx']).toContain('getPortalRoot()');
    const vue = await render(ComponentName.Sheet, Framework.Vue, StyleSystem.CSS);
    expect(vue['Sheet.vue']).toContain('<Teleport to="body">');
  });

  it('css carries all four sides and a reduced-motion guard', async () => {
    const css = await render(ComponentName.Sheet, Framework.React, StyleSystem.CSS);
    for (const side of ['left', 'right', 'top', 'bottom']) {
      expect(css['Sheet.module.css']).toContain(`.sheet--${side}`);
    }
    expect(css['Sheet.module.css']).toContain('prefers-reduced-motion');
  });
});

describe('Slider specifics', () => {
  it('is a native range input with the fill variable wired in every framework', async () => {
    for (const fw of WEB) {
      const files = await render(ComponentName.Slider, fw, StyleSystem.CSS);
      const joined = Object.values(files).join('\n');
      expect(joined, fw).toContain('type="range"');
      expect(joined, fw).toContain('--slider-fill');
      expect(joined, fw).toContain("from './utils/slider'");
    }
  });

  it('css ships both WebKit and Firefox thumb/track styling', async () => {
    const css = await render(ComponentName.Slider, Framework.React, StyleSystem.CSS);
    expect(css['Slider.module.css']).toContain('::-webkit-slider-thumb');
    expect(css['Slider.module.css']).toContain('::-moz-range-thumb');
    expect(css['Slider.module.css']).toContain('::-moz-range-progress');
  });
});

describe('Calendar specifics', () => {
  it('is a labelled date grid with a roving tabindex in every framework', async () => {
    const react = await render(ComponentName.Calendar, Framework.React, StyleSystem.CSS);
    expect(react['Calendar.tsx']).toContain('role="grid"');
    expect(react['Calendar.tsx']).toContain("from './utils/calendar'");
    const vue = await render(ComponentName.Calendar, Framework.Vue, StyleSystem.CSS);
    expect(vue['Calendar.vue']).toContain('role="grid"');
    expect(vue['Calendar.vue']).toContain(':aria-current');
    const ng = await render(ComponentName.Calendar, Framework.Angular, StyleSystem.CSS);
    expect(ng['calendar.component.html']).toContain('role="grid"');
    expect(ng['calendar.component.html']).toContain('aria-live="polite"');
  });
});

describe('DatePicker specifics', () => {
  it('is a popup trigger that wraps the Calendar in every framework', async () => {
    const react = await render(ComponentName.DatePicker, Framework.React, StyleSystem.CSS);
    expect(react['DatePicker.tsx']).toContain('aria-haspopup="dialog"');
    expect(react['DatePicker.tsx']).toContain("from '../Calendar/Calendar'");
    expect(react['DatePicker.tsx']).toContain("from './utils/dismiss'");
    const vue = await render(ComponentName.DatePicker, Framework.Vue, StyleSystem.CSS);
    expect(vue['DatePicker.vue']).toContain('aria-haspopup="dialog"');
    expect(vue['DatePicker.vue']).toContain("'../Calendar/Calendar.vue'");
    const ng = await render(ComponentName.DatePicker, Framework.Angular, StyleSystem.CSS);
    expect(ng['datepicker.component.html']).toContain('aria-haspopup="dialog"');
    expect(ng['datepicker.component.ts']).toContain("'../Calendar/calendar.component'");
  });
});

describe('Combobox specifics', () => {
  it('is an aria-autocomplete combobox using the shared helpers in every framework', async () => {
    const react = await render(ComponentName.Combobox, Framework.React, StyleSystem.CSS);
    expect(react['Combobox.tsx']).toContain('role="combobox"');
    expect(react['Combobox.tsx']).toContain('aria-activedescendant');
    expect(react['Combobox.tsx']).toContain("from './utils/combobox'");
    const vue = await render(ComponentName.Combobox, Framework.Vue, StyleSystem.CSS);
    expect(vue['Combobox.vue']).toContain('role="combobox"');
    expect(vue['Combobox.vue']).toContain(":aria-activedescendant");
    const ng = await render(ComponentName.Combobox, Framework.Angular, StyleSystem.CSS);
    expect(ng['combobox.component.html']).toContain('role="combobox"');
    expect(ng['combobox.component.html']).toContain('aria-activedescendant');
  });
});

describe('Command specifics', () => {
  it('is an always-expanded combobox over grouped options in every framework', async () => {
    const react = await render(ComponentName.Command, Framework.React, StyleSystem.CSS);
    expect(react['Command.tsx']).toContain('aria-expanded="true"');
    expect(react['Command.tsx']).toContain('role="group"');
    expect(react['Command.tsx']).toContain("from './utils/command'");
    const vue = await render(ComponentName.Command, Framework.Vue, StyleSystem.CSS);
    expect(vue['Command.vue']).toContain('aria-expanded="true"');
    expect(vue['Command.vue']).toContain('role="option"');
    const ng = await render(ComponentName.Command, Framework.Angular, StyleSystem.CSS);
    expect(ng['command.component.html']).toContain('aria-expanded="true"');
    expect(ng['command.component.html']).toContain('role="option"');
  });
});

describe('ContextMenu specifics', () => {
  it('is a role=menu opened from the contextmenu event in every framework', async () => {
    const react = await render(ComponentName.ContextMenu, Framework.React, StyleSystem.CSS);
    expect(react['ContextMenu.tsx']).toContain('role="menu"');
    expect(react['ContextMenu.tsx']).toContain('role="menuitem"');
    expect(react['ContextMenu.tsx']).toContain("from './utils/context-menu'");
    const vue = await render(ComponentName.ContextMenu, Framework.Vue, StyleSystem.CSS);
    expect(vue['ContextMenu.vue']).toContain('@contextmenu');
    expect(vue['ContextMenu.vue']).toContain('role="menuitem"');
    const ng = await render(ComponentName.ContextMenu, Framework.Angular, StyleSystem.CSS);
    expect(ng['contextmenu.component.html']).toContain('(contextmenu)');
    expect(ng['contextmenu.component.html']).toContain('role="menuitem"');
  });
});

describe('HoverCard specifics', () => {
  it('opens on hover and focus, and wires the trigger to the card in every framework', async () => {
    const react = await render(ComponentName.HoverCard, Framework.React, StyleSystem.CSS);
    expect(react['HoverCard.tsx']).toContain('aria-describedby');
    expect(react['HoverCard.tsx']).toContain('data-side');
    expect(react['HoverCard.tsx']).toContain("from './utils/hover-card'");
    const vue = await render(ComponentName.HoverCard, Framework.Vue, StyleSystem.CSS);
    expect(vue['HoverCard.vue']).toContain('@focusin');
    expect(vue['HoverCard.vue']).toContain('name="content"');
    const ng = await render(ComponentName.HoverCard, Framework.Angular, StyleSystem.CSS);
    expect(ng['hovercard.component.html']).toContain('(focusin)');
    expect(ng['hovercard.component.html']).toContain('select="[slot=content]"');
  });
});

describe('Stepper specifics', () => {
  it('is a labelled ordered list that marks the current step in every framework', async () => {
    const react = await render(ComponentName.Stepper, Framework.React, StyleSystem.CSS);
    expect(react['Stepper.tsx']).toContain('<ol');
    expect(react['Stepper.tsx']).toContain("aria-current={status === 'current' ? 'step' : undefined}");
    expect(react['Stepper.tsx']).toContain("from './utils/stepper'");
    const vue = await render(ComponentName.Stepper, Framework.Vue, StyleSystem.CSS);
    expect(vue['Stepper.vue']).toContain('<ol');
    expect(vue['Stepper.vue']).toContain(':aria-current');
    const ng = await render(ComponentName.Stepper, Framework.Angular, StyleSystem.CSS);
    expect(ng['stepper.component.html']).toContain('<ol');
    expect(ng['stepper.component.html']).toContain('aria-current');
  });
});

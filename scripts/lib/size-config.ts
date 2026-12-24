import type { CrucibleConfig } from '../../src/config/reader';

/** The default config `crucible init` writes, for a given framework / style system. */
export function readConfigDefaults(framework: string, styleSystem: string, theme: string): CrucibleConfig {
  return {
    version: '1',
    framework,
    styleSystem,
    theme,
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
    features: { hover: true, focusRing: true, motionSafe: true, compoundComponents: true },
    a11y: {
      focusRingStyle: 'outline',
      focusRingColor: 'var(--color-primary)',
      focusRingWidth: '2px',
      focusRingOffset: '3px',
      reduceMotion: true,
    },
    flags: { outputDir: 'src/components', stories: false },
  } as unknown as CrucibleConfig;
}
